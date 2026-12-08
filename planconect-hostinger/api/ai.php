<?php
require_once __DIR__ . '/db.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'POST') {
  pc_json(['ok' => false, 'error' => 'Método no permitido'], 405);
}

$body = pc_read_body();
$cfg = pc_load_config() ?: [];
$field = (string)($body['field'] ?? 'all');
$biz = is_array($body['business'] ?? null) ? $body['business'] : [];
$post = is_array($body['post'] ?? null) ? $body['post'] : [];

$err = null;
$pdo = pc_get_pdo($err);
if ($pdo) {
  try {
    $stmt = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'ai_control' LIMIT 1");
    $jsonVal = $stmt->fetchColumn();
    if ($jsonVal) {
      $aiCfg = json_decode($jsonVal, true);
      if (is_array($aiCfg) && !empty($aiCfg['killSwitch'])) {
        pc_json(['ok' => false, 'killSwitch' => true, 'fallback' => true, 'error' => 'IA pausada por administración']);
      }
    }
  } catch (Throwable $e) {
    // Continuar si app_settings aún no tiene ai_control
  }
}

$geminiKey = trim((string)($cfg['gemini_api_key'] ?? getenv('GEMINI_API_KEY') ?? ''));
$openaiKey = trim((string)($cfg['openai_api_key'] ?? getenv('OPENAI_API_KEY') ?? ''));

if ($geminiKey === '' && $openaiKey === '') {
  pc_json(['ok' => false, 'fallback' => true, 'reason' => 'Sin clave API configurada en servidor']);
}

$bizName = trim((string)($biz['name'] ?? 'Mi negocio'));
$bizType = trim((string)(($biz['type'] === 'Otro emprendimiento' && !empty($biz['customType'])) ? $biz['customType'] : ($biz['type'] ?? 'Emprendimiento')));
$services = trim((string)($biz['services'] ?? 'Servicios profesionales'));
$location = trim((string)($biz['location'] ?? ''));
$tones = is_array($biz['tones'] ?? null) ? implode(', ', $biz['tones']) : 'Cercano y profesional';
$channel = trim((string)($biz['bookingChannel'] ?? 'WhatsApp'));
$goal = trim((string)($biz['monthlyGoal'] ?? 'Atraer clientes'));

$topic = trim((string)($post['title'] ?? 'Publicación destacada'));
$network = trim((string)($post['network'] ?? 'Instagram'));
$format = trim((string)($post['format'] ?? 'Reel'));
$objective = trim((string)($post['objective'] ?? 'Mostrar resultados reales'));

$prompt = "Eres un estratega de marketing digital para emprendimientos.\n"
  . "Negocio: {$bizName} | Rubro: {$bizType} | Servicios: {$services}" . ($location !== '' ? " | Ubicación: {$location}" : '') . "\n"
  . "Tono: {$tones} | Canal de reserva: {$channel} | Meta: {$goal}\n"
  . "Publicación: Tema=\"{$topic}\", Red={$network}, Formato={$format}, Objetivo=\"{$objective}\", Campo solicitado=\"{$field}\".\n"
  . "Responde ÚNICAMENTE un JSON válido sin markdown con las claves exactas:\n"
  . "{\"idea\":\"...\",\"titulo\":\"gancho corto max 12 palabras\",\"copy\":\"caption atractivo de 2-3 líneas en español\",\"cta\":\"llamado a la acción hacia {$channel}\",\"guion\":[\"Escena 1 (0-3 s): ...\",\"Escena 2 (3-15 s): ...\",\"Escena 3 (15-20 s): ...\"],\"hashtags\":\"4 hashtags relevantes sin comas\"}";

function pc_http_post_json(string $url, array $headers, array $payload): ?array {
  if (!function_exists('curl_init')) return null;
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_TIMEOUT        => 22,
    CURLOPT_HTTPHEADER     => $headers,
    CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE)
  ]);
  $resp = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if (!$resp || $code < 200 || $code >= 300) return null;
  $decoded = json_decode($resp, true);
  return is_array($decoded) ? $decoded : null;
}

function pc_extract_json_block(string $rawText): ?array {
  $clean = trim($rawText);
  if (preg_match('/\{[\s\S]*\}/', $clean, $m)) {
    $parsed = json_decode($m[0], true);
    if (is_array($parsed)) return $parsed;
  }
  return null;
}

if ($geminiKey !== '') {
  $models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];
  foreach ($models as $modelName) {
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($modelName) . ':generateContent';
    $res = pc_http_post_json($url, [
      'Content-Type: application/json',
      'x-goog-api-key: ' . $geminiKey
    ], [
      'contents' => [['parts' => [['text' => $prompt]]]],
      'generationConfig' => ['temperature' => 0.85, 'responseMimeType' => 'application/json']
    ]);
    if ($res && !empty($res['candidates'][0]['content']['parts'][0]['text'])) {
      $parsed = pc_extract_json_block((string)$res['candidates'][0]['content']['parts'][0]['text']);
      if ($parsed) {
        $tokens = (int)($res['usageMetadata']['totalTokenCount'] ?? 450);
        pc_json([
          'ok'         => true,
          'usedLiveAi' => true,
          'provider'   => 'Gemini',
          'model'      => $modelName,
          'tokensUsed' => $tokens,
          'content'    => $parsed
        ]);
      }
    }
  }
}

if ($openaiKey !== '') {
  $res = pc_http_post_json('https://api.openai.com/v1/chat/completions', [
    'Content-Type: application/json',
    'Authorization: Bearer ' . $openaiKey
  ], [
    'model'       => 'gpt-4o-mini',
    'temperature' => 0.85,
    'messages'    => [
      ['role' => 'system', 'content' => 'Devuelve solo JSON válido en español para redes sociales de emprendimientos.'],
      ['role' => 'user', 'content' => $prompt]
    ]
  ]);
  if ($res && !empty($res['choices'][0]['message']['content'])) {
    $parsed = pc_extract_json_block((string)$res['choices'][0]['message']['content']);
    if ($parsed) {
      $tokens = (int)($res['usage']['total_tokens'] ?? 480);
      pc_json([
        'ok'         => true,
        'usedLiveAi' => true,
        'provider'   => 'OpenAI',
        'tokensUsed' => $tokens,
        'content'    => $parsed
      ]);
    }
  }
}

pc_json(['ok' => false, 'fallback' => true, 'reason' => 'No se pudo obtener respuesta de la API externa']);

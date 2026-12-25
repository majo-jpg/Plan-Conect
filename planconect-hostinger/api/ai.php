<?php
require_once __DIR__ . '/db.php';

date_default_timezone_set('America/Guayaquil');

function pc_ecuador_seasonal_context(int $monthNum, string $extraSeason = ''): string {
  $map = [
    1  => 'Enero en Ecuador: Año Nuevo, metas de autocuidado, regreso de playa y renovaciones de imagen post-fiestas.',
    2  => 'Febrero en Ecuador: Carnaval (feriado playero/sol, protección y looks resistentes al agua/calor) y San Valentín (14 feb: citas en pareja, gift cards y promos para amigas).',
    3  => 'Marzo en Ecuador: Día de la Mujer (8M: homenaje, combos especiales y empoderamiento) y fin de vacaciones / regreso a clases en la Costa.',
    4  => 'Abril en Ecuador: Semana Santa y feriados de descanso familiar; escapadas y autocuidado.',
    5  => 'Mayo en Ecuador: Día de la Madre (segundo domingo: pico comercial #1 en regalos, gift cards, paquetes mamá e hija y reservas anticipadas) + temporada de eventos sociales.',
    6  => 'Junio en Ecuador: Día del Padre (tercer domingo: barbería, cuidado masculino y regalos) + temporada de graduaciones en la Sierra.',
    7  => 'Julio en Ecuador: Fiestas de Guayaquil (25 jul: eventos sociales y celebraciones julianas) + vacaciones escolares.',
    8  => 'Agosto en Ecuador: Primer Grito de Independencia (10 ago: feriado turístico) + Mes de las Artes y regreso a clases en la Sierra.',
    9  => 'Septiembre en Ecuador: Día del Amor y la Amistad + graduaciones en la Costa y renovación de temporada.',
    10 => 'Octubre en Ecuador: Fiestas de Independencia de Guayaquil (9 oct) y Halloween (31 oct: looks creativos, maquillaje temático y nails de temporada).',
    11 => 'Noviembre en Ecuador: Día de los Difuntos e Independencia de Cuenca (2-3 nov: feriado largo) + Black Friday y Cyber Days Ecuador (ofertas estratégicas y separación anticipada).',
    12 => 'Diciembre en Ecuador: Navidad (cenas de empresa, regalos, gift cards) y Fin de Año / Año Viejo (citas de última semana, looks festivos de gala y agenda llena).'
  ];
  $cur = $map[$monthNum] ?? $map[(int)date('n')];
  $nextM = $monthNum === 12 ? 1 : ($monthNum + 1);
  $next = $map[$nextM] ?? '';
  $out = "Contexto comercial de temporada en Ecuador -> Mes activo: {$cur} | Próximo mes: {$next}";
  if ($extraSeason !== '') {
    $out .= " | Enfoque estacional prioritario: {$extraSeason}";
  }
  return $out;
}

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'POST') {
  pc_json(['ok' => false, 'error' => 'Método no permitido'], 405);
}

$body = pc_read_body();
$cfg = pc_load_config() ?: [];
$mode = (string)($body['mode'] ?? 'post');
$field = (string)($body['field'] ?? 'all');
$biz = is_array($body['business'] ?? null) ? $body['business'] : [];
$post = is_array($body['post'] ?? null) ? $body['post'] : [];

$err = null;
$pdo = pc_get_pdo($err);
$systemInstructions = '';
if ($pdo) {
  try {
    $stmt = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'ai_control' LIMIT 1");
    $jsonVal = $stmt->fetchColumn();
    if ($jsonVal) {
      $aiCfg = json_decode($jsonVal, true);
      if (is_array($aiCfg)) {
        if (!empty($aiCfg['killSwitch'])) {
          pc_json(['ok' => false, 'killSwitch' => true, 'fallback' => true, 'error' => 'IA pausada por administración']);
        }
        if (!empty($aiCfg['systemInstructions'])) {
          $systemInstructions = trim((string)$aiCfg['systemInstructions']);
        }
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
$audience = trim((string)($biz['audience'] ?? 'Público general interesado en el servicio'));
$tones = is_array($biz['tones'] ?? null) && count($biz['tones']) ? implode(', ', $biz['tones']) : 'Cercano y profesional';
$networks = is_array($biz['networks'] ?? null) && count($biz['networks']) ? implode(', ', $biz['networks']) : 'Instagram, TikTok';
$formats = is_array($biz['preferredFormats'] ?? null) && count($biz['preferredFormats']) ? implode(', ', $biz['preferredFormats']) : 'Reel, Carrusel, Historia';
$channel = trim((string)($biz['bookingChannel'] ?? 'WhatsApp'));
$goal = trim((string)($biz['monthlyGoal'] ?? 'Atraer clientes'));

$adminInstrBlock = $systemInstructions !== ''
  ? "Directriz general del administrador de PlanConect: {$systemInstructions}\n"
  : "";

$monthNum = (int)($body['monthNum'] ?? date('n'));
$seasonHint = trim((string)($body['seasonHint'] ?? ''));
$trendHint = trim((string)($body['trendHint'] ?? ''));
$ecuadorContext = pc_ecuador_seasonal_context($monthNum, $seasonHint);
$marketTrendsContext = "Tendencias vigentes del mercado y algoritmos sociales (2026): "
  . "Instagram prioriza Reels breves de 12-20 s con gancho visual en los primeros 2 s y carruseles guardables (tips/antes-después); "
  . "TikTok premia contenido auténtico tipo POV, ASMR de textura/proceso, storytelling cercano y audios en tendencia; "
  . "el mercado de belleza y emprendimientos locales valora transparencia, higiene, resultados sin filtro, ahorro de tiempo y reservas directas por WhatsApp."
  . ($trendHint !== '' ? " Tendencia sugerida: {$trendHint}." : "");

if ($mode === 'calendar_refresh') {
  $count = min(14, max(4, (int)($body['count'] ?? 8)));
  $avoid = is_array($body['avoidTitles'] ?? null) ? array_slice(array_map('strval', $body['avoidTitles']), 0, 20) : [];
  $avoidText = count($avoid) ? ('NO repitas ni parafrasees ninguno de estos títulos ya usados: ' . implode(' | ', $avoid) . "\n") : '';
  $prompt = "Eres un director creativo de marketing digital en Ecuador especializado en tendencias virales 2026.\n"
    . $adminInstrBlock
    . $ecuadorContext . "\n"
    . $marketTrendsContext . "\n"
    . "Negocio: {$bizName} | Rubro: {$bizType} | Servicios: {$services}" . ($location !== '' ? " | Ubicación: {$location}" : '') . "\n"
    . "Público: {$audience} | Tono: {$tones} | Canal de reserva: {$channel} | Meta: {$goal}.\n"
    . $avoidText
    . "Genera exactamente {$count} ideas COMPLETAMENTE NUEVAS, variadas y en tendencia actual (mezclando POV/ASMR TikTok, Reels educativos de 12-18s, mitos del rubro, comparativas reales, historias interactivas, testimonios y mínimo 2 ideas conectadas con temporadas/eventos de Ecuador).\n"
    . "Distribuye los formatos equitativamente entre: Reel, Carrusel, Historia, Foto.\n"
    . "Responde ÚNICAMENTE un JSON válido sin markdown con esta estructura exacta:\n"
    . "{\"posts\":[{\"title\":\"título corto distinto max 42 caracteres\",\"format\":\"Reel|Carrusel|Historia|Foto\",\"network\":\"Instagram|TikTok|Facebook\",\"line\":\"Tendencia o Temporada EC\",\"trendTag\":\"Tendencia 2026 o Temporada Ecuador\",\"idea\":\"explicación concreta\",\"titulo\":\"gancho viral 0-3s max 12 palabras\",\"copy\":\"caption atractivo 2 líneas en español\",\"cta\":\"llamado a {$channel}\",\"guion\":[\"Escena 1 (0-3 s): ...\",\"Escena 2 (3-12 s): ...\",\"Escena 3 (12-18 s): ...\"],\"hashtags\":\"#tag1 #tag2 #tag3 #tag4\"}]}";
  $maxTokens = 4096;
} else if ($mode === 'business_plan') {
  $prompt = "Eres un estratega de marketing digital para emprendimientos en Ecuador y Latinoamérica.\n"
    . $adminInstrBlock
    . $ecuadorContext . "\n"
    . $marketTrendsContext . "\n"
    . "Crea un plan estratégico y contenido 100% adaptado a este negocio específico:\n"
    . "Nombre: {$bizName} | Rubro/Giro: {$bizType} | Servicios/Productos: {$services}"
    . ($location !== '' ? " | Ubicación: {$location}" : '') . "\n"
    . "Público objetivo: {$audience} | Tono: {$tones} | Redes: {$networks} | Formatos: {$formats} | Canal de contacto/reservas: {$channel} | Meta mensual: {$goal}.\n"
    . "IMPORTANTE: Adapta cada línea temática, diagnóstico y publicación al giro real \"{$bizType}\" y a sus servicios \"{$services}\" (no uses ejemplos de belleza si el rubro es otro), e incluye al menos 2 ideas conectadas con las festividades/temporadas de Ecuador y las tendencias actuales de redes sociales.\n"
    . "Responde ÚNICAMENTE un JSON válido sin markdown con esta estructura exacta:\n"
    . "{\n"
    . "  \"description\": \"descripción corta y atractiva del negocio (1-2 frases)\",\n"
    . "  \"diagnosis\": {\n"
    . "    \"caracteristicas\": [\"punto 1\", \"punto 2\", \"punto 3\"],\n"
    . "    \"publico\": [\"punto 1\", \"punto 2\", \"punto 3\"],\n"
    . "    \"necesidades\": [\"punto 1\", \"punto 2\", \"punto 3\"],\n"
    . "    \"diferenciadores\": [\"punto 1\", \"punto 2\", \"punto 3\"],\n"
    . "    \"oportunidades\": [\"punto 1\", \"punto 2\", \"punto 3\"]\n"
    . "  },\n"
    . "  \"strategy\": {\n"
    . "    \"objetivos\": [\"objetivo 1\", \"objetivo 2\", \"objetivo 3\"],\n"
    . "    \"estrategias\": [\"estrategia 1\", \"estrategia 2\", \"estrategia 3\"]\n"
    . "  },\n"
    . "  \"lines\": [\n"
    . "    {\"title\": \"<título creativo específico para prueba social del rubro>\", \"pilar\": \"Prueba social\", \"example\": \"Ejemplo concreto\", \"ideas\": [\"idea 1\", \"idea 2\", \"idea 3\", \"idea 4\"]},\n"
    . "    {\"title\": \"<título creativo específico educativo del rubro>\", \"pilar\": \"Educativo\", \"example\": \"Ejemplo concreto\", \"ideas\": [\"idea 1\", \"idea 2\", \"idea 3\", \"idea 4\"]},\n"
    . "    {\"title\": \"<título creativo específico comercial o de temporada en Ecuador>\", \"pilar\": \"Comercial\", \"example\": \"Ejemplo concreto\", \"ideas\": [\"idea 1\", \"idea 2\", \"idea 3\", \"idea 4\"]},\n"
    . "    {\"title\": \"<título creativo específico con tendencia actual de TikTok/Reels>\", \"pilar\": \"Entretenimiento\", \"example\": \"Ejemplo concreto\", \"ideas\": [\"idea 1\", \"idea 2\", \"idea 3\", \"idea 4\"]}\n"
    . "  ],\n"
    . "  \"posts\": [\n"
    . "    {\"idea\": \"tema específico\", \"titulo\": \"gancho corto max 12 palabras\", \"copy\": \"caption atractivo de 2 líneas en español\", \"cta\": \"llamado a la acción hacia {$channel}\", \"guion\": [\"Escena 1 (0-3 s): ...\", \"Escena 2 (3-12 s): ...\", \"Escena 3 (12-18 s): ...\"], \"hashtags\": \"#tag1 #tag2 #tag3 #tag4\"}\n"
    . "  ]\n"
    . "}\n"
    . "Incluye exactamente 4 elementos en \"lines\" (con títulos reales del negocio, nunca genéricos) y 4 a 6 publicaciones variadas en \"posts\".";
  $maxTokens = 4096;
} else if ($mode === 'competitor_analysis') {
  $comps = is_array($body['competitors'] ?? null) ? array_slice($body['competitors'], 0, 3) : [];
  $compLines = [];
  foreach ($comps as $idx => $c) {
    if (!is_array($c)) continue;
    $h = trim((string)($c['handle'] ?? ''));
    $net = trim((string)($c['network'] ?? 'Instagram'));
    $obs = trim((string)($c['observation'] ?? ''));
    $str = trim((string)($c['strength'] ?? ''));
    if ($h !== '' || $obs !== '' || $str !== '') {
      $compLines[] = "Competidor " . ($idx + 1) . ": Cuenta=" . ($h !== '' ? $h : 'Referente local') . " | Red={$net} | Debilidad observada={$obs}" . ($str !== '' ? " | Qué hace bien={$str}" : '');
    }
  }
  $compText = count($compLines) ? implode("\n", $compLines) : "No se indicaron @cuentas específicas; analiza frente al promedio de competidores del rubro {$bizType} en {$location}.";

  $prompt = "Eres un estratega senior de marketing competitivo para emprendimientos en Ecuador.\n"
    . $adminInstrBlock
    . $ecuadorContext . "\n"
    . $marketTrendsContext . "\n"
    . "Negocio propio: {$bizName} | Rubro: {$bizType} | Servicios: {$services}" . ($location !== '' ? " | Ubicación: {$location}" : '') . "\n"
    . "Público objetivo: {$audience} | Tono: {$tones} | Canal de reservas: {$channel} | Meta: {$goal}.\n"
    . "Observaciones sobre competidores:\n{$compText}\n"
    . "Genera un análisis práctico de diferenciación y exactamente 3 ideas de publicaciones listas para superar a esa competencia aprovechando sus puntos débiles.\n"
    . "Responde ÚNICAMENTE un JSON válido sin markdown con esta estructura exacta:\n"
    . "{\n"
    . "  \"summary\": \"Diagnóstico estratégico breve (1-2 frases) explicando cómo diferenciarse en su zona\",\n"
    . "  \"gaps\": [\"Brecha concreta 1 detectada en la competencia\", \"Brecha concreta 2\", \"Brecha concreta 3\"],\n"
    . "  \"advantages\": [\"Ventaja o ángulo ganador 1 para {$bizName}\", \"Ventaja o ángulo ganador 2\"],\n"
    . "  \"ideas\": [\n"
    . "    {\"title\":\"Título corto máx 42 caracteres\",\"format\":\"Reel|Carrusel|Historia|Foto\",\"network\":\"Instagram|TikTok\",\"idea\":\"Qué mostrar y por qué supera a la competencia\",\"titulo\":\"Gancho inicial 0-3s máx 12 palabras\",\"copy\":\"Caption atractivo de 2 líneas en español\",\"cta\":\"Llamado directo hacia {$channel}\",\"guion\":[\"Escena 1 (0-3 s): ...\",\"Escena 2 (3-12 s): ...\",\"Escena 3 (12-18 s): ...\"],\"hashtags\":\"#tag1 #tag2 #tag3 #tag4\"}\n"
    . "  ]\n"
    . "}";
  $maxTokens = 2400;
} else {
  $topic = trim((string)($post['title'] ?? 'Publicación destacada'));
  $network = trim((string)($post['network'] ?? 'Instagram'));
  $format = trim((string)($post['format'] ?? 'Reel'));
  $objective = trim((string)($post['objective'] ?? 'Mostrar resultados reales'));

  $prompt = "Eres un estratega de marketing digital para emprendimientos en Ecuador.\n"
    . $adminInstrBlock
    . $ecuadorContext . "\n"
    . $marketTrendsContext . "\n"
    . "Negocio: {$bizName} | Rubro: {$bizType} | Servicios: {$services}" . ($location !== '' ? " | Ubicación: {$location}" : '') . "\n"
    . "Tono: {$tones} | Canal de reserva: {$channel} | Meta: {$goal}\n"
    . "Publicación: Tema=\"{$topic}\", Red={$network}, Formato={$format}, Objetivo=\"{$objective}\", Campo solicitado=\"{$field}\".\n"
    . "Alinea el formato y el gancho a las tendencias vigentes en {$network} y, si aplica al tema, aprovecha la temporada comercial en Ecuador.\n"
    . "Responde ÚNICAMENTE un JSON válido sin markdown con las claves exactas:\n"
    . "{\"idea\":\"...\",\"titulo\":\"gancho corto max 12 palabras\",\"copy\":\"caption atractivo de 2-3 líneas en español\",\"cta\":\"llamado a la acción hacia {$channel}\",\"guion\":[\"Escena 1 (0-3 s): ...\",\"Escena 2 (3-15 s): ...\",\"Escena 3 (15-20 s): ...\"],\"hashtags\":\"4 hashtags relevantes sin comas\"}";
  $maxTokens = 1600;
}

function pc_http_post_json(string $url, array $headers, array $payload): ?array {
  if (!function_exists('curl_init')) return null;
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
    CURLOPT_CONNECTTIMEOUT => 4,
    CURLOPT_TIMEOUT        => 10,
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
  $models = [
    ['name' => 'gemini-3.1-flash-lite', 'noThink' => true],
    ['name' => 'gemini-3.5-flash', 'noThink' => true],
    ['name' => 'gemini-3.5-flash-lite', 'noThink' => false],
    ['name' => 'gemini-flash-lite-latest', 'noThink' => false]
  ];
  foreach ($models as $mCfg) {
    $modelName = $mCfg['name'];
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($modelName) . ':generateContent';
    $genConfig = [
      'temperature' => 0.85,
      'maxOutputTokens' => $maxTokens,
      'responseMimeType' => 'application/json'
    ];
    if (!empty($mCfg['noThink'])) {
      $genConfig['thinkingConfig'] = ['thinkingBudget' => 0];
    }
    $res = pc_http_post_json($url, [
      'Content-Type: application/json',
      'x-goog-api-key: ' . $geminiKey
    ], [
      'contents' => [['parts' => [['text' => $prompt]]]],
      'generationConfig' => $genConfig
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
          'mode'       => $mode,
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

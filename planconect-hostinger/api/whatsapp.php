<?php
require_once __DIR__ . '/db.php';

date_default_timezone_set('America/Guayaquil');

$cfg = pc_load_config() ?: [];
$err = null;
$pdo = pc_get_pdo($err);

if ($pdo) {
  try {
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS whatsapp_reminders (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_email VARCHAR(190) NOT NULL,
        business_name VARCHAR(180) NOT NULL DEFAULT '',
        phone_e164 VARCHAR(24) NOT NULL,
        plan_key VARCHAR(64) NOT NULL DEFAULT '',
        post_key VARCHAR(64) NOT NULL,
        post_title VARCHAR(255) NOT NULL DEFAULT '',
        network VARCHAR(60) NOT NULL DEFAULT 'Instagram',
        format VARCHAR(40) NOT NULL DEFAULT 'Reel',
        scheduled_date DATE NOT NULL,
        scheduled_time VARCHAR(16) NOT NULL DEFAULT '19:00',
        remind_at DATETIME NOT NULL,
        message_text TEXT NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'pending',
        provider_msg_id VARCHAR(120) DEFAULT NULL,
        error_msg TEXT,
        sent_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_wa_user_post (user_email, plan_key, post_key),
        KEY idx_wa_due (status, remind_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
  } catch (Throwable $e) {
    // Continuar para permitir respuesta controlada si MySQL aún no está listo
  }
}

function pc_wa_load_creds(?PDO $pdo, array $cfg): array {
  $phoneId      = trim((string)($cfg['whatsapp_phone_id'] ?? getenv('WHATSAPP_PHONE_ID') ?? ''));
  $wabaId       = trim((string)($cfg['whatsapp_waba_id'] ?? getenv('WHATSAPP_WABA_ID') ?? ''));
  $token        = trim((string)($cfg['whatsapp_token'] ?? getenv('WHATSAPP_TOKEN') ?? ''));
  $cronSecret   = trim((string)($cfg['whatsapp_cron_secret'] ?? getenv('WHATSAPP_CRON_SECRET') ?? ''));
  $templateName = 'recordatorio_publicacion';
  $templateLang = 'es';
  $enabled      = true;

  if ($pdo) {
    try {
      $raw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'whatsapp_config' LIMIT 1")->fetchColumn();
      if ($raw) {
        $arr = json_decode((string)$raw, true);
        if (is_array($arr)) {
          if ($phoneId === '' && !empty($arr['phoneId']))       $phoneId = trim((string)$arr['phoneId']);
          if ($wabaId === '' && !empty($arr['wabaId']))         $wabaId = trim((string)$arr['wabaId']);
          if ($token === '' && !empty($arr['token']))           $token = trim((string)$arr['token']);
          if ($cronSecret === '' && !empty($arr['cronSecret'])) $cronSecret = trim((string)$arr['cronSecret']);
          if (!empty($arr['templateName'])) $templateName = trim((string)$arr['templateName']);
          if (!empty($arr['templateLang'])) $templateLang = trim((string)$arr['templateLang']);
          if (isset($arr['enabled']))       $enabled = (bool)$arr['enabled'];
        }
      }
    } catch (Throwable $e) {}
  }

  return [
    'phoneId'      => $phoneId,
    'wabaId'       => $wabaId,
    'token'        => $token,
    'cronSecret'   => $cronSecret,
    'templateName' => $templateName,
    'templateLang' => $templateLang,
    'enabled'      => $enabled,
    'configured'   => ($phoneId !== '' && $token !== '' && $enabled)
  ];
}

function pc_wa_normalize_phone(string $raw): string {
  $d = preg_replace('/\D+/', '', $raw);
  if ($d === '') return '';
  if (strpos($d, '00') === 0) $d = substr($d, 2);
  if (strlen($d) === 10 && strpos($d, '09') === 0) {
    $d = '593' . substr($d, 1);
  } elseif (strlen($d) === 9 && strpos($d, '9') === 0) {
    $d = '593' . $d;
  } elseif (strpos($d, '5930') === 0 && strlen($d) === 13) {
    $d = '593' . substr($d, 4);
  }
  if (strpos($d, '0') === 0) return '';
  if (strlen($d) < 10 || strlen($d) > 15) return '';
  return $d;
}

function pc_wa_month_num(string $monthLabel, int $fallback = 0): int {
  $m = mb_strtolower(trim($monthLabel));
  $map = [
    'enero' => 1, 'ene' => 1, 'febrero' => 2, 'feb' => 2, 'marzo' => 3, 'mar' => 3,
    'abril' => 4, 'abr' => 4, 'mayo' => 5, 'may' => 5, 'junio' => 6, 'jun' => 6,
    'julio' => 7, 'jul' => 7, 'agosto' => 8, 'ago' => 8, 'septiembre' => 9, 'sep' => 9,
    'octubre' => 10, 'oct' => 10, 'noviembre' => 11, 'nov' => 11, 'diciembre' => 12, 'dic' => 12
  ];
  foreach ($map as $k => $v) {
    if (strpos($m, $k) !== false) return $v;
  }
  return $fallback > 0 ? $fallback : (int)date('n');
}

function pc_wa_compute_remind_at(string $dateStr, string $timeStr, string $leadMode): string {
  $cleanTime = preg_match('/^\d{1,2}:\d{2}$/', trim($timeStr)) ? trim($timeStr) : '19:00';
  if (strlen($cleanTime) === 4) $cleanTime = '0' . $cleanTime;
  $baseTs = strtotime("{$dateStr} {$cleanTime}:00");
  if (!$baseTs) $baseTs = time() + 3600;

  if ($leadMode === '30m') {
    $remTs = $baseTs - 1800;
  } elseif ($leadMode === '60m') {
    $remTs = $baseTs - 3600;
  } elseif ($leadMode === '120m') {
    $remTs = $baseTs - 7200;
  } elseif ($leadMode === 'morning_08') {
    $remTs = strtotime("{$dateStr} 08:00:00") ?: $baseTs;
  } else {
    $remTs = $baseTs;
  }
  return date('Y-m-d H:i:s', $remTs);
}

function pc_wa_graph_get(string $path, string $token): array {
  if (!function_exists('curl_init') || $token === '') {
    return ['ok' => false, 'error' => 'cURL o token faltante'];
  }
  $ch = curl_init('https://graph.facebook.com/v21.0/' . ltrim($path, '/'));
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT        => 12,
    CURLOPT_HTTPHEADER     => ['Authorization: Bearer ' . $token]
  ]);
  $raw = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err = curl_error($ch);
  curl_close($ch);
  $dec = $raw ? json_decode((string)$raw, true) : null;
  if ($code >= 200 && $code < 300 && is_array($dec)) {
    return ['ok' => true, 'data' => $dec];
  }
  $msg = is_array($dec) && !empty($dec['error']['message']) ? (string)$dec['error']['message'] : ($err ?: ('HTTP ' . $code));
  return ['ok' => false, 'error' => $msg];
}

function pc_wa_collect_diagnostics(array $creds, string $targetPhone = ''): array {
  $diag = [
    'senderDisplay' => '',
    'senderDigits'  => '',
    'sameAsSender'  => false,
    'verifiedName'  => '',
    'phoneStatus'   => '',
    'codeStatus'    => '',
    'accountMode'   => '',
    'nameStatus'    => '',
    'qualityRating' => '',
    'phoneError'    => '',
    'templates'     => []
  ];
  if ($creds['phoneId'] !== '' && $creds['token'] !== '') {
    $pRes = pc_wa_graph_get(
      rawurlencode($creds['phoneId']) . '?fields=display_phone_number,verified_name,code_verification_status,quality_rating,status,account_mode,name_status',
      $creds['token']
    );
    if ($pRes['ok']) {
      $d = $pRes['data'];
      $disp = (string)($d['display_phone_number'] ?? '');
      $digits = preg_replace('/\D+/', '', $disp);
      $diag['senderDisplay'] = $disp;
      $diag['senderDigits']  = $digits;
      $diag['sameAsSender']  = ($targetPhone !== '' && $digits !== '' && $digits === $targetPhone);
      $diag['verifiedName']  = (string)($d['verified_name'] ?? '');
      $diag['phoneStatus']   = (string)($d['status'] ?? '');
      $diag['codeStatus']    = (string)($d['code_verification_status'] ?? '');
      $diag['accountMode']   = (string)($d['account_mode'] ?? '');
      $diag['nameStatus']    = (string)($d['name_status'] ?? '');
      $diag['qualityRating'] = (string)($d['quality_rating'] ?? '');
    } else {
      $diag['phoneError'] = (string)$pRes['error'];
    }
  }
  if ($creds['wabaId'] !== '' && $creds['token'] !== '') {
    $tplRes = pc_wa_graph_get(
      rawurlencode($creds['wabaId']) . '/message_templates?fields=name,status,language,category,rejected_reason&limit=10',
      $creds['token']
    );
    if ($tplRes['ok'] && !empty($tplRes['data']['data']) && is_array($tplRes['data']['data'])) {
      foreach ($tplRes['data']['data'] as $t) {
        $diag['templates'][] = [
          'name'     => (string)($t['name'] ?? ''),
          'status'   => (string)($t['status'] ?? ''),
          'language' => (string)($t['language'] ?? ''),
          'category' => (string)($t['category'] ?? '')
        ];
      }
    }
    $wabaRes = pc_wa_graph_get(
      rawurlencode($creds['wabaId']) . '?fields=account_review_status,business_verification_status,currency,ownership_type',
      $creds['token']
    );
    if ($wabaRes['ok']) {
      $wd = $wabaRes['data'];
      $diag['wabaReview']  = (string)($wd['account_review_status'] ?? '');
      $diag['bizVerified'] = (string)($wd['business_verification_status'] ?? '');
      $diag['wabaCurrency']= (string)($wd['currency'] ?? '');
      $diag['wabaOwner']   = (string)($wd['ownership_type'] ?? '');
    } else {
      $diag['wabaError'] = (string)$wabaRes['error'];
    }
  }
  return $diag;
}

function pc_wa_get_webhook_logs(?PDO $pdo): array {
  if (!$pdo) return [];
  try {
    $raw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'whatsapp_webhook_logs' LIMIT 1")->fetchColumn();
    if ($raw) {
      $arr = json_decode((string)$raw, true);
      if (is_array($arr)) return $arr;
    }
  } catch (Throwable $e) {}
  return [];
}

function pc_wa_send_cloud_message(
  array $creds,
  string $toPhone,
  string $businessName,
  string $whenLabel,
  string $networkFormat,
  string $postTitle
): array {
  if (!function_exists('curl_init')) {
    return ['ok' => false, 'httpCode' => 0, 'error' => 'cURL no disponible en servidor PHP'];
  }

  $tplName = trim((string)($creds['templateName'] ?? 'recordatorio_publicacion'));
  $tplLang = trim((string)($creds['templateLang'] ?? 'es'));

  if (strcasecmp($tplName, 'hello_world') === 0) {
    $tplObj = [
      'name'     => 'hello_world',
      'language' => ['code' => $tplLang !== '' ? $tplLang : 'en_US']
    ];
  } else {
    $tplObj = [
      'name'       => $tplName !== '' ? $tplName : 'recordatorio_publicacion',
      'language'   => ['code' => $tplLang !== '' ? $tplLang : 'es'],
      'components' => [[
        'type'       => 'body',
        'parameters' => [
          ['type' => 'text', 'text' => mb_substr($businessName ?: 'tu emprendimiento', 0, 60)],
          ['type' => 'text', 'text' => mb_substr($whenLabel, 0, 60)],
          ['type' => 'text', 'text' => mb_substr($networkFormat, 0, 60)],
          ['type' => 'text', 'text' => mb_substr($postTitle, 0, 120)]
        ]
      ]]
    ];
  }

  $url = 'https://graph.facebook.com/v21.0/' . rawurlencode($creds['phoneId']) . '/messages';
  $payload = [
    'messaging_product' => 'whatsapp',
    'to'                => $toPhone,
    'type'              => 'template',
    'template'          => $tplObj
  ];

  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
    CURLOPT_CONNECTTIMEOUT => 6,
    CURLOPT_TIMEOUT        => 20,
    CURLOPT_HTTPHEADER     => [
      'Content-Type: application/json',
      'Authorization: Bearer ' . $creds['token']
    ],
    CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
  ]);
  $raw = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $curlErr = curl_error($ch);
  curl_close($ch);

  $dec = $raw ? json_decode((string)$raw, true) : null;
  if ($code >= 200 && $code < 300 && is_array($dec) && !empty($dec['messages'][0]['id'])) {
    return [
      'ok'        => true,
      'httpCode'  => $code,
      'messageId' => (string)$dec['messages'][0]['id'],
      'error'     => null
    ];
  }

  $errMsg = is_array($dec) && !empty($dec['error']['message'])
    ? (string)$dec['error']['message']
    : ($curlErr ?: ('HTTP ' . $code));
  if (is_array($dec) && !empty($dec['error']['error_data']['details'])) {
    $errMsg .= ' (' . (string)$dec['error']['error_data']['details'] . ')';
  }
  $errCode = is_array($dec) && isset($dec['error']['code']) ? (int)$dec['error']['code'] : null;

  return [
    'ok'        => false,
    'httpCode'  => $code,
    'errorCode' => $errCode,
    'error'     => $errMsg
  ];
}

function pc_wa_run_due_batch(PDO $pdo, array $creds): array {
  $dueStmt = $pdo->query("
    SELECT * FROM whatsapp_reminders
    WHERE status = 'pending' AND remind_at <= NOW()
    ORDER BY remind_at ASC
    LIMIT 25
  ");
  $rows = $dueStmt->fetchAll();
  $sent = 0;
  $failed = 0;

  $updOk = $pdo->prepare("
    UPDATE whatsapp_reminders
    SET status = 'sent', provider_msg_id = :mid, error_msg = NULL, sent_at = NOW()
    WHERE id = :id
  ");
  $updFail = $pdo->prepare("
    UPDATE whatsapp_reminders
    SET status = 'failed', error_msg = :err
    WHERE id = :id
  ");

  foreach ($rows as $row) {
    $whenLabel = date('d/m/Y', strtotime($row['scheduled_date'])) . ' a las ' . $row['scheduled_time'];
    $netFmt = $row['network'] . ' (' . $row['format'] . ')';
    $res = pc_wa_send_cloud_message(
      $creds,
      (string)$row['phone_e164'],
      (string)$row['business_name'],
      $whenLabel,
      $netFmt,
      (string)$row['post_title']
    );
    if ($res['ok']) {
      $updOk->execute([':mid' => $res['messageId'], ':id' => (int)$row['id']]);
      $sent++;
    } else {
      $updFail->execute([':err' => mb_substr((string)$res['error'], 0, 500), ':id' => (int)$row['id']]);
      $failed++;
    }
  }

  $remPending = (int)$pdo->query("SELECT COUNT(*) FROM whatsapp_reminders WHERE status = 'pending'")->fetchColumn();
  return [
    'processed' => count($rows),
    'sent'      => $sent,
    'failed'    => $failed,
    'remaining' => $remPending
  ];
}

$method = $_SERVER['REQUEST_METHOD'];
$action = (string)($_GET['action'] ?? '');

// Meta Webhook verification handshake (GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...)
if ($method === 'GET' && isset($_GET['hub_challenge'])) {
  $creds = pc_wa_load_creds($pdo, $cfg);
  $expectedToken = $creds['cronSecret'] !== '' ? $creds['cronSecret'] : 'planconect_wa_webhook';
  $givenToken = (string)($_GET['hub_verify_token'] ?? '');
  if ($givenToken !== '' && hash_equals($expectedToken, $givenToken)) {
    http_response_code(200);
    header('Content-Type: text/plain; charset=utf-8');
    echo (string)$_GET['hub_challenge'];
    exit;
  }
  pc_json(['ok' => false, 'error' => 'Verify token inválido'], 403);
}

if ($method === 'GET' && $action === 'webhook_logs') {
  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  if (!pc_is_admin_email($email, $cfg)) {
    pc_json(['ok' => false, 'error' => 'Solo administradoras'], 403);
  }
  pc_json(['ok' => true, 'logs' => pc_wa_get_webhook_logs($pdo)]);
}

if ($method === 'GET' && $action === 'status') {
  $creds = pc_wa_load_creds($pdo, $cfg);
  $pid = $creds['phoneId'];
  $preview = $pid !== '' ? (strlen($pid) > 8 ? substr($pid, 0, 4) . '••••' . substr($pid, -4) : $pid) : '';
  $pendingCount = 0;
  $sentCount = 0;
  $failedCount = 0;
  if ($pdo) {
    try {
      $pendingCount = (int)$pdo->query("SELECT COUNT(*) FROM whatsapp_reminders WHERE status = 'pending'")->fetchColumn();
      $sentCount = (int)$pdo->query("SELECT COUNT(*) FROM whatsapp_reminders WHERE status = 'sent'")->fetchColumn();
      $failedCount = (int)$pdo->query("SELECT COUNT(*) FROM whatsapp_reminders WHERE status = 'failed'")->fetchColumn();
    } catch (Throwable $e) {}
  }
  pc_json([
    'ok'             => true,
    'configured'     => $creds['configured'],
    'enabled'        => $creds['enabled'],
    'mode'           => $creds['configured'] ? 'live' : 'sandbox',
    'phoneIdPreview' => $preview,
    'templateName'   => $creds['templateName'],
    'templateLang'   => $creds['templateLang'],
    'hasCronSecret'  => $creds['cronSecret'] !== '',
    'pendingCount'   => $pendingCount,
    'sentCount'      => $sentCount,
    'failedCount'    => $failedCount
  ]);
}

if ($method === 'GET' && $action === 'list') {
  if (!$pdo) pc_json(['ok' => true, 'reminders' => []]);
  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  $isAdmin = pc_is_admin_email($email, $cfg);
  try {
    if ($isAdmin && empty($_GET['onlyMine'])) {
      $rows = $pdo->query("
        SELECT id, user_email, business_name, phone_e164, plan_key, post_key, post_title, network, format,
               scheduled_date, scheduled_time, remind_at, message_text, status, error_msg, sent_at
        FROM whatsapp_reminders
        ORDER BY remind_at ASC
        LIMIT 50
      ")->fetchAll();
    } else {
      $st = $pdo->prepare("
        SELECT id, user_email, business_name, phone_e164, plan_key, post_key, post_title, network, format,
               scheduled_date, scheduled_time, remind_at, message_text, status, error_msg, sent_at
        FROM whatsapp_reminders
        WHERE user_email = :email AND status <> 'cancelled'
        ORDER BY remind_at ASC
        LIMIT 30
      ");
      $st->execute([':email' => $email]);
      $rows = $st->fetchAll();
    }
    pc_json(['ok' => true, 'reminders' => $rows]);
  } catch (Throwable $e) {
    pc_json(['ok' => false, 'error' => $e->getMessage()], 500);
  }
}

if ($action === 'run_cron') {
  if (!$pdo) pc_json(['ok' => false, 'error' => 'Base de datos no disponible'], 500);
  $creds = pc_wa_load_creds($pdo, $cfg);
  $bodyData = $method === 'POST' ? pc_read_body() : [];
  $reqKey = trim((string)($_GET['key'] ?? ($bodyData['key'] ?? '')));
  $adminEmail = strtolower(trim((string)($_GET['email'] ?? ($bodyData['email'] ?? ''))));

  $authorized = pc_is_admin_email($adminEmail, $cfg)
    || ($creds['cronSecret'] !== '' && hash_equals($creds['cronSecret'], $reqKey));

  if (!$authorized) {
    pc_json(['ok' => false, 'error' => 'No autorizado para ejecutar envíos'], 403);
  }
  $expiredSubs = pc_expire_overdue_subscriptions($pdo);

  if (!$creds['configured']) {
    $pending = (int)$pdo->query("SELECT COUNT(*) FROM whatsapp_reminders WHERE status = 'pending'")->fetchColumn();
    pc_json([
      'ok'                   => true,
      'mode'                 => 'sandbox',
      'configured'           => false,
      'processed'            => 0,
      'sent'                 => 0,
      'remaining'            => $pending,
      'expiredSubscriptions' => count($expiredSubs),
      'message'              => 'Faltan Phone Number ID y Token permanente de Meta Cloud API en Administración.'
    ]);
  }

  $res = pc_wa_run_due_batch($pdo, $creds);
  pc_json(array_merge([
    'ok'                   => true,
    'mode'                 => 'live',
    'configured'           => true,
    'expiredSubscriptions' => count($expiredSubs)
  ], $res));
}

if ($method === 'POST') {
  $data = pc_read_body();
  if (($data['object'] ?? '') === 'whatsapp_business_account' && !empty($data['entry']) && is_array($data['entry'])) {
    $logs = pc_wa_get_webhook_logs($pdo);
    foreach ($data['entry'] as $ent) {
      foreach (($ent['changes'] ?? []) as $chg) {
        $statuses = $chg['value']['statuses'] ?? [];
        if (!is_array($statuses)) continue;
        foreach ($statuses as $st) {
          $wamid = (string)($st['id'] ?? '');
          $statusVal = (string)($st['status'] ?? '');
          $recId = (string)($st['recipient_id'] ?? '');
          $firstErr = is_array($st['errors'][0] ?? null) ? $st['errors'][0] : null;
          $errCode = $firstErr && isset($firstErr['code']) ? (int)$firstErr['code'] : null;
          $errTitle = $firstErr ? (string)($firstErr['title'] ?? ($firstErr['message'] ?? '')) : '';
          $errDetails = $firstErr && !empty($firstErr['error_data']['details']) ? (string)$firstErr['error_data']['details'] : '';
          array_unshift($logs, [
            'time'         => date('Y-m-d H:i:s'),
            'wamid'        => $wamid,
            'recipient'    => $recId,
            'status'       => $statusVal,
            'errorCode'    => $errCode,
            'errorTitle'   => $errTitle,
            'errorDetails' => $errDetails
          ]);
          if ($pdo && $wamid !== '' && $statusVal === 'failed') {
            $errLine = trim(($errCode ? "#{$errCode} " : '') . $errTitle . ($errDetails ? " ({$errDetails})" : ''));
            try {
              $pdo->prepare("UPDATE whatsapp_reminders SET status = 'failed', error_msg = :err WHERE provider_msg_id = :wid")
                  ->execute([':err' => mb_substr($errLine ?: 'Meta webhook failed', 0, 500), ':wid' => $wamid]);
            } catch (Throwable $e) {}
          }
        }
      }
    }
    $logs = array_slice($logs, 0, 12);
    if ($pdo) {
      try {
        $pdo->prepare("INSERT INTO app_settings (setting_key, setting_value_json) VALUES ('whatsapp_webhook_logs', :v) ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)")
            ->execute([':v' => json_encode($logs, JSON_UNESCAPED_UNICODE)]);
      } catch (Throwable $e) {}
    }
    pc_json(['ok' => true, 'received' => true]);
  }
  $postAction = (string)($data['action'] ?? '');
  $email = strtolower(trim((string)($data['email'] ?? '')));
  $creds = pc_wa_load_creds($pdo, $cfg);

  if ($postAction === 'send_test') {
    $phone = pc_wa_normalize_phone((string)($data['phone'] ?? ''));
    $bizName = trim((string)($data['businessName'] ?? 'PlanConect'));
    if ($phone === '') {
      pc_json(['ok' => false, 'error' => 'Ingresa un número de WhatsApp válido (ej. 0991234567 o +593991234567)'], 400);
    }

    $sampleText = "Hola {$bizName}, no te olvides de que hoy a las 19:00 debes hacer tu publicación en Instagram (Reel).";
    if (!$creds['configured']) {
      pc_json([
        'ok'          => true,
        'mode'        => 'sandbox_ready',
        'configured'  => false,
        'phoneE164'   => '+' . $phone,
        'previewText' => $sampleText,
        'message'     => 'Configuración lista en modo prueba. Falta ingresar Phone Number ID y Access Token de Meta WhatsApp Cloud API.'
      ]);
    }

    $diag = pc_wa_collect_diagnostics($creds, $phone);
    $diag['webhookLogs'] = pc_wa_get_webhook_logs($pdo);
    $sendRes = pc_wa_send_cloud_message(
      $creds,
      $phone,
      $bizName,
      'hoy a las 19:00',
      'Instagram (Reel)',
      'Prueba de recordatorio automático PlanConect'
    );
    if ($sendRes['ok']) {
      pc_json([
        'ok'        => true,
        'mode'      => 'live',
        'phoneE164' => '+' . $phone,
        'messageId' => $sendRes['messageId'],
        'diag'      => $diag
      ]);
    }
    pc_json([
      'ok'        => false,
      'mode'      => 'live',
      'phoneE164' => '+' . $phone,
      'errorCode' => $sendRes['errorCode'] ?? null,
      'error'     => $sendRes['error'] ?: 'Meta API rechazó el envío de prueba',
      'diag'      => $diag
    ], 502);
  }

  if ($postAction === 'schedule_batch') {
    if (!$pdo) {
      pc_json(['ok' => false, 'error' => 'Base de datos no disponible'], 500);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
      pc_json(['ok' => false, 'error' => 'Inicia sesión con tu correo para programar recordatorios'], 400);
    }
    $phone = pc_wa_normalize_phone((string)($data['phone'] ?? ''));
    if ($phone === '') {
      pc_json(['ok' => false, 'error' => 'Ingresa tu número de WhatsApp en Mi Negocio o aquí (ej. 0991234567)'], 400);
    }
    $bizName = trim((string)($data['businessName'] ?? 'Tu emprendimiento'));
    $leadMode = (string)($data['leadMode'] ?? '60m');
    $posts = is_array($data['posts'] ?? null) ? $data['posts'] : [];

    if (!count($posts)) {
      pc_json(['ok' => false, 'error' => 'No hay publicaciones pendientes para programar'], 400);
    }

    $upsert = $pdo->prepare("
      INSERT INTO whatsapp_reminders
        (user_email, business_name, phone_e164, plan_key, post_key, post_title, network, format, scheduled_date, scheduled_time, remind_at, message_text, status)
      VALUES
        (:email, :biz, :phone, :plan, :pkey, :title, :net, :fmt, :sdate, :stime, :rem, :msg, 'pending')
      ON DUPLICATE KEY UPDATE
        business_name = VALUES(business_name),
        phone_e164 = VALUES(phone_e164),
        post_title = VALUES(post_title),
        network = VALUES(network),
        format = VALUES(format),
        scheduled_date = VALUES(scheduled_date),
        scheduled_time = VALUES(scheduled_time),
        remind_at = VALUES(remind_at),
        message_text = VALUES(message_text),
        status = IF(status = 'sent', 'sent', 'pending')
    ");

    $count = 0;
    foreach ($posts as $p) {
      $postKey = trim((string)($p['postKey'] ?? ''));
      if ($postKey === '') continue;
      $planKey = trim((string)($p['planKey'] ?? 'plan-actual'));
      $year = (int)($p['year'] ?? date('Y'));
      $monthNum = pc_wa_month_num((string)($p['monthLabel'] ?? ''), (int)($p['monthNum'] ?? 0));
      $day = max(1, min(31, (int)($p['day'] ?? 1)));
      $schedDate = sprintf('%04d-%02d-%02d', $year, $monthNum, $day);
      $schedTime = trim((string)($p['scheduledTime'] ?? '19:00'));
      $weekday = trim((string)($p['weekday'] ?? 'próximo'));
      $title = trim((string)($p['title'] ?? 'Publicación programada'));
      $net = trim((string)($p['network'] ?? 'Instagram'));
      $fmt = trim((string)($p['format'] ?? 'Reel'));
      $remindAt = pc_wa_compute_remind_at($schedDate, $schedTime, $leadMode);

      $msgText = "Hola {$bizName}, no te olvides de que el día {$weekday} {$day} a las {$schedTime} debes hacer tu publicación en {$net} ({$fmt}) sobre: \"{$title}\".";

      $upsert->execute([
        ':email' => $email,
        ':biz'   => mb_substr($bizName, 0, 180),
        ':phone' => $phone,
        ':plan'  => mb_substr($planKey, 0, 64),
        ':pkey'  => mb_substr($postKey, 0, 64),
        ':title' => mb_substr($title, 0, 255),
        ':net'   => mb_substr($net, 0, 60),
        ':fmt'   => mb_substr($fmt, 0, 40),
        ':sdate' => $schedDate,
        ':stime' => mb_substr($schedTime, 0, 16),
        ':rem'   => $remindAt,
        ':msg'   => $msgText
      ]);
      $count++;
    }

    pc_json([
      'ok'             => true,
      'configured'     => $creds['configured'],
      'mode'           => $creds['configured'] ? 'live' : 'sandbox',
      'scheduledCount' => $count,
      'phoneE164'      => '+' . $phone
    ]);
  }

  if ($postAction === 'cancel_reminder') {
    if (!$pdo) pc_json(['ok' => false, 'error' => 'Base de datos no disponible'], 500);
    $id = (int)($data['id'] ?? 0);
    if (!$id) pc_json(['ok' => false, 'error' => 'ID inválido'], 400);
    if (pc_is_admin_email($email, $cfg)) {
      $pdo->prepare("UPDATE whatsapp_reminders SET status = 'cancelled' WHERE id = :id")->execute([':id' => $id]);
    } else {
      $pdo->prepare("UPDATE whatsapp_reminders SET status = 'cancelled' WHERE id = :id AND user_email = :email")
          ->execute([':id' => $id, ':email' => $email]);
    }
    pc_json(['ok' => true]);
  }
}

pc_json(['ok' => false, 'error' => 'Solicitud inválida'], 400);

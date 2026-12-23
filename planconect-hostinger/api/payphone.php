<?php
require_once __DIR__ . '/db.php';

date_default_timezone_set('America/Guayaquil');

$cfg = pc_load_config() ?: [];
$err = null;
$pdo = pc_get_pdo($err);

function pc_payphone_load_creds(?PDO $pdo, array $cfg): array {
  $token   = trim((string)($cfg['payphone_token'] ?? getenv('PAYPHONE_TOKEN') ?? ''));
  $storeId = trim((string)($cfg['payphone_store_id'] ?? getenv('PAYPHONE_STORE_ID') ?? ''));
  $taxPct  = 0.0;
  $enabled = true;

  if ($pdo) {
    try {
      $stmt = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'payphone_config' LIMIT 1");
      $raw = $stmt->fetchColumn();
      if ($raw) {
        $arr = json_decode((string)$raw, true);
        if (is_array($arr)) {
          if ($token === '' && !empty($arr['token'])) {
            $token = trim((string)$arr['token']);
          }
          if ($storeId === '' && !empty($arr['storeId'])) {
            $storeId = trim((string)$arr['storeId']);
          }
          if (isset($arr['taxPct'])) {
            $taxPct = max(0.0, min(25.0, (float)$arr['taxPct']));
          }
          if (isset($arr['enabled'])) {
            $enabled = (bool)$arr['enabled'];
          }
        }
      }
    } catch (Throwable $e) {
      // Continuar con config.php si app_settings aún no existe
    }
  }

  return [
    'token'      => $token,
    'storeId'    => $storeId,
    'taxPct'     => $taxPct,
    'enabled'    => $enabled,
    'configured' => ($token !== '' && $storeId !== '' && $enabled)
  ];
}

function pc_payphone_post(string $url, string $token, array $payload): array {
  if (!function_exists('curl_init')) {
    return ['httpCode' => 0, 'body' => null, 'error' => 'cURL no disponible en servidor PHP'];
  }
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
    CURLOPT_CONNECTTIMEOUT => 6,
    CURLOPT_TIMEOUT        => 20,
    CURLOPT_HTTPHEADER     => [
      'Content-Type: application/json',
      'Authorization: Bearer ' . $token
    ],
    CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
  ]);
  $raw = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $curlErr = curl_error($ch);
  curl_close($ch);
  $decoded = $raw ? json_decode((string)$raw, true) : null;
  return [
    'httpCode' => $code,
    'body'     => is_array($decoded) ? $decoded : $raw,
    'error'    => $curlErr ?: null
  ];
}

function pc_payphone_base_url(): string {
  $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
  $host = $_SERVER['HTTP_HOST'] ?? 'www.planconect.com';
  $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/payphone.php')), '/');
  $root = preg_replace('#/api$#', '', $dir);
  return $scheme . '://' . $host . ($root ? $root : '');
}

function pc_payphone_activate_plan(PDO $pdo, string $email, string $bizName, string $planId, string $txCode, float $amountUsd, string $methodLabel): array {
  date_default_timezone_set('America/Guayaquil');
  $todayEs = pc_format_es_date(time());
  $newExpTs = strtotime('+30 days');

  $userId = null;
  $prevPlan = 'Gratis';
  if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $uStmt = $pdo->prepare('SELECT id, subscription_plan, renewal_date FROM users WHERE email = :email LIMIT 1');
    $uStmt->execute([':email' => strtolower($email)]);
    $uRow = $uStmt->fetch();
    if ($uRow) {
      $userId = (int)$uRow['id'];
      $prevPlan = (string)($uRow['subscription_plan'] ?: 'Gratis');
      $curExpTs = pc_parse_es_date((string)($uRow['renewal_date'] ?? ''));
      if (strcasecmp($prevPlan, $planId) === 0 && $curExpTs !== null && $curExpTs >= strtotime('today')) {
        $newExpTs = strtotime('+30 days', $curExpTs);
      }
      $renewalEs = pc_format_es_date($newExpTs);
      $updU = $pdo->prepare("UPDATE users SET subscription_plan = :plan, status = 'Activo', renewal_date = :ren WHERE id = :id");
      $updU->execute([':plan' => $planId, ':ren' => $renewalEs, ':id' => $userId]);
    } else {
      $renewalEs = pc_format_es_date($newExpTs);
    }

    $snapStmt = $pdo->prepare('SELECT state_json FROM user_snapshots WHERE email = :email LIMIT 1');
    $snapStmt->execute([':email' => strtolower($email)]);
    $snapRaw = $snapStmt->fetchColumn();
    if ($snapRaw) {
      $snap = json_decode((string)$snapRaw, true);
      if (is_array($snap)) {
        $snap['subscription'] = $planId;
        unset($snap['pendingExpiredNotice']);
        $snapSave = $pdo->prepare('UPDATE user_snapshots SET state_json = :js WHERE email = :email');
        $snapSave->execute([
          ':js'    => json_encode($snap, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
          ':email' => strtolower($email)
        ]);
      }
    }
  } else {
    $renewalEs = pc_format_es_date($newExpTs);
  }

  $payUpd = $pdo->prepare('
    INSERT INTO payments (payment_code, user_id, business_name, plan_name, amount, method, status, payment_date)
    VALUES (:code, :uid, :biz, :plan, :amt, :method, :status, :pdate)
    ON DUPLICATE KEY UPDATE status = VALUES(status), amount = VALUES(amount), method = VALUES(method), payment_date = VALUES(payment_date)
  ');
  $payUpd->execute([
    ':code'   => mb_substr($txCode, 0, 40),
    ':uid'    => $userId,
    ':biz'    => mb_substr($bizName ?: 'Emprendimiento', 0, 180),
    ':plan'   => mb_substr($planId, 0, 40),
    ':amt'    => $amountUsd,
    ':method' => mb_substr($methodLabel, 0, 80),
    ':status' => 'Pagado',
    ':pdate'  => $todayEs
  ]);

  $chgStmt = $pdo->prepare('
    INSERT IGNORE INTO plan_changes (change_code, user_id, business_name, from_plan, to_plan, actor, changed_at)
    VALUES (:code, :uid, :biz, :from_p, :to_p, :actor, :cdate)
  ');
  $chgStmt->execute([
    ':code'   => 'CHG-' . substr(preg_replace('/[^A-Za-z0-9]/', '', $txCode), -8),
    ':uid'    => $userId,
    ':biz'    => mb_substr($bizName ?: 'Emprendimiento', 0, 180),
    ':from_p' => mb_substr($prevPlan, 0, 40),
    ':to_p'   => mb_substr($planId, 0, 40),
    ':actor'  => mb_substr($methodLabel, 0, 120),
    ':cdate'  => $todayEs . ' · ' . date('H:i')
  ]);

  return [
    'renewalDate' => $renewalEs,
    'daysLeft'    => pc_subscription_days_left($newExpTs) ?? 30
  ];
}

$method = $_SERVER['REQUEST_METHOD'];
$action = (string)($_GET['action'] ?? '');

if ($method === 'GET' && $action === 'status') {
  $creds = pc_payphone_load_creds($pdo, $cfg);
  $sid = $creds['storeId'];
  $maskedSid = $sid !== '' ? (strlen($sid) > 8 ? substr($sid, 0, 4) . '••••' . substr($sid, -4) : $sid) : '';
  pc_json([
    'ok'             => true,
    'configured'     => $creds['configured'],
    'enabled'        => $creds['enabled'],
    'taxPct'         => $creds['taxPct'],
    'storeIdPreview' => $maskedSid,
    'mode'           => $creds['configured'] ? 'live' : 'sandbox'
  ]);
}

if ($method === 'GET' && $action === 'callback') {
  $ppId = (int)($_GET['id'] ?? 0);
  $clientTxId = trim((string)($_GET['clientTransactionId'] ?? $_GET['clientTxId'] ?? ''));
  $baseUrl = pc_payphone_base_url();

  if (!$ppId || $clientTxId === '') {
    header('Location: ' . $baseUrl . '/?payphone=cancelled#planes');
    exit;
  }

  $creds = pc_payphone_load_creds($pdo, $cfg);
  if (!$creds['configured']) {
    header('Location: ' . $baseUrl . '/?payphone=error&reason=not_configured#planes');
    exit;
  }

  $txMeta = ['email' => '', 'businessName' => 'Emprendimiento', 'planId' => 'Pro', 'amountUsd' => 10.0];
  if ($pdo) {
    try {
      $st = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
      $st->execute([':k' => 'payphone_tx_' . $clientTxId]);
      $rawMeta = $st->fetchColumn();
      if ($rawMeta) {
        $dec = json_decode((string)$rawMeta, true);
        if (is_array($dec)) $txMeta = array_merge($txMeta, $dec);
      }
    } catch (Throwable $e) {}
  }

  $confirmRes = pc_payphone_post('https://pay.payphonetodoesposible.com/api/button/V2/Confirm', $creds['token'], [
    'id'         => $ppId,
    'clientTxId' => $clientTxId
  ]);

  $body = is_array($confirmRes['body']) ? $confirmRes['body'] : [];
  $statusCode = (int)($body['statusCode'] ?? 0);
  $txStatus = (string)($body['transactionStatus'] ?? '');

  if ($confirmRes['httpCode'] >= 200 && $confirmRes['httpCode'] < 300 && ($statusCode === 3 || strcasecmp($txStatus, 'Approved') === 0)) {
    $actInfo = ['renewalDate' => pc_format_es_date(strtotime('+30 days')), 'daysLeft' => 30];
    if ($pdo) {
      try {
        $actInfo = pc_payphone_activate_plan(
          $pdo,
          (string)$txMeta['email'],
          (string)$txMeta['businessName'],
          (string)$txMeta['planId'],
          $clientTxId,
          (float)$txMeta['amountUsd'],
          'PayPhone En Línea'
        );
      } catch (Throwable $e) {}
    }
    $q = http_build_query([
      'payphone' => 'approved',
      'plan'     => (string)$txMeta['planId'],
      'tx'       => $clientTxId,
      'ppid'     => $ppId,
      'renewal'  => $actInfo['renewalDate'],
      'daysLeft' => $actInfo['daysLeft']
    ]);
    header('Location: ' . $baseUrl . '/?' . $q . '#planes');
    exit;
  }

  if ($pdo) {
    try {
      $upd = $pdo->prepare("UPDATE payments SET status = 'Rechazado' WHERE payment_code = :code");
      $upd->execute([':code' => $clientTxId]);
    } catch (Throwable $e) {}
  }
  $reason = (string)($body['message'] ?? $txStatus ?? 'Transacción no aprobada');
  header('Location: ' . $baseUrl . '/?payphone=rejected&reason=' . urlencode($reason) . '#planes');
  exit;
}

if ($method === 'POST') {
  $data = pc_read_body();
  $postAction = (string)($data['action'] ?? 'prepare');
  $creds = pc_payphone_load_creds($pdo, $cfg);

  if ($postAction === 'box_confirm') {
    $ppId = (int)($data['id'] ?? $data['transactionId'] ?? 0);
    $clientTxId = trim((string)($data['clientTxId'] ?? $data['clientTransactionId'] ?? ''));
    if (!$ppId || $clientTxId === '') {
      pc_json(['ok' => false, 'error' => 'Faltan parámetros de confirmación PayPhone'], 400);
    }
    if (!$creds['configured']) {
      pc_json(['ok' => false, 'error' => 'PayPhone no está configurado en el servidor'], 400);
    }

    $txMeta = ['email' => '', 'businessName' => 'Emprendimiento', 'planId' => 'Pro', 'amountUsd' => 10.0];
    if ($pdo) {
      try {
        $st = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
        $st->execute([':k' => 'payphone_tx_' . $clientTxId]);
        $rawMeta = $st->fetchColumn();
        if ($rawMeta) {
          $dec = json_decode((string)$rawMeta, true);
          if (is_array($dec)) $txMeta = array_merge($txMeta, $dec);
        }
      } catch (Throwable $e) {}
    }

    $confirmRes = pc_payphone_post('https://pay.payphonetodoesposible.com/api/button/V2/Confirm', $creds['token'], [
      'id'         => $ppId,
      'clientTxId' => $clientTxId
    ]);
    $body = is_array($confirmRes['body']) ? $confirmRes['body'] : [];
    $statusCode = (int)($body['statusCode'] ?? 0);
    $txStatus = (string)($body['transactionStatus'] ?? '');

    if ($confirmRes['httpCode'] >= 200 && $confirmRes['httpCode'] < 300 && ($statusCode === 3 || strcasecmp($txStatus, 'Approved') === 0)) {
      $actInfo = ['renewalDate' => pc_format_es_date(strtotime('+30 days')), 'daysLeft' => 30];
      if ($pdo) {
        try {
          $actInfo = pc_payphone_activate_plan(
            $pdo,
            (string)$txMeta['email'],
            (string)$txMeta['businessName'],
            (string)$txMeta['planId'],
            $clientTxId,
            (float)$txMeta['amountUsd'],
            'PayPhone Cajita'
          );
        } catch (Throwable $e) {}
      }
      pc_json([
        'ok'          => true,
        'approved'    => true,
        'planId'      => (string)$txMeta['planId'],
        'tx'          => $clientTxId,
        'ppId'        => $ppId,
        'renewalDate' => $actInfo['renewalDate'],
        'daysLeft'    => $actInfo['daysLeft']
      ]);
    }

    if ($pdo) {
      try {
        $upd = $pdo->prepare("UPDATE payments SET status = 'Rechazado' WHERE payment_code = :code");
        $upd->execute([':code' => $clientTxId]);
      } catch (Throwable $e) {}
    }
    $reason = (string)($body['message'] ?? $txStatus ?? 'Transacción no aprobada');
    pc_json(['ok' => false, 'approved' => false, 'error' => $reason], 422);
  }

  $email = strtolower(trim((string)($data['email'] ?? '')));
  $bizName = trim((string)($data['businessName'] ?? 'Emprendimiento'));
  $planId = trim((string)($data['planId'] ?? 'Pro'));
  $planTitle = trim((string)($data['planTitle'] ?? $planId));
  $amountUsd = round((float)($data['amountUsd'] ?? 0), 2);

  if ($amountUsd <= 0) {
    pc_json(['ok' => false, 'error' => 'El plan seleccionado no requiere cobro'], 400);
  }

  $clientTxId = 'PC' . date('ymdHis') . strtoupper(substr(bin2hex(random_bytes(2)), 0, 3));
  $clientTxId = substr($clientTxId, 0, 15);
  $todayEs = date('d') . ' ' . ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][(int)date('n') - 1] . ' ' . date('Y');

  // Guardar orden pendiente en BD
  if ($pdo) {
    try {
      $metaStmt = $pdo->prepare('
        INSERT INTO app_settings (setting_key, setting_value_json)
        VALUES (:k, :v)
        ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)
      ');
      $metaStmt->execute([
        ':k' => 'payphone_tx_' . $clientTxId,
        ':v' => json_encode([
          'email'        => $email,
          'businessName' => $bizName,
          'planId'       => $planId,
          'planTitle'    => $planTitle,
          'amountUsd'    => $amountUsd,
          'createdAt'    => date('c')
        ], JSON_UNESCAPED_UNICODE)
      ]);
      $payStmt = $pdo->prepare('
        INSERT INTO payments (payment_code, user_id, business_name, plan_name, amount, method, status, payment_date)
        VALUES (:code, NULL, :biz, :plan, :amt, :method, :status, :pdate)
      ');
      $payStmt->execute([
        ':code'   => $clientTxId,
        ':biz'    => mb_substr($bizName, 0, 180),
        ':plan'   => mb_substr($planId, 0, 40),
        ':amt'    => $amountUsd,
        ':method' => 'PayPhone En Línea',
        ':status' => 'Pendiente',
        ':pdate'  => $todayEs
      ]);
    } catch (Throwable $e) {}
  }

  if ($postAction === 'simulate_approve') {
    $actInfo = ['renewalDate' => pc_format_es_date(strtotime('+30 days')), 'daysLeft' => 30];
    if ($pdo) {
      try {
        $actInfo = pc_payphone_activate_plan($pdo, $email, $bizName, $planId, $clientTxId, $amountUsd, 'PayPhone (Prueba)');
      } catch (Throwable $e) {}
    }
    pc_json([
      'ok'          => true,
      'mode'        => 'sandbox',
      'approved'    => true,
      'clientTxId'  => $clientTxId,
      'planId'      => $planId,
      'renewalDate' => $actInfo['renewalDate'],
      'daysLeft'    => $actInfo['daysLeft']
    ]);
  }

  if (!$creds['configured']) {
    pc_json([
      'ok'         => true,
      'mode'       => 'sandbox_ready',
      'configured' => false,
      'clientTxId' => $clientTxId,
      'message'    => 'Faltan Token y StoreID de PayPhone en Administración o config.php.'
    ]);
  }

  $taxPct = (float)$creds['taxPct'];
  $totalCents = (int)round($amountUsd * 100);
  if ($taxPct > 0) {
    $baseCents = (int)round($totalCents / (1 + ($taxPct / 100)));
    $taxCents = $totalCents - $baseCents;
    $withTax = $baseCents;
    $withoutTax = 0;
  } else {
    $withTax = 0;
    $taxCents = 0;
    $withoutTax = $totalCents;
  }

  $baseUrl = pc_payphone_base_url();

  if ($postAction === 'box_prepare') {
    pc_json([
      'ok'         => true,
      'mode'       => 'live_box',
      'configured' => true,
      'clientTxId' => $clientTxId,
      'boxConfig'  => [
        'token'               => $creds['token'],
        'storeId'             => $creds['storeId'],
        'clientTransactionId' => $clientTxId,
        'amount'              => $totalCents,
        'amountWithoutTax'    => $withoutTax,
        'amountWithTax'       => $withTax,
        'tax'                 => $taxCents,
        'service'             => 0,
        'tip'                 => 0,
        'currency'            => 'USD',
        'reference'           => mb_substr("Plan {$planTitle} - {$bizName}", 0, 90),
        'lang'                => 'es',
        'defaultMethod'       => 'card',
        'timeZone'            => -5,
        'responseUrl'         => $baseUrl . '/api/payphone.php?action=callback'
      ]
    ]);
  }

  $prepPayload = [
    'amount'              => $totalCents,
    'amountWithoutTax'    => $withoutTax,
    'amountWithTax'       => $withTax,
    'tax'                 => $taxCents,
    'service'             => 0,
    'tip'                 => 0,
    'currency'            => 'USD',
    'storeId'             => $creds['storeId'],
    'reference'           => mb_substr("Plan {$planTitle} - {$bizName}", 0, 90),
    'clientTransactionId' => $clientTxId,
    'responseUrl'         => $baseUrl . '/api/payphone.php?action=callback',
    'cancellationUrl'     => $baseUrl . '/?payphone=cancelled#planes'
  ];

  $prepRes = pc_payphone_post('https://pay.payphonetodoesposible.com/api/button/Prepare', $creds['token'], $prepPayload);
  $body = is_array($prepRes['body']) ? $prepRes['body'] : [];
  $checkoutUrl = (string)($body['payWithPayPhone'] ?? $body['payWithCard'] ?? '');

  if ($prepRes['httpCode'] >= 200 && $prepRes['httpCode'] < 300 && $checkoutUrl !== '') {
    pc_json([
      'ok'          => true,
      'mode'        => 'live',
      'configured'  => true,
      'clientTxId'  => $clientTxId,
      'paymentId'   => $body['paymentId'] ?? null,
      'checkoutUrl' => $checkoutUrl,
      'payWithCard' => (string)($body['payWithCard'] ?? $checkoutUrl)
    ]);
  }

  $errMsg = is_array($body) ? (string)($body['message'] ?? json_encode($body, JSON_UNESCAPED_UNICODE)) : (string)($prepRes['error'] ?? 'Error al iniciar PayPhone');
  pc_json([
    'ok'         => false,
    'mode'       => 'live',
    'configured' => true,
    'httpCode'   => $prepRes['httpCode'],
    'error'      => $errMsg ?: 'No se pudo preparar la transacción en PayPhone'
  ], 422);
}

pc_json(['ok' => false, 'error' => 'Solicitud inválida'], 400);

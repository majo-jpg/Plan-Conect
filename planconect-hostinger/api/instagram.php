<?php
require_once __DIR__ . '/db.php';

date_default_timezone_set('America/Guayaquil');

$reqOrigin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
if ($reqOrigin !== '' && preg_match('#^https://(www\.)?planconect\.com$#i', $reqOrigin)) {
  header('Access-Control-Allow-Origin: ' . $reqOrigin);
  header('Vary: Origin');
  header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
  header('Access-Control-Allow-Headers: Content-Type');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
  http_response_code(204);
  exit;
}

$cfg = pc_load_config() ?: [];
$err = null;
$pdo = pc_get_pdo($err);

if ($pdo) {
  try {
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS social_accounts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_email VARCHAR(190) NOT NULL,
        platform VARCHAR(32) NOT NULL DEFAULT 'instagram',
        ig_user_id VARCHAR(80) NOT NULL,
        ig_username VARCHAR(120) NOT NULL DEFAULT '',
        access_token TEXT NOT NULL,
        token_expires_at DATETIME DEFAULT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'connected',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_social_user_plat (user_email, platform)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS scheduled_social_posts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_email VARCHAR(190) NOT NULL,
        platform VARCHAR(32) NOT NULL DEFAULT 'instagram',
        plan_key VARCHAR(64) NOT NULL DEFAULT '',
        post_key VARCHAR(64) NOT NULL,
        business_name VARCHAR(180) NOT NULL DEFAULT '',
        image_url VARCHAR(500) NOT NULL,
        caption TEXT NOT NULL,
        scheduled_date DATE NOT NULL,
        scheduled_time VARCHAR(16) NOT NULL DEFAULT '19:00',
        publish_at DATETIME NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'scheduled',
        ig_media_id VARCHAR(120) DEFAULT NULL,
        error_msg TEXT,
        published_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_sp_user_post (user_email, plan_key, post_key),
        KEY idx_sp_due (status, publish_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
  } catch (Throwable $e) {}
}

function pc_ig_base_url(): string {
  $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
  $host = $_SERVER['HTTP_HOST'] ?? 'planconect.com';
  $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/instagram.php')), '/');
  $root = preg_replace('#/api$#', '', $dir);
  return $scheme . '://' . $host . ($root ? $root : '');
}

function pc_ig_load_creds(?PDO $pdo, array $cfg): array {
  $appId = trim((string)($cfg['instagram_app_id'] ?? getenv('INSTAGRAM_APP_ID') ?? ''));
  $appSecret = trim((string)($cfg['instagram_app_secret'] ?? getenv('INSTAGRAM_APP_SECRET') ?? ''));
  $configId = trim((string)($cfg['instagram_config_id'] ?? getenv('INSTAGRAM_CONFIG_ID') ?? ''));
  $cronSecret = trim((string)($cfg['whatsapp_cron_secret'] ?? getenv('WHATSAPP_CRON_SECRET') ?? ''));
  $enabled = true;

  if ($pdo) {
    try {
      $raw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'instagram_config' LIMIT 1")->fetchColumn();
      if ($raw) {
        $arr = json_decode((string)$raw, true);
        if (is_array($arr)) {
          if ($appId === '' && !empty($arr['appId']))         $appId = trim((string)$arr['appId']);
          if ($appSecret === '' && !empty($arr['appSecret'])) $appSecret = trim((string)$arr['appSecret']);
          if ($configId === '' && !empty($arr['configId']))   $configId = trim((string)$arr['configId']);
          if (isset($arr['enabled']))                         $enabled = (bool)$arr['enabled'];
        }
      }
      if ($cronSecret === '') {
        $waRaw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'whatsapp_config' LIMIT 1")->fetchColumn();
        if ($waRaw) {
          $waArr = json_decode((string)$waRaw, true);
          if (is_array($waArr) && !empty($waArr['cronSecret'])) {
            $cronSecret = trim((string)$waArr['cronSecret']);
          }
        }
      }
    } catch (Throwable $e) {}
  }

  return [
    'appId'       => $appId,
    'appSecret'   => $appSecret,
    'configId'    => $configId,
    'cronSecret'  => $cronSecret,
    'enabled'     => $enabled,
    'configured'  => ($appId !== '' && $appSecret !== '' && $enabled),
    'redirectUri' => pc_ig_base_url() . '/api/instagram.php?action=callback'
  ];
}

function pc_ig_state_secret(array $creds, array $cfg): string {
  $seed = $creds['appSecret'] ?: ($cfg['db_pass'] ?? 'planconect_ig_state_fallback');
  return hash('sha256', 'pc_ig_oauth_' . $seed);
}

function pc_ig_user_has_premium(?PDO $pdo, string $email, array $cfg): bool {
  $clean = strtolower(trim($email));
  if ($clean === '' || !filter_var($clean, FILTER_VALIDATE_EMAIL)) return false;
  if (pc_is_admin_email($clean, $cfg)) return true;
  if (!$pdo) return false;
  try {
    if (function_exists('pc_expire_overdue_subscriptions')) {
      pc_expire_overdue_subscriptions($pdo, $clean);
    }
    $st = $pdo->prepare('SELECT role, subscription_plan FROM users WHERE LOWER(email) = :em LIMIT 1');
    $st->execute([':em' => $clean]);
    $u = $st->fetch();
    if (!$u) return false;
    if (strtolower(trim((string)($u['role'] ?? ''))) === 'admin') return true;
    return strcasecmp(trim((string)($u['subscription_plan'] ?? '')), 'Premium') === 0;
  } catch (Throwable $e) {
    return false;
  }
}

function pc_ig_http_request(string $url, string $method = 'GET', array $postFields = [], bool $asJson = false): array {
  if (!function_exists('curl_init')) {
    return ['ok' => false, 'httpCode' => 0, 'body' => null, 'error' => 'cURL no disponible'];
  }
  $ch = curl_init($url);
  $opts = [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT        => 25
  ];
  if ($method === 'POST') {
    $opts[CURLOPT_POST] = true;
    if ($asJson) {
      $opts[CURLOPT_HTTPHEADER] = ['Content-Type: application/json'];
      $opts[CURLOPT_POSTFIELDS] = json_encode($postFields, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    } else {
      $opts[CURLOPT_POSTFIELDS] = http_build_query($postFields);
    }
  }
  curl_setopt_array($ch, $opts);
  $raw = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $curlErr = curl_error($ch);
  curl_close($ch);
  $dec = $raw ? json_decode((string)$raw, true) : null;
  return [
    'ok'       => ($code >= 200 && $code < 300),
    'httpCode' => $code,
    'body'     => is_array($dec) ? $dec : $raw,
    'error'    => $curlErr ?: null
  ];
}

function pc_ig_publish_single(string $igUserId, string $accessToken, string $imageUrl, string $caption, bool $useFacebookHost = false): array {
  $graphHost = $useFacebookHost ? 'https://graph.facebook.com/v21.0/' : 'https://graph.instagram.com/v21.0/';
  // Paso 1: Crear contenedor multimedia en Instagram Graph API
  $createRes = pc_ig_http_request(
    $graphHost . rawurlencode($igUserId) . '/media',
    'POST',
    [
      'image_url'    => $imageUrl,
      'caption'      => mb_substr($caption, 0, 2200),
      'access_token' => $accessToken
    ]
  );
  $createBody = is_array($createRes['body']) ? $createRes['body'] : [];
  $creationId = (string)($createBody['id'] ?? '');

  if (!$createRes['ok'] || $creationId === '') {
    $msg = is_array($createBody) && !empty($createBody['error']['message'])
      ? (string)($createBody['error']['error_user_msg'] ?? $createBody['error']['message'])
      : ($createRes['error'] ?: ('Error creando media HTTP ' . $createRes['httpCode']));
    return ['ok' => false, 'error' => $msg];
  }

  // Esperar activamente hasta que Instagram descargue y procese la imagen (máx ~10 s)
  for ($attempt = 0; $attempt < 6; $attempt++) {
    usleep(1600000);
    $stRes = pc_ig_http_request(
      $graphHost . rawurlencode($creationId) . '?' . http_build_query([
        'fields'       => 'status_code,status',
        'access_token' => $accessToken
      ]),
      'GET'
    );
    $stBody = is_array($stRes['body']) ? $stRes['body'] : [];
    $stCode = strtoupper((string)($stBody['status_code'] ?? ''));
    if ($stCode === 'FINISHED') break;
    if ($stCode === 'ERROR' || $stCode === 'EXPIRED') {
      $stMsg = (string)($stBody['status'] ?? 'Instagram no pudo descargar la imagen pública');
      return ['ok' => false, 'error' => $stMsg];
    }
  }

  // Paso 2: Publicar contenedor
  $pubRes = pc_ig_http_request(
    $graphHost . rawurlencode($igUserId) . '/media_publish',
    'POST',
    [
      'creation_id'  => $creationId,
      'access_token' => $accessToken
    ]
  );
  $pubBody = is_array($pubRes['body']) ? $pubRes['body'] : [];
  $mediaId = (string)($pubBody['id'] ?? '');

  if ($pubRes['ok'] && $mediaId !== '') {
    return ['ok' => true, 'mediaId' => $mediaId, 'error' => null];
  }

  $pubErr = is_array($pubBody) && !empty($pubBody['error']['message'])
    ? (string)($pubBody['error']['error_user_msg'] ?? $pubBody['error']['message'])
    : ($pubRes['error'] ?: ('Error publicando HTTP ' . $pubRes['httpCode']));
  return ['ok' => false, 'error' => $pubErr];
}

function pc_ig_month_num(string $monthLabel, int $fallback = 0): int {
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

function pc_ig_run_due_batch(PDO $pdo, array $creds = []): array {
  $useFb = !empty($creds['configId']);
  $dueStmt = $pdo->query("
    SELECT sp.*, sa.ig_user_id, sa.access_token
    FROM scheduled_social_posts sp
    INNER JOIN social_accounts sa
      ON sa.user_email = sp.user_email AND sa.platform = sp.platform AND sa.status = 'connected'
    WHERE sp.status = 'scheduled' AND sp.publish_at <= NOW()
    ORDER BY sp.publish_at ASC
    LIMIT 10
  ");
  $rows = $dueStmt->fetchAll();
  $published = 0;
  $failed = 0;

  $updOk = $pdo->prepare("
    UPDATE scheduled_social_posts
    SET status = 'published', ig_media_id = :mid, error_msg = NULL, published_at = NOW()
    WHERE id = :id
  ");
  $updFail = $pdo->prepare("
    UPDATE scheduled_social_posts
    SET status = 'failed', error_msg = :err
    WHERE id = :id
  ");

  foreach ($rows as $row) {
    $res = pc_ig_publish_single(
      (string)$row['ig_user_id'],
      (string)$row['access_token'],
      (string)$row['image_url'],
      (string)$row['caption'],
      $useFb
    );
    if ($res['ok']) {
      $updOk->execute([':mid' => $res['mediaId'], ':id' => (int)$row['id']]);
      $published++;
    } else {
      $updFail->execute([':err' => mb_substr((string)$res['error'], 0, 500), ':id' => (int)$row['id']]);
      $failed++;
    }
  }

  $rem = (int)$pdo->query("SELECT COUNT(*) FROM scheduled_social_posts WHERE status = 'scheduled'")->fetchColumn();
  return [
    'processed' => count($rows),
    'published' => $published,
    'failed'    => $failed,
    'remaining' => $rem
  ];
}

$method = $_SERVER['REQUEST_METHOD'];
$action = (string)($_GET['action'] ?? '');

if ($method === 'GET' && $action === 'status') {
  $creds = pc_ig_load_creds($pdo, $cfg);
  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  $appId = $creds['appId'];
  $preview = $appId !== '' ? (strlen($appId) > 8 ? substr($appId, 0, 4) . '••••' . substr($appId, -4) : $appId) : '';

  $account = null;
  $posts = [];
  if ($pdo && $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    try {
      $aSt = $pdo->prepare("SELECT ig_user_id, ig_username, token_expires_at, status FROM social_accounts WHERE user_email = :em AND platform = 'instagram' LIMIT 1");
      $aSt->execute([':em' => $email]);
      $aRow = $aSt->fetch();
      if ($aRow && $aRow['status'] === 'connected') {
        $account = [
          'igUserId'   => $aRow['ig_user_id'],
          'igUsername' => $aRow['ig_username'],
          'expiresAt'  => $aRow['token_expires_at']
        ];
      }
      $pSt = $pdo->prepare("
        SELECT id, plan_key, post_key, image_url, caption, scheduled_date, scheduled_time, publish_at, status, ig_media_id, error_msg, published_at
        FROM scheduled_social_posts
        WHERE user_email = :em AND status <> 'cancelled'
        ORDER BY publish_at ASC
        LIMIT 25
      ");
      $pSt->execute([':em' => $email]);
      $posts = $pSt->fetchAll();
    } catch (Throwable $e) {}
  }

  $totalScheduled = 0;
  if ($pdo) {
    try {
      $totalScheduled = (int)$pdo->query("SELECT COUNT(*) FROM scheduled_social_posts WHERE status = 'scheduled'")->fetchColumn();
    } catch (Throwable $e) {}
  }

  pc_json([
    'ok'               => true,
    'configured'       => $creds['configured'],
    'enabled'          => $creds['enabled'],
    'mode'             => $creds['configured'] ? 'live' : 'sandbox',
    'appIdPreview'     => $preview,
    'redirectUri'      => $creds['redirectUri'],
    'connectedAccount' => $account,
    'scheduledPosts'   => $posts,
    'totalScheduled'   => $totalScheduled
  ]);
}

if ($method === 'GET' && $action === 'oauth_start') {
  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  $baseUrl = pc_ig_base_url();
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode('Inicia sesión primero antes de conectar Instagram') . '#generador');
    exit;
  }
  if (!pc_ig_user_has_premium($pdo, $email, $cfg)) {
    header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode('La vinculación y auto-publicación en Instagram es exclusiva del Plan Premium') . '#generador');
    exit;
  }
  $creds = pc_ig_load_creds($pdo, $cfg);
  if (!$creds['configured']) {
    header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode('Faltan Instagram App ID y App Secret en Administración') . '#generador');
    exit;
  }

  $payload = base64_encode(json_encode(['email' => $email, 'ts' => time()]));
  $sig = hash_hmac('sha256', $payload, pc_ig_state_secret($creds, $cfg));
  $stateTok = $payload . '.' . $sig;

  if ($creds['configId'] !== '') {
    $authUrl = 'https://www.facebook.com/dialog/oauth?' . http_build_query([
      'client_id'     => $creds['appId'],
      'config_id'     => $creds['configId'],
      'redirect_uri'  => $creds['redirectUri'],
      'response_type' => 'code',
      'state'         => $stateTok
    ]);
  } else {
    $authUrl = 'https://www.instagram.com/oauth/authorize?' . http_build_query([
      'client_id'     => $creds['appId'],
      'redirect_uri'  => $creds['redirectUri'],
      'response_type' => 'code',
      'scope'         => 'instagram_business_basic,instagram_business_content_publish',
      'state'         => $stateTok
    ]);
  }
  header('Location: ' . $authUrl);
  exit;
}

if ($method === 'GET' && $action === 'callback') {
  $baseUrl = pc_ig_base_url();
  $code = trim((string)($_GET['code'] ?? ''));
  $stateTok = trim((string)($_GET['state'] ?? ''));
  $errDesc = trim((string)($_GET['error_description'] ?? $_GET['error'] ?? ''));

  if ($errDesc !== '' || $code === '' || strpos($stateTok, '.') === false) {
    $msg = $errDesc !== '' ? $errDesc : 'Autorización cancelada en Instagram';
    header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode($msg) . '#generador');
    exit;
  }

  $creds = pc_ig_load_creds($pdo, $cfg);
  [$payloadB64, $sig] = explode('.', $stateTok, 2);
  $expected = hash_hmac('sha256', $payloadB64, pc_ig_state_secret($creds, $cfg));
  $decoded = json_decode((string)base64_decode($payloadB64), true);

  if (!hash_equals($expected, $sig) || !is_array($decoded) || empty($decoded['email'])) {
    header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode('Sesión OAuth expirada o inválida') . '#generador');
    exit;
  }

  $email = strtolower(trim((string)$decoded['email']));

  if ($creds['configId'] !== '') {
    // Flujo Meta Unified Login (Facebook Login for Business -> SUAT + assigned_instagram_accounts)
    $tokUrl = 'https://graph.facebook.com/v21.0/oauth/access_token?' . http_build_query([
      'client_id'     => $creds['appId'],
      'client_secret' => $creds['appSecret'],
      'redirect_uri'  => $creds['redirectUri'],
      'code'          => $code
    ]);
    $tokRes = pc_ig_http_request($tokUrl, 'GET');
    $tokBody = is_array($tokRes['body']) ? $tokRes['body'] : [];
    $finalToken = (string)($tokBody['access_token'] ?? '');
    if (!$tokRes['ok'] || $finalToken === '') {
      $eMsg = is_array($tokBody) && !empty($tokBody['error']['message'])
        ? (string)$tokBody['error']['message']
        : 'No se pudo obtener el token Unified Login de Meta';
      header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode($eMsg) . '#generador');
      exit;
    }
    $expiresAt = date('Y-m-d H:i:s', strtotime('+10 years'));

    $igRes = pc_ig_http_request('https://graph.facebook.com/v21.0/me/assigned_instagram_accounts?' . http_build_query([
      'fields'       => 'id,username',
      'access_token' => $finalToken
    ]), 'GET');
    $igBody = is_array($igRes['body']) ? $igRes['body'] : [];
    $igFirst = is_array($igBody['data'] ?? null) && count($igBody['data']) ? $igBody['data'][0] : null;
    $igUserId = (string)($igFirst['id'] ?? '');
    $igUsername = (string)($igFirst['username'] ?? '');

    if ($igUserId === '') {
      header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode('No se encontró ninguna cuenta de Instagram Profesional asignada en el inicio de sesión') . '#generador');
      exit;
    }
  } else {
    // Flujo Instagram API with Instagram Login
    $tokRes = pc_ig_http_request('https://api.instagram.com/oauth/access_token', 'POST', [
      'client_id'     => $creds['appId'],
      'client_secret' => $creds['appSecret'],
      'grant_type'    => 'authorization_code',
      'redirect_uri'  => $creds['redirectUri'],
      'code'          => $code
    ]);
    $tokBody = is_array($tokRes['body']) ? $tokRes['body'] : [];
    $shortTok = (string)($tokBody['access_token'] ?? '');
    $igUserId = (string)($tokBody['user_id'] ?? '');

    if (!$tokRes['ok'] || $shortTok === '') {
      $eMsg = is_array($tokBody) ? (string)($tokBody['error_message'] ?? json_encode($tokBody)) : 'No se pudo obtener el token de Instagram';
      header('Location: ' . $baseUrl . '/?ig=error&reason=' . urlencode($eMsg) . '#generador');
      exit;
    }

    $longUrl = 'https://graph.instagram.com/access_token?' . http_build_query([
      'grant_type'    => 'ig_exchange_token',
      'client_secret' => $creds['appSecret'],
      'access_token'  => $shortTok
    ]);
    $longRes = pc_ig_http_request($longUrl, 'GET');
    $longBody = is_array($longRes['body']) ? $longRes['body'] : [];
    $finalToken = (string)($longBody['access_token'] ?? $shortTok);
    $expiresIn = (int)($longBody['expires_in'] ?? 5184000);
    $expiresAt = date('Y-m-d H:i:s', time() + max(3600, $expiresIn));

    $meRes = pc_ig_http_request('https://graph.instagram.com/v21.0/me?' . http_build_query([
      'fields'       => 'id,username,account_type',
      'access_token' => $finalToken
    ]), 'GET');
    $meBody = is_array($meRes['body']) ? $meRes['body'] : [];
    $igUsername = (string)($meBody['username'] ?? ('ig_' . $igUserId));
    if ($igUserId === '' && !empty($meBody['id'])) $igUserId = (string)$meBody['id'];
  }

  if ($pdo) {
    $up = $pdo->prepare("
      INSERT INTO social_accounts (user_email, platform, ig_user_id, ig_username, access_token, token_expires_at, status)
      VALUES (:em, 'instagram', :igid, :iguser, :tok, :exp, 'connected')
      ON DUPLICATE KEY UPDATE
        ig_user_id = VALUES(ig_user_id),
        ig_username = VALUES(ig_username),
        access_token = VALUES(access_token),
        token_expires_at = VALUES(token_expires_at),
        status = 'connected'
    ");
    $up->execute([
      ':em'     => $email,
      ':igid'   => $igUserId,
      ':iguser' => $igUsername,
      ':tok'    => $finalToken,
      ':exp'    => $expiresAt
    ]);
  }

  header('Location: ' . $baseUrl . '/?' . http_build_query(['ig' => 'connected', 'username' => $igUsername]) . '#generador');
  exit;
}

if ($action === 'run_cron') {
  if (!$pdo) pc_json(['ok' => false, 'error' => 'Base de datos no disponible'], 500);
  $creds = pc_ig_load_creds($pdo, $cfg);
  $bodyData = $method === 'POST' ? pc_read_body() : [];
  $reqKey = trim((string)($_GET['key'] ?? ($bodyData['key'] ?? '')));
  $adminEmail = strtolower(trim((string)($_GET['email'] ?? ($bodyData['email'] ?? ''))));

  $authorized = pc_is_admin_email($adminEmail, $cfg)
    || ($creds['cronSecret'] !== '' && hash_equals($creds['cronSecret'], $reqKey));

  if (!$authorized) {
    pc_json(['ok' => false, 'error' => 'No autorizado'], 403);
  }
  $res = pc_ig_run_due_batch($pdo, $creds);
  pc_json(array_merge(['ok' => true, 'configured' => $creds['configured']], $res));
}

if ($method === 'POST') {
  $data = pc_read_body();
  $postAction = (string)($data['action'] ?? '');
  $email = strtolower(trim((string)($data['email'] ?? '')));
  $creds = pc_ig_load_creds($pdo, $cfg);

  if ($postAction === 'disconnect') {
    if ($pdo && filter_var($email, FILTER_VALIDATE_EMAIL)) {
      $pdo->prepare("UPDATE social_accounts SET status = 'disconnected' WHERE user_email = :em AND platform = 'instagram'")
          ->execute([':em' => $email]);
    }
    pc_json(['ok' => true]);
  }

  if ($postAction === 'cancel_scheduled') {
    $id = (int)($data['id'] ?? 0);
    if ($pdo && $id) {
      $pdo->prepare("UPDATE scheduled_social_posts SET status = 'cancelled' WHERE id = :id AND user_email = :em")
          ->execute([':id' => $id, ':em' => $email]);
    }
    pc_json(['ok' => true]);
  }

  if ($postAction === 'schedule_post') {
    if (!$pdo) pc_json(['ok' => false, 'error' => 'Base de datos no disponible'], 500);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
      pc_json(['ok' => false, 'error' => 'Inicia sesión para programar publicaciones'], 400);
    }
    if (!pc_ig_user_has_premium($pdo, $email, $cfg)) {
      pc_json(['ok' => false, 'error' => 'La vinculación y auto-publicación en Instagram es exclusiva del Plan Premium.'], 403);
    }

    $imageUrl = trim((string)($data['imageUrl'] ?? ''));
    if ($imageUrl === '' || !preg_match('#^https?://#i', $imageUrl)) {
      pc_json(['ok' => false, 'error' => 'Sube primero una imagen real desde tu dispositivo para obtener su enlace HTTPS público'], 400);
    }

    $caption = trim((string)($data['caption'] ?? ''));
    $planKey = trim((string)($data['planKey'] ?? 'plan-actual'));
    $postKey = trim((string)($data['postKey'] ?? ('post-' . time())));
    $bizName = trim((string)($data['businessName'] ?? ''));
    $year = (int)($data['year'] ?? date('Y'));
    $monthNum = pc_ig_month_num((string)($data['monthLabel'] ?? ''), (int)($data['monthNum'] ?? 0));
    $day = max(1, min(31, (int)($data['day'] ?? 1)));
    $schedDate = sprintf('%04d-%02d-%02d', $year, $monthNum, $day);
    $schedTime = preg_match('/^\d{1,2}:\d{2}$/', trim((string)($data['scheduledTime'] ?? '19:00')))
      ? trim((string)$data['scheduledTime'])
      : '19:00';
    if (strlen($schedTime) === 4) $schedTime = '0' . $schedTime;
    $publishAt = "{$schedDate} {$schedTime}:00";
    $publishNow = !empty($data['publishNow']);

    try {
      $aSt = $pdo->prepare("SELECT ig_user_id, ig_username, access_token FROM social_accounts WHERE user_email = :em AND platform = 'instagram' AND status = 'connected' LIMIT 1");
      $aSt->execute([':em' => $email]);
      $acc = $aSt->fetch();

      if ($publishNow) {
        if (!$acc) {
          pc_json(['ok' => false, 'needsOAuth' => true, 'error' => 'Conecta primero tu cuenta de Instagram Profesional para publicar al instante'], 400);
        }
        $pubRes = pc_ig_publish_single((string)$acc['ig_user_id'], (string)$acc['access_token'], $imageUrl, $caption, $creds['configId'] !== '');
        $statusSave = $pubRes['ok'] ? 'published' : 'failed';
        $up = $pdo->prepare("
          INSERT INTO scheduled_social_posts
            (user_email, platform, plan_key, post_key, business_name, image_url, caption, scheduled_date, scheduled_time, publish_at, status, ig_media_id, error_msg, published_at)
          VALUES
            (:em, 'instagram', :plan, :pkey, :biz, :img, :cap, :sdate, :stime, NOW(), :st, :mid, :err, :pubat)
          ON DUPLICATE KEY UPDATE
            image_url = VALUES(image_url),
            caption = VALUES(caption),
            status = VALUES(status),
            ig_media_id = VALUES(ig_media_id),
            error_msg = VALUES(error_msg),
            published_at = VALUES(published_at)
        ");
        $up->execute([
          ':em'    => $email,
          ':plan'  => mb_substr($planKey, 0, 64),
          ':pkey'  => mb_substr($postKey, 0, 64),
          ':biz'   => mb_substr($bizName, 0, 180),
          ':img'   => mb_substr($imageUrl, 0, 500),
          ':cap'   => $caption,
          ':sdate' => $schedDate,
          ':stime' => $schedTime,
          ':st'    => $statusSave,
          ':mid'   => $pubRes['mediaId'] ?? null,
          ':err'   => $pubRes['error'] ?? null,
          ':pubat' => $pubRes['ok'] ? date('Y-m-d H:i:s') : null
        ]);

        if ($pubRes['ok']) {
          pc_json(['ok' => true, 'publishedNow' => true, 'mediaId' => $pubRes['mediaId'], 'igUsername' => $acc['ig_username']]);
        }
        pc_json(['ok' => false, 'error' => $pubRes['error'] ?: 'Instagram rechazó la publicación'], 422);
      }

      // Programar en cola MySQL para Cron
      $up = $pdo->prepare("
        INSERT INTO scheduled_social_posts
          (user_email, platform, plan_key, post_key, business_name, image_url, caption, scheduled_date, scheduled_time, publish_at, status, error_msg)
        VALUES
          (:em, 'instagram', :plan, :pkey, :biz, :img, :cap, :sdate, :stime, :pat, 'scheduled', NULL)
        ON DUPLICATE KEY UPDATE
          image_url = VALUES(image_url),
          caption = VALUES(caption),
          scheduled_date = VALUES(scheduled_date),
          scheduled_time = VALUES(scheduled_time),
          publish_at = VALUES(publish_at),
          status = 'scheduled',
          error_msg = NULL
      ");
      $up->execute([
        ':em'    => $email,
        ':plan'  => mb_substr($planKey, 0, 64),
        ':pkey'  => mb_substr($postKey, 0, 64),
        ':biz'   => mb_substr($bizName, 0, 180),
        ':img'   => mb_substr($imageUrl, 0, 500),
        ':cap'   => $caption,
        ':sdate' => $schedDate,
        ':stime' => $schedTime,
        ':pat'   => $publishAt
      ]);

      pc_json([
        'ok'          => true,
        'scheduled'   => true,
        'publishAt'   => $publishAt,
        'hasAccount'  => (bool)$acc,
        'igUsername'  => $acc ? $acc['ig_username'] : null
      ]);
    } catch (Throwable $e) {
      pc_json(['ok' => false, 'error' => 'Error interno en Instagram API: ' . $e->getMessage()], 400);
    }
  }
}

pc_json(['ok' => false, 'error' => 'Solicitud inválida'], 400);

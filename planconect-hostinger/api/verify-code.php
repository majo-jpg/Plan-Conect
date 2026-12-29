<?php
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $token = preg_replace('/[^a-f0-9]/i', '', (string)($_GET['token'] ?? ''));
  $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
  $reqHost = $_SERVER['HTTP_HOST'] ?? 'planconect.com';
  $scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/verify-code.php')), '/');
  $rootDir = preg_replace('#/api$#', '', $scriptDir);
  $baseUrl = $scheme . '://' . $reqHost . ($rootDir ?: '');

  $pdo = pc_get_pdo();
  if (!$pdo || $token === '') {
    header('Location: ' . $baseUrl . '/?verify_error=invalid#verificar-correo');
    exit;
  }

  try {
    $key = 'email_verify_tok_' . $token;
    $st = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
    $st->execute([':k' => $key]);
    $raw = $st->fetchColumn();
    $meta = $raw ? json_decode((string)$raw, true) : null;

    if (!is_array($meta) || empty($meta['email']) || (int)($meta['expiresAt'] ?? 0) < time()) {
      header('Location: ' . $baseUrl . '/?verify_error=expired#verificar-correo');
      exit;
    }

    $cleanEmail = strtolower(trim((string)$meta['email']));
    $updUser = $pdo->prepare('UPDATE users SET email_verified = 1 WHERE email = :email');
    $updUser->execute([':email' => $cleanEmail]);

    if (!empty($meta['pollNonce'])) {
      $pollKey = 'email_poll_' . preg_replace('/[^a-f0-9]/i', '', (string)$meta['pollNonce']);
      $pSt = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
      $pSt->execute([':k' => $pollKey]);
      $pRaw = $pSt->fetchColumn();
      if ($pRaw) {
        $pMeta = json_decode((string)$pRaw, true);
        if (is_array($pMeta)) {
          $pMeta['verified'] = true;
          $pMeta['verifiedAt'] = time();
          $pdo->prepare('UPDATE app_settings SET setting_value_json = :v WHERE setting_key = :k')
              ->execute([':v' => json_encode($pMeta, JSON_UNESCAPED_UNICODE), ':k' => $pollKey]);
        }
      }
    }

    // Emitir token de inicio de sesión automático de un solo uso (válido 5 min)
    $loginToken = bin2hex(random_bytes(20));
    $pdo->prepare('
      INSERT INTO app_settings (setting_key, setting_value_json)
      VALUES (:k, :v)
      ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)
    ')->execute([
      ':k' => 'email_login_tok_' . $loginToken,
      ':v' => json_encode([
        'email'     => $cleanEmail,
        'expiresAt' => time() + 300
      ], JSON_UNESCAPED_UNICODE)
    ]);

    $pdo->prepare('DELETE FROM app_settings WHERE setting_key = :k')->execute([':k' => $key]);

    header('Location: ' . $baseUrl . '/?verified_login=' . urlencode($loginToken) . '#panel');
    exit;
  } catch (Throwable $e) {
    header('Location: ' . $baseUrl . '/?verify_error=server#verificar-correo');
    exit;
  }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  pc_json(['verified' => false, 'error' => 'Method not allowed'], 405);
}

$data = pc_read_body();
$email = isset($data['email']) ? filter_var(trim($data['email']), FILTER_VALIDATE_EMAIL) : false;
$code  = isset($data['code']) ? preg_replace('/[^0-9]/', '', (string)$data['code']) : '';

if (!$email || strlen($code) < 4) {
  pc_json(['verified' => false, 'error' => 'Correo o código inválido'], 400);
}

$err = null;
$pdo = pc_get_pdo($err);
if (!$pdo) {
  pc_json(['verified' => false, 'dbConnected' => false, 'error' => $err ?: 'Base de datos no configurada']);
}

try {
  $stmt = $pdo->prepare('
    SELECT id, code, expires_at, verified_at
    FROM email_verifications
    WHERE email = :email
    ORDER BY id DESC
    LIMIT 1
  ');
  $stmt->execute([':email' => strtolower($email)]);
  $row = $stmt->fetch();

  if (!$row) {
    pc_json(['verified' => false, 'dbConnected' => true, 'error' => 'No existe un código registrado para este correo']);
  }

  if ($row['code'] !== $code) {
    pc_json(['verified' => false, 'dbConnected' => true, 'error' => 'Código incorrecto']);
  }

  if (strtotime($row['expires_at']) < time()) {
    pc_json(['verified' => false, 'dbConnected' => true, 'error' => 'El código expiró, solicita uno nuevo']);
  }

  $upd = $pdo->prepare('UPDATE email_verifications SET verified_at = NOW() WHERE id = :id');
  $upd->execute([':id' => $row['id']]);

  $updUser = $pdo->prepare('UPDATE users SET email_verified = 1 WHERE email = :email');
  $updUser->execute([':email' => strtolower($email)]);

  pc_json(['verified' => true, 'dbConnected' => true]);
} catch (Throwable $e) {
  pc_json(['verified' => false, 'dbConnected' => true, 'error' => $e->getMessage()], 500);
}

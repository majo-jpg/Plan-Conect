<?php
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  pc_json(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$cfg = pc_load_config();
$err = null;
$pdo = pc_get_pdo($err);

if (!$pdo) {
  pc_json(['ok' => false, 'dbConnected' => false, 'error' => $err ?: 'Base de datos no configurada'], 200);
}

$data   = pc_read_body();
$action = (string)($data['action'] ?? '');

function pc_verify_google_id_token(string $idToken, ?string $expectedClientId = null): ?array {
  $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken);
  $raw = null;

  if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_TIMEOUT        => 8,
      CURLOPT_SSL_VERIFYPEER => true
    ]);
    $raw = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code !== 200) $raw = null;
  }

  if ($raw === null) {
    $ctx = stream_context_create(['http' => ['timeout' => 8, 'ignore_errors' => true]]);
    $raw = @file_get_contents($url, false, $ctx);
  }

  if (!$raw) return null;
  $info = json_decode($raw, true);
  if (!is_array($info) || empty($info['email'])) return null;

  $verified = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
  if (!$verified) return null;

  if ($expectedClientId && !empty($info['aud']) && $info['aud'] !== $expectedClientId) {
    return null;
  }

  return $info;
}

if ($action === 'register') {
  $email = filter_var(trim((string)($data['email'] ?? '')), FILTER_VALIDATE_EMAIL);
  $name  = mb_substr(trim((string)($data['name'] ?? '')), 0, 150) ?: 'Emprendedora';
  $pass  = (string)($data['password'] ?? '');

  if (!$email || strlen($pass) < 6) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Correo válido y contraseña mínima de 6 caracteres requeridos'], 400);
  }

  $cleanEmail = strtolower($email);
  $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
  $check->execute([':email' => $cleanEmail]);
  if ($check->fetch()) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.'], 409);
  }

  $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : 'user';
  $hash = password_hash($pass, PASSWORD_BCRYPT);

  $stmt = $pdo->prepare('
    INSERT INTO users (name, email, password_hash, role, auth_provider, email_verified, subscription_plan, status)
    VALUES (:name, :email, :hash, :role, :provider, 0, :plan, :status)
  ');
  $stmt->execute([
    ':name'     => $name,
    ':email'    => $cleanEmail,
    ':hash'     => $hash,
    ':role'     => $role,
    ':provider' => 'google',
    ':plan'     => $role === 'admin' ? 'Premium' : 'Gratis',
    ':status'   => 'Activo'
  ]);

  pc_json([
    'ok'          => true,
    'dbConnected' => true,
    'user'        => [
      'name'         => $name,
      'email'        => $cleanEmail,
      'role'         => $role,
      'emailVerified'=> false
    ]
  ]);
}

if ($action === 'login') {
  $email = filter_var(trim((string)($data['email'] ?? '')), FILTER_VALIDATE_EMAIL);
  $pass  = (string)($data['password'] ?? '');

  if (!$email || $pass === '') {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Ingresa tu correo y contraseña'], 400);
  }

  $cleanEmail = strtolower($email);
  pc_expire_overdue_subscriptions($pdo, $cleanEmail);
  $stmt = $pdo->prepare('SELECT id, name, email, password_hash, role, status, email_verified, subscription_plan FROM users WHERE email = :email LIMIT 1');
  $stmt->execute([':email' => $cleanEmail]);
  $user = $stmt->fetch();

  if (!$user) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'No existe una cuenta con ese correo. Crea tu cuenta primero.'], 401);
  }

  $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : $user['role'];
  if ($role !== 'admin' && in_array($user['status'] ?? 'Activo', ['Suspendido', 'Inactivo'], true)) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Tu cuenta ha sido ' . strtolower($user['status']) . '. Comunícate con soporte de PlanConect.'], 403);
  }

  if (empty($user['password_hash'])) {
    pc_json([
      'ok'          => false,
      'dbConnected' => true,
      'needsSetup'  => true,
      'error'       => 'Esta cuenta aún no tiene contraseña local. Inicia con Google o usa "¿Olvidaste tu contraseña?" para crear una.'
    ], 401);
  }

  if (!password_verify($pass, $user['password_hash'])) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Contraseña incorrecta'], 401);
  }

  if ($role !== 'admin' && empty($user['email_verified'])) {
    pc_json([
      'ok'                => false,
      'dbConnected'       => true,
      'needsVerification' => true,
      'email'             => $user['email'],
      'name'              => $user['name'],
      'error'             => 'Debes verificar tu correo electrónico para autorizar el ingreso a PlanConect.'
    ], 403);
  }

  pc_json([
    'ok'          => true,
    'dbConnected' => true,
    'user'        => [
      'name'          => $user['name'],
      'email'         => $user['email'],
      'role'          => $role,
      'emailVerified' => (bool)$user['email_verified'],
      'subscription'  => $user['subscription_plan']
    ]
  ]);
}

if ($action === 'google') {
  $credential = trim((string)($data['credential'] ?? ''));
  if (!$credential) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Falta el token de autenticación de Google'], 400);
  }

  $clientId = '735688124807-gs8eh2hhp3ajg41j12fp0jknnh9jgif3.apps.googleusercontent.com';
  try {
    $sStmt = $pdo->prepare("SELECT setting_value_json FROM app_settings WHERE setting_key = 'integrations' LIMIT 1");
    $sStmt->execute();
    $sRaw = $sStmt->fetchColumn();
    if ($sRaw) {
      $sArr = json_decode($sRaw, true);
      if (!empty($sArr['googleClientId'])) {
        $clientId = trim((string)$sArr['googleClientId']);
      }
    }
  } catch (Throwable $e) {}

  $info = pc_verify_google_id_token($credential, $clientId);
  if (!$info) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Token de Google inválido o expirado'], 401);
  }

  $cleanEmail = strtolower(trim((string)$info['email']));
  pc_expire_overdue_subscriptions($pdo, $cleanEmail);
  $name = mb_substr(trim((string)($info['name'] ?? $info['given_name'] ?? explode('@', $cleanEmail)[0])), 0, 150);
  $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : 'user';

  $chk = $pdo->prepare('SELECT id, email_verified, status, subscription_plan FROM users WHERE email = :email LIMIT 1');
  $chk->execute([':email' => $cleanEmail]);
  $existing = $chk->fetch();

  if ($existing && $role !== 'admin' && in_array($existing['status'] ?? 'Activo', ['Suspendido', 'Inactivo'], true)) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Tu cuenta ha sido ' . strtolower($existing['status']) . '. Comunícate con soporte de PlanConect.'], 403);
  }

  $alreadyVerified = $role === 'admin' || ($existing && !empty($existing['email_verified']));
  $verifiedFlag = $alreadyVerified ? 1 : 0;

  $stmt = $pdo->prepare('
    INSERT INTO users (name, email, role, auth_provider, email_verified, subscription_plan, status)
    VALUES (:name, :email, :role, :provider, :verified, :plan, :status)
    ON DUPLICATE KEY UPDATE
      name = IF(name = "", VALUES(name), name),
      role = VALUES(role)
  ');
  $stmt->execute([
    ':name'     => $name,
    ':email'    => $cleanEmail,
    ':role'     => $role,
    ':provider' => 'google',
    ':verified' => $verifiedFlag,
    ':plan'     => $role === 'admin' ? 'Premium' : 'Gratis',
    ':status'   => 'Activo'
  ]);

  $existingPlan = trim((string)($existing['subscription_plan'] ?? ''));
  if ($existingPlan === '' || $existingPlan === 'Sin plan') $existingPlan = 'Gratis';

  pc_json([
    'ok'          => true,
    'dbConnected' => true,
    'user'        => [
      'name'              => $name,
      'email'             => $cleanEmail,
      'role'              => $role,
      'alreadyExisted'    => (bool)$existing,
      'emailVerified'     => (bool)$alreadyVerified,
      'needsVerification' => !$alreadyVerified,
      'subscription'      => $existing ? $existingPlan : ($role === 'admin' ? 'Premium' : 'Gratis')
    ]
  ]);
}

if ($action === 'set_password') {
  $email = filter_var(trim((string)($data['email'] ?? '')), FILTER_VALIDATE_EMAIL);
  $code  = preg_replace('/[^0-9]/', '', (string)($data['code'] ?? ''));
  $pass  = (string)($data['password'] ?? '');

  if (!$email || strlen($pass) < 6 || strlen($code) < 4) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Datos inválidos para restablecer contraseña'], 400);
  }

  $cleanEmail = strtolower($email);
  $vStmt = $pdo->prepare('
    SELECT id, code, expires_at
    FROM email_verifications
    WHERE email = :email
    ORDER BY id DESC
    LIMIT 1
  ');
  $vStmt->execute([':email' => $cleanEmail]);
  $vRow = $vStmt->fetch();

  if (!$vRow || $vRow['code'] !== $code || strtotime($vRow['expires_at']) < time()) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Código de verificación inválido o expirado'], 401);
  }

  $hash = password_hash($pass, PASSWORD_BCRYPT);
  $upd = $pdo->prepare('UPDATE users SET password_hash = :hash, email_verified = 1 WHERE email = :email');
  $upd->execute([':hash' => $hash, ':email' => $cleanEmail]);

  if ($upd->rowCount() === 0) {
    $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : 'user';
    $ins = $pdo->prepare('INSERT INTO users (name, email, password_hash, role, auth_provider, email_verified, subscription_plan, status) VALUES (:name, :email, :hash, :role, :provider, 1, :plan, :status)');
    $ins->execute([
      ':name'     => ucfirst(explode('@', $cleanEmail)[0]),
      ':email'    => $cleanEmail,
      ':hash'     => $hash,
      ':role'     => $role,
      ':provider' => 'google',
      ':plan'     => $role === 'admin' ? 'Premium' : 'Gratis',
      ':status'   => 'Activo'
    ]);
  }

  $pdo->prepare('UPDATE email_verifications SET verified_at = NOW() WHERE id = :id')->execute([':id' => $vRow['id']]);

  pc_json(['ok' => true, 'dbConnected' => true]);
}

if ($action === 'complete_email_login') {
  $token = preg_replace('/[^a-f0-9]/i', '', (string)($data['token'] ?? ''));
  if ($token === '') {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Token de verificación inválido'], 400);
  }
  $key = 'email_login_tok_' . $token;
  $st = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
  $st->execute([':k' => $key]);
  $raw = $st->fetchColumn();
  $meta = $raw ? json_decode((string)$raw, true) : null;

  if (!is_array($meta) || empty($meta['email']) || (int)($meta['expiresAt'] ?? 0) < time()) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'El enlace de verificación expiró o ya fue utilizado'], 401);
  }

  $pdo->prepare('DELETE FROM app_settings WHERE setting_key = :k')->execute([':k' => $key]);
  $cleanEmail = strtolower(trim((string)$meta['email']));
  pc_expire_overdue_subscriptions($pdo, $cleanEmail);

  $uStmt = $pdo->prepare('SELECT id, name, email, role, status, email_verified, subscription_plan FROM users WHERE email = :email LIMIT 1');
  $uStmt->execute([':email' => $cleanEmail]);
  $user = $uStmt->fetch();
  if (!$user) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Cuenta no encontrada'], 404);
  }

  $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : ($user['role'] ?: 'user');
  if ($role !== 'admin' && in_array($user['status'] ?? 'Activo', ['Suspendido', 'Inactivo'], true)) {
    pc_json(['ok' => false, 'dbConnected' => true, 'error' => 'Tu cuenta ha sido ' . strtolower($user['status']) . '.'], 403);
  }

  pc_json([
    'ok'          => true,
    'dbConnected' => true,
    'user'        => [
      'name'          => $user['name'],
      'email'         => $user['email'],
      'role'          => $role,
      'emailVerified' => true,
      'subscription'  => $user['subscription_plan'] ?: 'Gratis'
    ]
  ]);
}

if ($action === 'poll_verified_login') {
  $email = filter_var(trim((string)($data['email'] ?? '')), FILTER_VALIDATE_EMAIL);
  $nonce = preg_replace('/[^a-f0-9]/i', '', (string)($data['pollNonce'] ?? ''));
  if (!$email || $nonce === '') {
    pc_json(['ok' => true, 'dbConnected' => true, 'verified' => false]);
  }
  $cleanEmail = strtolower($email);
  $pollKey = 'email_poll_' . $nonce;
  $st = $pdo->prepare('SELECT setting_value_json FROM app_settings WHERE setting_key = :k LIMIT 1');
  $st->execute([':k' => $pollKey]);
  $raw = $st->fetchColumn();
  $meta = $raw ? json_decode((string)$raw, true) : null;

  if (!is_array($meta) || empty($meta['verified']) || strtolower((string)($meta['email'] ?? '')) !== $cleanEmail || (int)($meta['expiresAt'] ?? 0) < time()) {
    pc_json(['ok' => true, 'dbConnected' => true, 'verified' => false]);
  }

  $uStmt = $pdo->prepare('SELECT id, name, email, role, status, email_verified, subscription_plan FROM users WHERE email = :email LIMIT 1');
  $uStmt->execute([':email' => $cleanEmail]);
  $user = $uStmt->fetch();
  if (!$user || empty($user['email_verified'])) {
    pc_json(['ok' => true, 'dbConnected' => true, 'verified' => false]);
  }

  $pdo->prepare('DELETE FROM app_settings WHERE setting_key = :k')->execute([':k' => $pollKey]);
  pc_expire_overdue_subscriptions($pdo, $cleanEmail);
  $role = pc_is_admin_email($cleanEmail, $cfg) ? 'admin' : ($user['role'] ?: 'user');

  pc_json([
    'ok'          => true,
    'dbConnected' => true,
    'verified'    => true,
    'user'        => [
      'name'          => $user['name'],
      'email'         => $user['email'],
      'role'          => $role,
      'emailVerified' => true,
      'subscription'  => $user['subscription_plan'] ?: 'Gratis'
    ]
  ]);
}

pc_json(['ok' => false, 'error' => 'Acción no soportada'], 400);

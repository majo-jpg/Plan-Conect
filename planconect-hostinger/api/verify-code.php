<?php
require_once __DIR__ . '/db.php';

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

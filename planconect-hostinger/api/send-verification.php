<?php
/**
 * Envío de correos de verificación por SMTP autenticado o PHP mail().
 */
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  pc_json(['sent' => false, 'error' => 'Method not allowed'], 405);
}

$data   = pc_read_body();
$action = trim((string)($data['action'] ?? 'verify'));
$email  = isset($data['email']) ? filter_var(trim((string)$data['email']), FILTER_VALIDATE_EMAIL) : false;
$name   = isset($data['name']) ? htmlspecialchars(strip_tags(trim((string)$data['name'])), ENT_QUOTES, 'UTF-8') : 'Emprendedora';
$code   = isset($data['code']) ? preg_replace('/[^0-9]/', '', (string)$data['code']) : '';

function pc_clean_header_str(string $val): string {
  return trim(str_replace(["\r", "\n", "\0"], '', $val));
}

function pc_load_smtp_creds(?PDO $pdo, ?array $cfg): array {
  $out = [
    'host'      => trim((string)($cfg['smtp_host'] ?? getenv('PLANCONECT_SMTP_HOST') ?: '')),
    'port'      => (int)($cfg['smtp_port'] ?? (getenv('PLANCONECT_SMTP_PORT') ?: 465)),
    'secure'    => strtolower(trim((string)($cfg['smtp_secure'] ?? (getenv('PLANCONECT_SMTP_SECURE') ?: 'ssl')))),
    'user'      => trim((string)($cfg['smtp_user'] ?? getenv('PLANCONECT_SMTP_USER') ?: '')),
    'pass'      => trim((string)($cfg['smtp_pass'] ?? getenv('PLANCONECT_SMTP_PASS') ?: '')),
    'fromEmail' => trim((string)($cfg['smtp_from_email'] ?? getenv('PLANCONECT_SMTP_FROM_EMAIL') ?: '')),
    'fromName'  => trim((string)($cfg['smtp_from_name'] ?? 'PlanConect')) ?: 'PlanConect',
    'enabled'   => true
  ];
  if ($pdo) {
    try {
      $raw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'smtp_config' LIMIT 1")->fetchColumn();
      if ($raw) {
        $dbCfg = json_decode((string)$raw, true);
        if (is_array($dbCfg)) {
          if (!empty($dbCfg['host'])) $out['host'] = trim((string)$dbCfg['host']);
          if (!empty($dbCfg['port'])) $out['port'] = (int)$dbCfg['port'];
          if (!empty($dbCfg['secure'])) $out['secure'] = strtolower(trim((string)$dbCfg['secure']));
          if (!empty($dbCfg['user'])) $out['user'] = trim((string)$dbCfg['user']);
          if (!empty($dbCfg['pass'])) $out['pass'] = trim((string)$dbCfg['pass']);
          if (!empty($dbCfg['fromEmail'])) $out['fromEmail'] = trim((string)$dbCfg['fromEmail']);
          if (!empty($dbCfg['fromName'])) $out['fromName'] = trim((string)$dbCfg['fromName']);
          if (isset($dbCfg['enabled'])) $out['enabled'] = (bool)$dbCfg['enabled'];
        }
      }
    } catch (Throwable $e) {}
  }
  if ($out['port'] <= 0 || $out['port'] > 65535) $out['port'] = 465;
  if (!in_array($out['secure'], ['ssl', 'tls', 'none'], true)) {
    $out['secure'] = ($out['port'] === 587 ? 'tls' : 'ssl');
  }
  return $out;
}

function pc_smtp_read_reply($fp): array {
  $lines = [];
  $code = 0;
  while (!feof($fp)) {
    $line = @fgets($fp, 1024);
    if ($line === false) break;
    $trimmed = rtrim($line, "\r\n");
    $lines[] = $trimmed;
    if (strlen($trimmed) >= 3 && is_numeric(substr($trimmed, 0, 3))) {
      $code = (int)substr($trimmed, 0, 3);
      if (strlen($trimmed) === 3 || substr($trimmed, 3, 1) === ' ') break;
    } else {
      break;
    }
  }
  return [$code, implode(' | ', $lines)];
}

function pc_smtp_cmd($fp, string $cmd, array $expectCodes): array {
  @fwrite($fp, $cmd . "\r\n");
  [$code, $msg] = pc_smtp_read_reply($fp);
  if (!in_array($code, $expectCodes, true)) {
    return [false, $msg ?: "Respuesta SMTP inesperada ($code)"];
  }
  return [true, $msg];
}

function pc_send_smtp_mail(array $smtp, string $toEmail, string $fromEmail, string $fromName, string $replyTo, string $subject, string $textBody, string $htmlBody): array {
  $host   = $smtp['host'];
  $port   = (int)$smtp['port'];
  $secure = $smtp['secure'];
  $user   = $smtp['user'];
  $pass   = $smtp['pass'];

  $transport = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host;
  $ctx = stream_context_create([
    'ssl' => [
      'verify_peer'       => true,
      'verify_peer_name'  => true,
      'allow_self_signed' => false
    ]
  ]);

  $errno = 0;
  $errstr = '';
  $fp = @stream_socket_client("$transport:$port", $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $ctx);
  if (!$fp) {
    return [false, "No se pudo conectar a $host:$port ($errstr)"];
  }
  stream_set_timeout($fp, 12);

  [$code, $msg] = pc_smtp_read_reply($fp);
  if ($code !== 220) {
    @fclose($fp);
    return [false, "Saludo SMTP rechazado: $msg"];
  }

  $heloHost = pc_clean_header_str((string)($_SERVER['HTTP_HOST'] ?? 'planconect.com'));
  $heloHost = preg_replace('/[^a-zA-Z0-9.\-]/', '', $heloHost) ?: 'planconect.com';

  [$ok, $msg] = pc_smtp_cmd($fp, "EHLO $heloHost", [250]);
  if (!$ok) {
    [$ok, $msg] = pc_smtp_cmd($fp, "HELO $heloHost", [250]);
    if (!$ok) { @fclose($fp); return [false, "EHLO/HELO falló: $msg"]; }
  }

  if ($secure === 'tls') {
    [$ok, $msg] = pc_smtp_cmd($fp, 'STARTTLS', [220]);
    if (!$ok) { @fclose($fp); return [false, "STARTTLS falló: $msg"]; }
    $cryptoOk = @stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT);
    if (!$cryptoOk) { @fclose($fp); return [false, 'No se pudo negociar cifrado TLS en puerto ' . $port]; }
    [$ok, $msg] = pc_smtp_cmd($fp, "EHLO $heloHost", [250]);
    if (!$ok) { @fclose($fp); return [false, "EHLO post-TLS falló: $msg"]; }
  }

  [$ok, $msg] = pc_smtp_cmd($fp, 'AUTH LOGIN', [334]);
  if (!$ok) { @fclose($fp); return [false, "AUTH LOGIN rechazado: $msg"]; }
  [$ok, $msg] = pc_smtp_cmd($fp, base64_encode($user), [334]);
  if (!$ok) { @fclose($fp); return [false, "Usuario SMTP rechazado: $msg"]; }
  [$ok, $msg] = pc_smtp_cmd($fp, base64_encode($pass), [235]);
  if (!$ok) { @fclose($fp); return [false, "Contraseña SMTP incorrecta o bloqueada: $msg"]; }

  $envelopeFrom = filter_var($user, FILTER_VALIDATE_EMAIL) ? $user : $fromEmail;
  [$ok, $msg] = pc_smtp_cmd($fp, "MAIL FROM:<$envelopeFrom>", [250]);
  if (!$ok) { @fclose($fp); return [false, "MAIL FROM rechazado: $msg"]; }

  [$ok, $msg] = pc_smtp_cmd($fp, "RCPT TO:<$toEmail>", [250, 251]);
  if (!$ok) { @fclose($fp); return [false, "RCPT TO rechazado: $msg"]; }

  [$ok, $msg] = pc_smtp_cmd($fp, 'DATA', [354]);
  if (!$ok) { @fclose($fp); return [false, "DATA rechazado: $msg"]; }

  $boundary = 'pc_' . bin2hex(random_bytes(12));
  $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
  $encodedFromName = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
  $msgIdDomain = strrchr($envelopeFrom, '@') ? substr(strrchr($envelopeFrom, '@'), 1) : $heloHost;
  $msgId = '<pc.' . bin2hex(random_bytes(8)) . '@' . $msgIdDomain . '>';

  $headers = [
    'Date: ' . date('r'),
    "From: $encodedFromName <$fromEmail>",
    "Reply-To: $replyTo",
    "To: <$toEmail>",
    "Subject: $encodedSubject",
    "Message-ID: $msgId",
    'MIME-Version: 1.0',
    "Content-Type: multipart/alternative; boundary=\"$boundary\""
  ];

  $mime  = implode("\r\n", $headers) . "\r\n\r\n";
  $mime .= "--$boundary\r\n";
  $mime .= "Content-Type: text/plain; charset=UTF-8\r\n";
  $mime .= "Content-Transfer-Encoding: base64\r\n\r\n";
  $mime .= chunk_split(base64_encode($textBody), 76, "\r\n") . "\r\n";
  $mime .= "--$boundary\r\n";
  $mime .= "Content-Type: text/html; charset=UTF-8\r\n";
  $mime .= "Content-Transfer-Encoding: base64\r\n\r\n";
  $mime .= chunk_split(base64_encode($htmlBody), 76, "\r\n") . "\r\n";
  $mime .= "--$boundary--\r\n";

  // Dot-stuffing según RFC 5321
  $safeMime = preg_replace('/^\./m', '..', $mime);
  @fwrite($fp, $safeMime . "\r\n.\r\n");
  [$code, $msg] = pc_smtp_read_reply($fp);
  @fwrite($fp, "QUIT\r\n");
  @fclose($fp);

  if ($code !== 250) {
    return [false, "El servidor SMTP no aceptó el mensaje: $msg"];
  }
  return [true, ''];
}

$cfg  = pc_load_config();
$pdo  = pc_get_pdo();
$smtp = pc_load_smtp_creds($pdo, $cfg);

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$reqHost = pc_clean_header_str((string)($_SERVER['HTTP_HOST'] ?? 'planconect.com'));
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/send-verification.php')), '/');
$rootDir = preg_replace('#/api$#', '', $scriptDir);
$baseUrl = $scheme . '://' . $reqHost . ($rootDir ?: '');

$isVerifyLink = ($action === 'verify_link' || $action === 'verify');
$isTest = ($action === 'test');
$verifyToken = '';
$pollNonce = '';
$verifyUrl = '';
$dbSaved = false;

if ($isTest) {
  $adminEmail = trim((string)($data['adminEmail'] ?? ''));
  if (!pc_is_admin_email($adminEmail, $cfg)) {
    pc_json(['sent' => false, 'error' => 'Solo una cuenta administradora puede enviar correos de prueba.'], 403);
  }
  if (!$email) {
    pc_json(['sent' => false, 'error' => 'Escribe un correo de destino válido para la prueba.'], 400);
  }
  $code = '482915';
  if ($name === '' || $name === 'Emprendedora') $name = 'Administradora PlanConect';
} elseif ($isVerifyLink) {
  if (!$email) {
    pc_json(['sent' => false, 'error' => 'Correo electrónico inválido'], 400);
  }
  $verifyToken = bin2hex(random_bytes(20));
  $pollNonce = bin2hex(random_bytes(16));
  $verifyUrl = $baseUrl . '/api/verify-code.php?token=' . urlencode($verifyToken);

  if ($pdo) {
    try {
      $cleanEm = strtolower($email);
      $expTs = time() + 1800;
      $insSet = $pdo->prepare('
        INSERT INTO app_settings (setting_key, setting_value_json)
        VALUES (:k, :v)
        ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)
      ');
      $insSet->execute([
        ':k' => 'email_verify_tok_' . $verifyToken,
        ':v' => json_encode([
          'email'     => $cleanEm,
          'name'      => $name,
          'pollNonce' => $pollNonce,
          'createdAt' => time(),
          'expiresAt' => $expTs
        ], JSON_UNESCAPED_UNICODE)
      ]);
      $insSet->execute([
        ':k' => 'email_poll_' . $pollNonce,
        ':v' => json_encode([
          'email'     => $cleanEm,
          'name'      => $name,
          'verified'  => false,
          'createdAt' => time(),
          'expiresAt' => $expTs
        ], JSON_UNESCAPED_UNICODE)
      ]);
      $dbSaved = true;
    } catch (Throwable $e) {
      $dbSaved = false;
    }
  }
} else {
  if (!$email || strlen($code) < 4) {
    pc_json(['sent' => false, 'error' => 'Correo o código inválido'], 400);
  }
  if ($pdo) {
    try {
      $stmt = $pdo->prepare('
        INSERT INTO email_verifications (email, code, expires_at)
        VALUES (:email, :code, DATE_ADD(NOW(), INTERVAL 15 MINUTE))
      ');
      $stmt->execute([
        ':email' => strtolower($email),
        ':code'  => $code
      ]);
      $dbSaved = true;
    } catch (Throwable $e) {
      $dbSaved = false;
    }
  }
}

$hostDomain = pc_clean_header_str((string)($_SERVER['HTTP_HOST'] ?? 'planconect.com'));
$hostDomain = preg_replace(['/^www\./i', '/:\d+$/'], '', $hostDomain) ?: 'planconect.com';
$requestedFrom = isset($data['fromEmail']) && filter_var(trim((string)$data['fromEmail']), FILTER_VALIDATE_EMAIL)
  ? pc_clean_header_str((string)$data['fromEmail'])
  : '';
$smtpReady = !empty($smtp['enabled']) && !empty($smtp['host']) && !empty($smtp['user']) && !empty($smtp['pass']);

$fromEmail = $smtpReady
  ? (filter_var($smtp['fromEmail'], FILTER_VALIDATE_EMAIL) ? $smtp['fromEmail'] : (filter_var($smtp['user'], FILTER_VALIDATE_EMAIL) ? $smtp['user'] : ($requestedFrom ?: "no-reply@$hostDomain")))
  : ($requestedFrom ?: "no-reply@$hostDomain");
$fromName = pc_clean_header_str($smtp['fromName'] ?? 'PlanConect') ?: 'PlanConect';
$replyTo  = $requestedFrom ?: $fromEmail;

if ($isVerifyLink) {
  $subject = 'Verifica tu correo electrónico en PlanConect';
  $textBody = "PlanConect · Verificación de correo\r\n\r\n"
    . "Hola $name,\r\n\r\n"
    . "Haz clic en el siguiente enlace para verificar tu correo e iniciar sesión automáticamente en PlanConect:\r\n\r\n"
    . "$verifyUrl\r\n\r\n"
    . "Este enlace es válido durante 30 minutos.\r\n"
    . "Si no creaste una cuenta en PlanConect, puedes ignorar este mensaje.\r\n";

  $safeUrl = htmlspecialchars($verifyUrl, ENT_QUOTES, 'UTF-8');
  $htmlBody = "<!DOCTYPE html>
<html lang='es'>
<body style='font-family:Arial,sans-serif;background:#F6F2FA;padding:24px;color:#2B1A42;margin:0;'>
  <div style='max-width:480px;margin:0 auto;background:#ffffff;border-radius:18px;padding:30px;border:1px solid #E5DDF3;'>
    <div style='font-size:12px;font-weight:bold;letter-spacing:0.6px;text-transform:uppercase;color:#6F4CE0;margin-bottom:4px;'>Verificación de cuenta</div>
    <h2 style='margin:0 0 14px;color:#2B1A42;'>PlanConect</h2>
    <p style='margin:0 0 12px;line-height:1.55;color:#3E334E;'>Hola <b>$name</b>,</p>
    <p style='margin:0 0 22px;line-height:1.55;color:#3E334E;'>Presiona el siguiente botón para confirmar tu correo electrónico e iniciar sesión automáticamente en <b>PlanConect</b>:</p>
    <div style='text-align:center;margin:24px 0;'>
      <a href='$safeUrl' target='_blank' rel='noopener noreferrer' style='display:inline-block;background:#6F4CE0;color:#ffffff;font-weight:bold;font-size:15px;padding:14px 28px;border-radius:999px;text-decoration:none;'>Verificar correo</a>
    </div>
    <p style='font-size:13px;color:#6B5E78;margin:0 0 10px;line-height:1.5;'>Este enlace es válido durante <b>30 minutos</b>. Si no solicitaste esta cuenta, puedes ignorar este correo de forma segura.</p>
    <p style='font-size:12px;color:#8A7E90;margin:0;word-break:break-all;'>Si el botón no abre, copia este enlace:<br><a href='$safeUrl' style='color:#6F4CE0;'>$safeUrl</a></p>
    <hr style='border:none;border-top:1px solid #EFE7F6;margin:18px 0 12px;'>
    <div style='font-size:12px;color:#8A7E90;'>Equipo PlanConect · planconect.com</div>
  </div>
</body>
</html>";
} else {
  $subject = "Tu código de verificación de PlanConect: $code";
  $textBody = "PlanConect · Correo de verificación\r\n\r\n"
    . "Hola $name,\r\n\r\n"
    . "Usa el siguiente código de verificación para continuar en PlanConect:\r\n\r\n"
    . "Código de verificación: $code\r\n\r\n"
    . "Este código es válido durante 15 minutos.\r\n"
    . "Si no solicitaste esta verificación, puedes ignorar este correo de forma segura.\r\n";

  $htmlBody = "<!DOCTYPE html>
<html lang='es'>
<body style='font-family:Arial,sans-serif;background:#F5EDE7;padding:24px;color:#39323B;margin:0;'>
  <div style='max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #E6DDE8;'>
    <div style='font-size:12px;font-weight:bold;letter-spacing:0.6px;text-transform:uppercase;color:#9B7EA8;margin-bottom:4px;'>Correo de verificación</div>
    <h2 style='margin:0 0 14px;color:#7D6689;'>PlanConect</h2>
    <p style='margin:0 0 12px;line-height:1.5;'>Hola <b>$name</b>,</p>
    <p style='margin:0 0 16px;line-height:1.5;'>Usa el siguiente código de verificación para continuar en <b>PlanConect</b>:</p>
    <div style='font-size:30px;font-weight:bold;letter-spacing:8px;color:#7D6689;background:#EFE7F3;padding:16px 20px;border-radius:12px;text-align:center;margin:18px 0;'>$code</div>
    <p style='font-size:13px;color:#5C5260;margin:0;line-height:1.5;'>Este código es válido durante <b>15 minutos</b>. Si no solicitaste esta verificación, puedes ignorar este correo de forma segura.</p>
    <hr style='border:none;border-top:1px solid #EFE7F3;margin:18px 0 12px;'>
    <div style='font-size:12px;color:#8A7E90;'>Equipo PlanConect · planconect.com</div>
  </div>
</body>
</html>";
}

$smtpError = '';
if ($smtpReady) {
  [$sent, $smtpError] = pc_send_smtp_mail($smtp, $email, $fromEmail, $fromName, $replyTo, $subject, $textBody, $htmlBody);
  if ($sent) {
    pc_json([
      'sent'      => true,
      'dbSaved'   => $dbSaved,
      'provider'  => 'smtp',
      'from'      => $fromEmail,
      'pollNonce' => $pollNonce ?: null
    ]);
  }
  if ($isTest) {
    pc_json([
      'sent'     => false,
      'dbSaved'  => false,
      'provider' => 'smtp',
      'from'     => $fromEmail,
      'error'    => $smtpError ?: 'Error al enviar vía SMTP'
    ], 502);
  }
}

// Fallback hardening para PHP mail() de Hostinger si no hay SMTP configurado
$boundary = 'pc_' . bin2hex(random_bytes(10));
$encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
$encodedFromName = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
$msgId = '<pc.' . bin2hex(random_bytes(8)) . '@' . $hostDomain . '>';

$headers = [
  'Date: ' . date('r'),
  "From: $encodedFromName <$fromEmail>",
  "Reply-To: $replyTo",
  "Message-ID: $msgId",
  'MIME-Version: 1.0',
  "Content-Type: multipart/alternative; boundary=\"$boundary\""
];

$mailBody  = "--$boundary\r\n";
$mailBody .= "Content-Type: text/plain; charset=UTF-8\r\n";
$mailBody .= "Content-Transfer-Encoding: base64\r\n\r\n";
$mailBody .= chunk_split(base64_encode($textBody), 76, "\r\n") . "\r\n";
$mailBody .= "--$boundary\r\n";
$mailBody .= "Content-Type: text/html; charset=UTF-8\r\n";
$mailBody .= "Content-Transfer-Encoding: base64\r\n\r\n";
$mailBody .= chunk_split(base64_encode($htmlBody), 76, "\r\n") . "\r\n";
$mailBody .= "--$boundary--\r\n";

$sent = false;
if (preg_match('/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/', $fromEmail)) {
  $sent = @mail($email, $encodedSubject, $mailBody, implode("\r\n", $headers), '-f' . $fromEmail);
}
if (!$sent) {
  $sent = @mail($email, $encodedSubject, $mailBody, implode("\r\n", $headers));
}

pc_json([
  'sent'      => (bool)$sent,
  'dbSaved'   => $dbSaved,
  'provider'  => 'hostinger-php-mail',
  'from'      => $fromEmail,
  'pollNonce' => $pollNonce ?: null,
  'smtpError' => $smtpError ?: null
]);

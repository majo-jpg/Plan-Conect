<?php
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  pc_json(['sent' => false, 'error' => 'Method not allowed'], 405);
}

$data = pc_read_body();
$email = isset($data['email']) ? filter_var(trim((string)$data['email']), FILTER_VALIDATE_EMAIL) : false;
$name  = isset($data['name']) ? htmlspecialchars(strip_tags(trim((string)$data['name'])), ENT_QUOTES, 'UTF-8') : 'Emprendedora';
$code  = isset($data['code']) ? preg_replace('/[^0-9]/', '', (string)$data['code']) : '';
$fromEmail = isset($data['fromEmail']) && filter_var(trim((string)$data['fromEmail']), FILTER_VALIDATE_EMAIL)
  ? trim((string)$data['fromEmail'])
  : ('no-reply@' . ($_SERVER['HTTP_HOST'] ?? 'planconect.ec'));

if (!$email || strlen($code) < 4) {
  pc_json(['sent' => false, 'error' => 'Correo o código inválido'], 400);
}

$dbSaved = false;
$pdo = pc_get_pdo();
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

$subject = "Autoriza tu ingreso a PlanConect · Código: $code";
$htmlBody = "
<!DOCTYPE html>
<html lang='es'>
<body style='font-family:Arial,sans-serif;background:#F5EDE7;padding:24px;color:#39323B;'>
  <div style='max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #E6DDE8;'>
    <h2 style='margin:0 0 12px;color:#7D6689;'>PlanConect</h2>
    <p>Hola <b>$name</b>,</p>
    <p>Recibimos una solicitud para ingresar y autorizar tu correo en <b>PlanConect</b>. Ingresa este código para confirmar tu acceso:</p>
    <div style='font-size:28px;font-weight:bold;letter-spacing:6px;color:#7D6689;background:#EFE7F3;padding:14px 20px;border-radius:12px;text-align:center;margin:18px 0;'>$code</div>
    <p style='font-size:13px;color:#5C5260;'>Si no intentaste ingresar a PlanConect, no compartas este código e ignora este mensaje.</p>
  </div>
</body>
</html>
";

$headers = [
  'MIME-Version: 1.0',
  'Content-type: text/html; charset=utf-8',
  "From: PlanConect <$fromEmail>",
  "Reply-To: $fromEmail"
];

$sent = @mail($email, '=?UTF-8?B?' . base64_encode($subject) . '?=', $htmlBody, implode("\r\n", $headers));

pc_json([
  'sent'     => (bool)$sent,
  'dbSaved'  => $dbSaved,
  'provider' => 'hostinger-php-mail'
]);

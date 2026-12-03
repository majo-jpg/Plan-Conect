<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['sent' => false, 'error' => 'Method not allowed']);
  exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

$email = isset($data['email']) ? filter_var(trim($data['email']), FILTER_VALIDATE_EMAIL) : false;
$name  = isset($data['name']) ? htmlspecialchars(strip_tags(trim($data['name'])), ENT_QUOTES, 'UTF-8') : 'Emprendedora';
$code  = isset($data['code']) ? preg_replace('/[^0-9]/', '', $data['code']) : '';
$fromEmail = isset($data['fromEmail']) && filter_var(trim($data['fromEmail']), FILTER_VALIDATE_EMAIL)
  ? trim($data['fromEmail'])
  : ('no-reply@' . ($_SERVER['HTTP_HOST'] ?? 'planconect.ec'));

if (!$email || strlen($code) < 4) {
  http_response_code(400);
  echo json_encode(['sent' => false, 'error' => 'Correo o código inválido']);
  exit;
}

$subject = "Tu código de verificación en PlanConect: $code";
$htmlBody = "
<!DOCTYPE html>
<html lang='es'>
<body style='font-family:Arial,sans-serif;background:#F5EDE7;padding:24px;color:#39323B;'>
  <div style='max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #E6DDE8;'>
    <h2 style='margin:0 0 12px;color:#7D6689;'>PlanConect</h2>
    <p>Hola <b>$name</b>,</p>
    <p>Usa este código para verificar tu cuenta de Google en PlanConect:</p>
    <div style='font-size:28px;font-weight:bold;letter-spacing:6px;color:#7D6689;background:#EFE7F3;padding:14px 20px;border-radius:12px;text-align:center;margin:18px 0;'>$code</div>
    <p style='font-size:13px;color:#5C5260;'>Si no solicitaste este registro, puedes ignorar este mensaje.</p>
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

echo json_encode([
  'sent' => (bool)$sent,
  'provider' => 'hostinger-php-mail'
]);

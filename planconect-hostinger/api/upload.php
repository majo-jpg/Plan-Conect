<?php
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  pc_json(['ok' => false, 'error' => 'Método no permitido'], 405);
}

$uploadsDir = dirname(__DIR__) . '/uploads';
if (!is_dir($uploadsDir)) {
  @mkdir($uploadsDir, 0755, true);
}

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'planconect.com';
$dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/upload.php')), '/');
$root = preg_replace('#/api$#', '', $dir);
$baseUrl = $scheme . '://' . $host . ($root ? $root : '');

$rawBytes = null;

if (!empty($_FILES['file']) && isset($_FILES['file']['tmp_name']) && is_uploaded_file($_FILES['file']['tmp_name'])) {
  if ((int)($_FILES['file']['size'] ?? 0) > 6 * 1024 * 1024) {
    pc_json(['ok' => false, 'error' => 'La imagen supera el límite de 6 MB'], 400);
  }
  $rawBytes = @file_get_contents($_FILES['file']['tmp_name']);
} else {
  $body = pc_read_body();
  $dataUrl = (string)($body['dataUrl'] ?? '');
  if (preg_match('#^data:image/(png|jpe?g|webp);base64,(.+)$#i', $dataUrl, $m)) {
    $rawBytes = base64_decode($m[2], true);
  }
}

if (!$rawBytes) {
  pc_json(['ok' => false, 'error' => 'No se recibió una imagen válida (JPG, PNG o WebP)'], 400);
}

$info = @getimagesizefromstring($rawBytes);
if (!$info || empty($info['mime']) || !in_array($info['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
  pc_json(['ok' => false, 'error' => 'Formato de imagen no compatible; usa JPG, PNG o WebP'], 400);
}

$token = date('YmdHis') . '_' . bin2hex(random_bytes(4));
$ext = $info['mime'] === 'image/png' ? 'png' : ($info['mime'] === 'image/webp' ? 'webp' : 'jpg');

// Convertir a JPG estándar cuando GD esté disponible (Instagram Graph API exige JPEG en image_url)
$savedName = null;
if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
  $im = @imagecreatefromstring($rawBytes);
  if ($im) {
    $w = imagesx($im);
    $h = imagesy($im);
    $canvas = imagecreatetruecolor($w, $h);
    $white = imagecolorallocate($canvas, 255, 255, 255);
    imagefill($canvas, 0, 0, $white);
    imagecopy($canvas, $im, 0, 0, 0, 0, $w, $h);
    $jpgName = 'pc_' . $token . '.jpg';
    $jpgPath = $uploadsDir . '/' . $jpgName;
    if (@imagejpeg($canvas, $jpgPath, 90)) {
      $savedName = $jpgName;
    }
    imagedestroy($canvas);
    imagedestroy($im);
  }
}

if (!$savedName) {
  $savedName = 'pc_' . $token . '.' . $ext;
  if (@file_put_contents($uploadsDir . '/' . $savedName, $rawBytes) === false) {
    pc_json(['ok' => false, 'error' => 'No se pudo guardar la imagen en el servidor'], 500);
  }
}

pc_json([
  'ok'   => true,
  'path' => 'uploads/' . $savedName,
  'url'  => $baseUrl . '/uploads/' . $savedName
]);

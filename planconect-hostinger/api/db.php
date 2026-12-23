<?php
/**
 * Conexión PDO compartida y utilidades JSON para PlanConect API.
 */

function pc_json($data, int $status = 200): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function pc_read_body(): array {
  $raw = file_get_contents('php://input');
  if (!$raw) return [];
  $decoded = json_decode($raw, true);
  return is_array($decoded) ? $decoded : [];
}

function pc_load_config(): ?array {
  $configPath = __DIR__ . '/config.php';
  if (is_file($configPath)) {
    $cfg = require $configPath;
    if (is_array($cfg) && !empty($cfg['db_name']) && !empty($cfg['db_user'])) {
      return $cfg;
    }
  }

  $envHost = getenv('PLANCONECT_DB_HOST');
  $envName = getenv('PLANCONECT_DB_NAME');
  $envUser = getenv('PLANCONECT_DB_USER');
  $envPass = getenv('PLANCONECT_DB_PASS');
  if ($envName && $envUser) {
    return [
      'db_host' => $envHost ?: 'localhost',
      'db_name' => $envName,
      'db_user' => $envUser,
      'db_pass' => $envPass ?: '',
      'db_charset' => 'utf8mb4',
      'admin_emails' => ['mariabarzola977@gmail.com', 'planconectec@gmail.com', 'soporte@planconect.com']
    ];
  }
  return null;
}

function pc_is_admin_email(?string $email, ?array $cfg = null): bool {
  $clean = strtolower(trim((string)$email));
  $coreAdmins = ['mariabarzola977@gmail.com', 'planconectec@gmail.com', 'soporte@planconect.com'];
  $cfgAdmins = ($cfg && !empty($cfg['admin_emails']) && is_array($cfg['admin_emails'])) ? $cfg['admin_emails'] : [];
  $retired = ['admin@planconect.ec', 'maria@planconect.ec'];
  $admins = array_filter(array_merge($coreAdmins, $cfgAdmins), fn($e) => !in_array(strtolower(trim((string)$e)), $retired, true));
  $adminsLower = array_map(fn($e) => strtolower(trim((string)$e)), $admins);
  return in_array($clean, $adminsLower, true);
}

function pc_get_pdo(?string &$errorOut = null): ?PDO {
  static $cached = null;
  static $tried = false;
  if ($tried) return $cached;
  $tried = true;

  $cfg = pc_load_config();
  if (!$cfg) {
    $errorOut = 'Falta crear api/config.php con las credenciales MySQL de Hostinger.';
    return null;
  }

  $charset = $cfg['db_charset'] ?? 'utf8mb4';
  $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', $cfg['db_host'], $cfg['db_name'], $charset);

  try {
    $cached = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'] ?? '', [
      PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
      PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    return $cached;
  } catch (Throwable $e) {
    $errorOut = $e->getMessage();
    return null;
  }
}

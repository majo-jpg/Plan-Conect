<?php
require_once __DIR__ . '/db.php';

$cfg = pc_load_config();
$err = null;
$pdo = pc_get_pdo($err);

$tablesReady = false;
if ($pdo) {
  try {
    $stmt = $pdo->query("SHOW TABLES LIKE 'users'");
    $tablesReady = (bool)$stmt->fetchColumn();
  } catch (Throwable $e) {
    $err = $e->getMessage();
  }
}

pc_json([
  'ok'          => true,
  'db'          => $pdo ? 'mysql' : 'unconfigured',
  'configured'  => (bool)$cfg,
  'connected'   => (bool)$pdo,
  'tablesReady' => $tablesReady,
  'error'       => $err
]);

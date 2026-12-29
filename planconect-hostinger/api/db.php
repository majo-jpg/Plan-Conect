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

function pc_es_months(): array {
  return ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
}

function pc_format_es_date(int $ts): string {
  $months = pc_es_months();
  $mIdx = max(0, min(11, (int)date('n', $ts) - 1));
  return date('d', $ts) . ' ' . $months[$mIdx] . ' ' . date('Y', $ts);
}

function pc_parse_es_date(string $raw): ?int {
  date_default_timezone_set('America/Guayaquil');
  $s = strtolower(trim($raw));
  if ($s === '' || $s === '—' || $s === '-') return null;
  if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $s, $m)) {
    $ts = mktime(23, 59, 59, (int)$m[2], (int)$m[3], (int)$m[1]);
    return $ts ?: null;
  }
  $map = [
    'ene' => 1, 'jan' => 1,
    'feb' => 2,
    'mar' => 3,
    'abr' => 4, 'apr' => 4,
    'may' => 5,
    'jun' => 6,
    'jul' => 7,
    'ago' => 8, 'aug' => 8,
    'sep' => 9,
    'oct' => 10,
    'nov' => 11,
    'dic' => 12, 'dec' => 12
  ];
  if (preg_match('/^(\d{1,2})\s+([a-z]{3})\s+(\d{4})$/', $s, $m)) {
    $mo = $map[$m[2]] ?? 0;
    if ($mo >= 1 && $mo <= 12) {
      $ts = mktime(23, 59, 59, $mo, (int)$m[1], (int)$m[3]);
      return $ts ?: null;
    }
  }
  return null;
}

function pc_subscription_days_left(?int $expTs): ?int {
  date_default_timezone_set('America/Guayaquil');
  if ($expTs === null) return null;
  $todayStart = strtotime(date('Y-m-d') . ' 00:00:00');
  $expDayStart = strtotime(date('Y-m-d', $expTs) . ' 00:00:00');
  if (!$todayStart || !$expDayStart) return null;
  return (int)round(($expDayStart - $todayStart) / 86400);
}

/**
 * Revisa suscripciones pagadas vencidas y las baja automáticamente al plan Gratis (Free).
 * PayPhone Cajita es pago único (sin débito automático mensual).
 */
function pc_expire_overdue_subscriptions(PDO $pdo, ?string $onlyEmail = null): array {
  date_default_timezone_set('America/Guayaquil');
  $expired = [];
  $todayStart = strtotime('today');

  try {
    $sql = "
      SELECT u.id, u.email, u.name, u.subscription_plan, u.renewal_date,
             COALESCE(b.name, CONCAT('Negocio de ', u.name)) AS business_name
      FROM users u
      LEFT JOIN businesses b ON b.user_id = u.id
      WHERE u.role <> 'admin'
        AND u.subscription_plan IS NOT NULL
        AND TRIM(u.subscription_plan) NOT IN ('', 'Gratis', 'Free', 'Sin plan')
        AND u.renewal_date IS NOT NULL
        AND TRIM(u.renewal_date) NOT IN ('', '—', '-')
    ";
    $params = [];
    if ($onlyEmail !== null && trim($onlyEmail) !== '') {
      $sql .= ' AND LOWER(u.email) = :email';
      $params[':email'] = strtolower(trim($onlyEmail));
    }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $updUser = $pdo->prepare("UPDATE users SET subscription_plan = 'Gratis', renewal_date = '—' WHERE id = :id");
    $selSnap = $pdo->prepare('SELECT state_json FROM user_snapshots WHERE email = :email LIMIT 1');
    $updSnap = $pdo->prepare('UPDATE user_snapshots SET state_json = :js WHERE email = :email');
    $insChg  = $pdo->prepare('
      INSERT IGNORE INTO plan_changes (change_code, user_id, business_name, from_plan, to_plan, actor, changed_at)
      VALUES (:code, :uid, :biz, :from_p, :to_p, :actor, :cdate)
    ');

    $nowLabel = pc_format_es_date(time()) . ' · ' . date('H:i');

    foreach ($rows as $row) {
      $renStr = trim((string)($row['renewal_date'] ?? ''));
      $expTs = pc_parse_es_date($renStr);
      if ($expTs === null || $expTs >= $todayStart) {
        continue;
      }

      $emLower = strtolower(trim((string)($row['email'] ?? '')));
      $oldPlan = trim((string)($row['subscription_plan'] ?? 'Pro'));
      $planLabel = strcasecmp($oldPlan, 'Pro') === 0 ? 'Emprendedor' : $oldPlan;
      $notice = "Tu suscripción al plan {$planLabel} venció el {$renStr} y pasó automáticamente al plan Free. PayPhone cobra por pago único (sin débito automático); puedes renovar cuando quieras.";

      $updUser->execute([':id' => (int)$row['id']]);

      try {
        $selSnap->execute([':email' => $emLower]);
        $rawSnap = $selSnap->fetchColumn();
        if ($rawSnap) {
          $dec = json_decode((string)$rawSnap, true);
          if (is_array($dec)) {
            $dec['subscription'] = 'Gratis';
            $dec['pendingExpiredNotice'] = $notice;
            $updSnap->execute([
              ':js'    => json_encode($dec, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
              ':email' => $emLower
            ]);
          }
        }
      } catch (Throwable $e) {}

      try {
        $chgCode = 'EXP-' . (int)$row['id'] . '-' . date('ymd', $expTs);
        $insChg->execute([
          ':code'   => mb_substr($chgCode, 0, 40),
          ':uid'    => (int)$row['id'],
          ':biz'    => mb_substr((string)($row['business_name'] ?? 'Emprendimiento'), 0, 180),
          ':from_p' => mb_substr($oldPlan, 0, 40),
          ':to_p'   => 'Gratis',
          ':actor'  => 'Vencimiento automático (30 días)',
          ':cdate'  => mb_substr($nowLabel, 0, 60)
        ]);
      } catch (Throwable $e) {}

      $expired[$emLower] = [
        'expiredPlan' => $oldPlan,
        'expiredOn'   => $renStr,
        'notice'      => $notice
      ];
    }
  } catch (Throwable $e) {}

  return $expired;
}

function pc_delete_user_by_email(PDO $pdo, string $targetEmail): bool {
  $clean = strtolower(trim($targetEmail));
  if ($clean === '' || !filter_var($clean, FILTER_VALIDATE_EMAIL)) return false;

  $uStmt = $pdo->prepare('SELECT id, role FROM users WHERE email = :email LIMIT 1');
  $uStmt->execute([':email' => $clean]);
  $row = $uStmt->fetch();

  if ($row && ($row['role'] ?? 'user') === 'admin') {
    return false;
  }

  $uid = $row ? (int)$row['id'] : null;
  if ($uid) {
    $pdo->prepare('DELETE FROM payments WHERE user_id = :uid')->execute([':uid' => $uid]);
    $pdo->prepare('DELETE FROM plan_changes WHERE user_id = :uid')->execute([':uid' => $uid]);
    $pdo->prepare('DELETE FROM businesses WHERE user_id = :uid')->execute([':uid' => $uid]);
    $pdo->prepare('DELETE FROM users WHERE id = :uid')->execute([':uid' => $uid]);
  }
  $pdo->prepare('DELETE FROM user_snapshots WHERE email = :email')->execute([':email' => $clean]);
  foreach ([
    'DELETE FROM email_verifications WHERE email = :email',
    'DELETE FROM social_accounts WHERE user_email = :email',
    'DELETE FROM scheduled_social_posts WHERE user_email = :email',
    'DELETE FROM whatsapp_reminders WHERE user_email = :email'
  ] as $sql) {
    try {
      $pdo->prepare($sql)->execute([':email' => $clean]);
    } catch (Throwable $e) {}
  }
  return true;
}

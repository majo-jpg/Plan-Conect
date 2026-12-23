<?php
require_once __DIR__ . '/db.php';

$cfg = pc_load_config();
$err = null;
$pdo = pc_get_pdo($err);

if (!$pdo) {
  pc_json([
    'connected' => false,
    'saved'     => false,
    'reason'    => $err ?: 'Base de datos no configurada'
  ]);
}

$method = $_SERVER['REQUEST_METHOD'];

function pc_demo_emails(): array {
  return [
    'camila@salonbrisa.ec',
    'valeria@spabruma.ec',
    'diego@costanorte.ec',
    'sofia@atelierunas.ec',
    'paula@esteticaaura.ec',
    'monica@lashesglow.ec',
    'daniela@nailsbella.ec'
  ];
}

function pc_demo_payment_ids(): array {
  return ['PAY-1037', 'PAY-1038', 'PAY-1039', 'PAY-1040', 'PAY-1041'];
}

function pc_demo_change_ids(): array {
  return ['CHG-300', 'CHG-301', 'CHG-302'];
}

function pc_strip_demo_from_admin_config(array $cfgData): array {
  if (isset($cfgData['supportTickets']) && is_array($cfgData['supportTickets'])) {
    $cfgData['supportTickets'] = array_values(array_filter($cfgData['supportTickets'], function ($t) {
      $id = (string)($t['id'] ?? '');
      return !in_array($id, ['TCK-203', 'TCK-204'], true);
    }));
  }
  if (isset($cfgData['aiErrorLogs']) && is_array($cfgData['aiErrorLogs'])) {
    $cfgData['aiErrorLogs'] = array_values(array_filter($cfgData['aiErrorLogs'], function ($e) {
      return (string)($e['id'] ?? '') !== 'AIE-101';
    }));
  }
  $coreAdmins = ['mariabarzola977@gmail.com', 'planconectec@gmail.com', 'soporte@planconect.com'];
  $retiredAdmins = ['admin@planconect.ec', 'maria@planconect.ec'];
  $existingAdmins = is_array($cfgData['adminEmails'] ?? null) ? $cfgData['adminEmails'] : [];
  $cleanedAdmins = [];
  foreach (array_merge($coreAdmins, $existingAdmins) as $em) {
    $low = strtolower(trim((string)$em));
    if ($low !== '' && !in_array($low, $retiredAdmins, true) && !in_array($low, $cleanedAdmins, true)) {
      $cleanedAdmins[] = $low;
    }
  }
  $cfgData['adminEmails'] = $cleanedAdmins;
  return $cfgData;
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
  try {
    $pdo->prepare('DELETE FROM email_verifications WHERE email = :email')->execute([':email' => $clean]);
  } catch (Throwable $e) {}
  return true;
}

function pc_purge_legacy_demo_rows(PDO $pdo): void {
  try {
    foreach (pc_demo_emails() as $dMail) {
      pc_delete_user_by_email($pdo, $dMail);
    }
    $payPh = implode(',', array_fill(0, count(pc_demo_payment_ids()), '?'));
    $pdo->prepare("DELETE FROM payments WHERE payment_code IN ($payPh)")->execute(pc_demo_payment_ids());
    $chgPh = implode(',', array_fill(0, count(pc_demo_change_ids()), '?'));
    $pdo->prepare("DELETE FROM plan_changes WHERE change_code IN ($chgPh)")->execute(pc_demo_change_ids());

    $st = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'admin_config' LIMIT 1");
    $raw = $st->fetchColumn();
    if ($raw) {
      $dec = json_decode((string)$raw, true);
      if (is_array($dec)) {
        $cleaned = pc_strip_demo_from_admin_config($dec);
        $upd = $pdo->prepare("UPDATE app_settings SET setting_value_json = :v WHERE setting_key = 'admin_config'");
        $upd->execute([':v' => json_encode($cleaned, JSON_UNESCAPED_UNICODE)]);
      }
    }
  } catch (Throwable $e) {}
}

function pc_fetch_settings(PDO $pdo): array {
  $out = [];
  $stmt = $pdo->query('SELECT setting_key, setting_value_json FROM app_settings');
  foreach ($stmt->fetchAll() as $row) {
    $key = (string)$row['setting_key'];
    if (strpos($key, 'payphone_tx_') === 0) continue;
    $val = json_decode($row['setting_value_json'], true);
    if ($val === null) continue;
    if ($key === 'payphone_config' && is_array($val)) {
      $tok = trim((string)($val['token'] ?? ''));
      $out['payphone_config'] = [
        'storeId'  => (string)($val['storeId'] ?? ''),
        'taxPct'   => (float)($val['taxPct'] ?? 0),
        'enabled'  => isset($val['enabled']) ? (bool)$val['enabled'] : true,
        'hasToken' => $tok !== ''
      ];
      continue;
    }
    if ($key === 'whatsapp_config' && is_array($val)) {
      $waTok = trim((string)($val['token'] ?? ''));
      $waCron = trim((string)($val['cronSecret'] ?? ''));
      $out['whatsapp_config'] = [
        'phoneId'       => (string)($val['phoneId'] ?? ''),
        'wabaId'        => (string)($val['wabaId'] ?? ''),
        'templateName'  => (string)($val['templateName'] ?? 'recordatorio_publicacion'),
        'templateLang'  => (string)($val['templateLang'] ?? 'es'),
        'enabled'       => isset($val['enabled']) ? (bool)$val['enabled'] : true,
        'hasToken'      => $waTok !== '',
        'hasCronSecret' => $waCron !== ''
      ];
      continue;
    }
    if ($key === 'instagram_config' && is_array($val)) {
      $igSec = trim((string)($val['appSecret'] ?? ''));
      $out['instagram_config'] = [
        'appId'     => (string)($val['appId'] ?? ''),
        'configId'  => (string)($val['configId'] ?? ''),
        'enabled'   => isset($val['enabled']) ? (bool)$val['enabled'] : true,
        'hasSecret' => $igSec !== ''
      ];
      continue;
    }
    if ($key === 'smtp_config' && is_array($val)) {
      $smtpPass = trim((string)($val['pass'] ?? ''));
      $out['smtp_config'] = [
        'host'        => (string)($val['host'] ?? 'smtp.hostinger.com'),
        'port'        => (int)($val['port'] ?? 465),
        'secure'      => (string)($val['secure'] ?? 'ssl'),
        'user'        => (string)($val['user'] ?? ''),
        'fromEmail'   => (string)($val['fromEmail'] ?? ''),
        'fromName'    => (string)($val['fromName'] ?? 'PlanConect'),
        'enabled'     => isset($val['enabled']) ? (bool)$val['enabled'] : true,
        'hasPassword' => $smtpPass !== ''
      ];
      continue;
    }
    if ($key === 'admin_config' && is_array($val)) {
      $out[$key] = pc_strip_demo_from_admin_config($val);
      continue;
    }
    $out[$key] = $val;
  }
  return $out;
}

function pc_parse_es_date(string $raw): ?int {
  $s = strtolower(trim($raw));
  if ($s === '' || $s === '—' || $s === '-') return null;
  if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $s, $m)) {
    $ts = mktime(23, 59, 59, (int)$m[2], (int)$m[3], (int)$m[1]);
    return $ts ?: null;
  }
  $map = ['ene'=>1,'feb'=>2,'mar'=>3,'abr'=>4,'may'=>5,'jun'=>6,'jul'=>7,'ago'=>8,'sep'=>9,'oct'=>10,'nov'=>11,'dic'=>12];
  if (preg_match('/^(\d{1,2})\s+([a-z]{3})\s+(\d{4})$/', $s, $m)) {
    $mo = $map[$m[2]] ?? 0;
    if ($mo >= 1 && $mo <= 12) {
      $ts = mktime(23, 59, 59, $mo, (int)$m[1], (int)$m[3]);
      return $ts ?: null;
    }
  }
  return null;
}

function pc_fetch_admin_bundle(PDO $pdo, array $settings): array {
  pc_purge_legacy_demo_rows($pdo);
  try {
    $pdo->exec("UPDATE users SET subscription_plan = 'Gratis' WHERE subscription_plan IS NULL OR TRIM(subscription_plan) = '' OR subscription_plan = 'Sin plan'");
  } catch (Throwable $e) {}

  $accounts = [];
  $accStmt = $pdo->query("
    SELECT u.id, u.name AS owner, u.email, u.subscription_plan AS plan, u.status, u.renewal_date AS renewalDate,
           u.created_at,
           DATE_FORMAT(u.created_at, '%d %b %Y') AS registeredAt,
           COALESCE(b.name, CONCAT('Negocio de ', u.name)) AS businessName,
           COALESCE(b.type, 'Sin especialidad') AS type
    FROM users u
    LEFT JOIN businesses b ON b.user_id = u.id
    WHERE u.role = 'user'
    GROUP BY u.id
    ORDER BY u.id DESC
  ");
  $rows = $accStmt->fetchAll();
  $nowTs = time();
  $dayCounts = [];
  $weekCounts = [1 => 0, 2 => 0, 3 => 0, 4 => 0];
  $monthCounts = [];
  for ($i = 5; $i >= 0; $i--) {
    $dayCounts[date('Y-m-d', strtotime("-{$i} days"))] = 0;
  }
  for ($i = 2; $i >= 0; $i--) {
    $monthCounts[date('Y-m', strtotime("-{$i} months"))] = 0;
  }

  $seenEmails = [];
  $cfgAll = pc_load_config();
  $curYm = date('Y-m');
  $usageByEmail = [];
  try {
    $snapAll = $pdo->query('SELECT email, state_json FROM user_snapshots');
    foreach ($snapAll->fetchAll() as $sr) {
      $sem = strtolower(trim((string)($sr['email'] ?? '')));
      $sdec = json_decode((string)($sr['state_json'] ?? ''), true);
      if ($sem !== '' && is_array($sdec) && is_array($sdec['usage'] ?? null)) {
        $u = $sdec['usage'];
        $sameMonth = empty($u['month']) || (string)$u['month'] === $curYm;
        $usageByEmail[$sem] = [
          'tokens'  => $sameMonth ? (int)($u['tokens'] ?? 0) : 0,
          'scripts' => $sameMonth ? (int)($u['scripts'] ?? 0) : 0
        ];
      }
    }
  } catch (Throwable $e) {}

  foreach ($rows as $row) {
    $emLower = strtolower(trim((string)($row['email'] ?? '')));
    if ($emLower === '' || isset($seenEmails[$emLower]) || pc_is_admin_email($emLower, $cfgAll)) {
      continue;
    }
    $seenEmails[$emLower] = true;
    $planNorm = trim((string)($row['plan'] ?? ''));
    if ($planNorm === '' || $planNorm === 'Sin plan' || strcasecmp($planNorm, 'Free') === 0) $planNorm = 'Gratis';
    if (strcasecmp($planNorm, 'Emprendedor') === 0) $planNorm = 'Pro';
    if (strcasecmp($planNorm, 'Basico') === 0) $planNorm = 'Básico';

    $accounts[] = [
      'id'           => 'acc-' . $row['id'],
      'businessName' => $row['businessName'],
      'owner'        => $row['owner'],
      'email'        => $emLower,
      'type'         => $row['type'],
      'plan'         => $planNorm,
      'status'       => $row['status'],
      'renewalDate'  => $row['renewalDate'],
      'registeredAt' => $row['registeredAt'] ?: '—',
      'tokensUsed'   => (int)($usageByEmail[$emLower]['tokens'] ?? 0),
      'scriptsCount' => (int)($usageByEmail[$emLower]['scripts'] ?? 0)
    ];
    if (!empty($row['created_at'])) {
      $ts = strtotime((string)$row['created_at']);
      if ($ts) {
        $dKey = date('Y-m-d', $ts);
        if (isset($dayCounts[$dKey])) $dayCounts[$dKey]++;
        $mKey = date('Y-m', $ts);
        if (isset($monthCounts[$mKey])) $monthCounts[$mKey]++;
        $diffDays = (int)floor(($nowTs - $ts) / 86400);
        if ($diffDays >= 0 && $diffDays < 28) {
          $wIdx = 4 - (int)floor($diffDays / 7);
          if ($wIdx >= 1 && $wIdx <= 4) $weekCounts[$wIdx]++;
        }
      }
    }
  }

  $esDays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  $esMonths = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  $regSemanal = [];
  foreach ($dayCounts as $dk => $cnt) {
    $regSemanal[] = ['label' => $esDays[(int)date('w', strtotime($dk))], 'count' => $cnt];
  }
  $regMensual = [];
  foreach ($weekCounts as $wk => $cnt) {
    $regMensual[] = ['label' => 'Sem ' . $wk, 'count' => $cnt];
  }
  $regTrimestral = [];
  foreach ($monthCounts as $mk => $cnt) {
    $mNum = (int)substr($mk, 5, 2);
    $regTrimestral[] = ['label' => $esMonths[max(0, $mNum - 1)], 'count' => $cnt];
  }

  $payments = [];
  $payStmt = $pdo->query('
    SELECT payment_code AS id, payment_date AS date, business_name AS businessName,
           plan_name AS plan, amount, method, status
    FROM payments
    ORDER BY id DESC
  ');
  foreach ($payStmt->fetchAll() as $row) {
    if (in_array((string)$row['id'], pc_demo_payment_ids(), true)) continue;
    $row['amount'] = (float)$row['amount'];
    $payments[] = $row;
  }

  $changes = [];
  $chgStmt = $pdo->query('
    SELECT change_code AS id, changed_at AS date, business_name AS businessName,
           from_plan AS fromPlan, to_plan AS toPlan, actor
    FROM plan_changes
    ORDER BY id DESC
  ');
  foreach ($chgStmt->fetchAll() as $row) {
    if (in_array((string)$row['id'], pc_demo_change_ids(), true)) continue;
    $changes[] = $row;
  }

  $totalPlansDb = 0;
  $totalPostsDb = 0;
  try {
    $totalPlansDb = (int)$pdo->query('SELECT COUNT(*) FROM plans')->fetchColumn();
    $totalPostsDb = (int)$pdo->query('SELECT COUNT(*) FROM posts')->fetchColumn();
  } catch (Throwable $e) {}

  $bundle = [
    'accounts'      => $accounts,
    'payments'      => $payments,
    'planChanges'   => $changes,
    'registrationsByPeriod' => [
      'semanal'    => $regSemanal,
      'mensual'    => $regMensual,
      'trimestral' => $regTrimestral
    ],
    'platformStats' => [
      'totalPlans' => $totalPlansDb,
      'totalPosts' => $totalPostsDb
    ]
  ];
  if (isset($settings['plan_prices']))     $bundle['planPrices']     = $settings['plan_prices'];
  if (isset($settings['payment_methods'])) $bundle['paymentMethods'] = $settings['payment_methods'];
  if (isset($settings['integrations']))    $bundle['integrations']   = $settings['integrations'];
  if (isset($settings['ai_control']) && is_array($settings['ai_control'])) {
    $bundle['aiControl'] = $settings['ai_control'];
  }
  if (isset($settings['payphone_config']) && is_array($settings['payphone_config'])) {
    $bundle['payphoneConfig'] = $settings['payphone_config'];
  }
  if (isset($settings['whatsapp_config']) && is_array($settings['whatsapp_config'])) {
    $bundle['whatsappConfig'] = $settings['whatsapp_config'];
  }
  if (isset($settings['instagram_config']) && is_array($settings['instagram_config'])) {
    $bundle['instagramConfig'] = $settings['instagram_config'];
  }
  if (isset($settings['admin_config']) && is_array($settings['admin_config'])) {
    foreach (['plansConfig', 'categories', 'contentPillars', 'seedTrends', 'coupons', 'supportTickets', 'validationFeedback', 'activityLogs', 'aiErrorLogs', 'platformInfo', 'securityPolicy', 'adminEmails'] as $k) {
      if (isset($settings['admin_config'][$k])) {
        $bundle[$k] = $settings['admin_config'][$k];
      }
    }
  }
  return $bundle;
}

function pc_slugify_biz(string $name): string {
  $map = ['á'=>'a','é'=>'e','í'=>'i','ó'=>'o','ú'=>'u','ñ'=>'n','ü'=>'u','Á'=>'a','É'=>'e','Í'=>'i','Ó'=>'o','Ú'=>'u','Ñ'=>'n','Ü'=>'u'];
  $s = strtolower(strtr(trim($name), $map));
  $s = preg_replace('/[^a-z0-9]+/', '-', $s);
  return trim((string)$s, '-');
}

if ($method === 'GET') {
  $bioSlug = strtolower(trim((string)($_GET['bio'] ?? '')));
  if ($bioSlug !== '') {
    try {
      $snapRows = $pdo->query('SELECT state_json FROM user_snapshots ORDER BY updated_at DESC LIMIT 200')->fetchAll();
      foreach ($snapRows as $row) {
        $decoded = json_decode((string)$row['state_json'], true);
        if (!is_array($decoded) || empty($decoded['business']['name'])) continue;
        $b = $decoded['business'];
        $candSlug = (string)($b['slug'] ?? pc_slugify_biz((string)$b['name']));
        if ($candSlug === $bioSlug || pc_slugify_biz((string)$b['name']) === $bioSlug) {
          $publicType = (($b['type'] ?? '') === 'Otro emprendimiento' && !empty($b['customType'])) ? $b['customType'] : ($b['type'] ?? '');
          pc_json([
            'connected' => true,
            'found'     => true,
            'bio'       => [
              'name'            => $b['name'],
              'type'            => $publicType,
              'location'        => $b['location'] ?? '',
              'logoDataUrl'     => $b['logoDataUrl'] ?? '',
              'networks'        => $b['networks'] ?? [],
              'socialLinks'     => $b['socialLinks'] ?? [],
              'servicesCatalog' => $b['servicesCatalog'] ?? [],
              'assetsBank'      => array_slice($decoded['assetsBank'] ?? [], 0, 2)
            ]
          ]);
        }
      }
      pc_json(['connected' => true, 'found' => false, 'bio' => null]);
    } catch (Throwable $e) {
      pc_json(['connected' => true, 'found' => false, 'error' => $e->getMessage()], 500);
    }
  }

  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  try {
    $settings = pc_fetch_settings($pdo);
    $isAdmin = pc_is_admin_email($email, $cfg);
    $state = null;

    $subscriptionMeta = null;
    if ($email !== '') {
      $snapStmt = $pdo->prepare('SELECT state_json FROM user_snapshots WHERE email = :email LIMIT 1');
      $snapStmt->execute([':email' => $email]);
      $snapJson = $snapStmt->fetchColumn();
      if ($snapJson) {
        $decoded = json_decode($snapJson, true);
        if (is_array($decoded)) {
          $state = $decoded;
        }
      }

      if (!$isAdmin) {
        $uSubStmt = $pdo->prepare('SELECT id, subscription_plan, renewal_date, status FROM users WHERE email = :email LIMIT 1');
        $uSubStmt->execute([':email' => $email]);
        $uSub = $uSubStmt->fetch();
        if ($uSub) {
          $dbPlan = trim((string)($uSub['subscription_plan'] ?? '')) ?: 'Gratis';
          $renStr = trim((string)($uSub['renewal_date'] ?? '—'));
          $expTs = pc_parse_es_date($renStr);
          $expiredNotice = '';
          $daysLeft = null;
          if (!in_array($dbPlan, ['Gratis', 'Sin plan', ''], true) && $expTs !== null) {
            if ($expTs < strtotime('today')) {
              $expiredNotice = "Tu suscripción al plan {$dbPlan} venció el {$renStr} y volvió al plan Free. Renueva con PayPhone cuando gustes.";
              $dbPlan = 'Gratis';
              $renStr = '—';
              $pdo->prepare("UPDATE users SET subscription_plan = 'Gratis', renewal_date = '—' WHERE id = :id")
                  ->execute([':id' => (int)$uSub['id']]);
              if (is_array($state)) {
                $state['subscription'] = 'Gratis';
                $pdo->prepare('UPDATE user_snapshots SET state_json = :js WHERE email = :email')
                    ->execute([':js' => json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ':email' => $email]);
              }
            } else {
              $daysLeft = max(0, (int)ceil(($expTs - time()) / 86400));
            }
          }
          if (is_array($state) && (!isset($state['subscription']) || $state['subscription'] !== $dbPlan)) {
            $state['subscription'] = $dbPlan;
          }
          $subscriptionMeta = [
            'plan'          => $dbPlan,
            'renewalDate'   => $renStr,
            'daysLeft'      => $daysLeft,
            'expiredNotice' => $expiredNotice
          ];
        }
      }
    }

    $adminData = $isAdmin ? pc_fetch_admin_bundle($pdo, $settings) : null;

    pc_json([
      'connected'        => true,
      'found'            => is_array($state),
      'state'            => $state,
      'settings'         => $settings,
      'subscriptionMeta' => $subscriptionMeta,
      'adminData'        => $adminData
    ]);
  } catch (Throwable $e) {
    pc_json(['connected' => true, 'error' => $e->getMessage()], 500);
  }
}

if ($method === 'POST') {
  $payload = pc_read_body();
  $postAction = (string)($payload['action'] ?? '');
  $rawEmail = $payload['email'] ?? ($payload['state']['session']['email'] ?? '');
  $email = strtolower(trim((string)$rawEmail));

  if ($postAction === 'delete_user') {
    if (!pc_is_admin_email($email, $cfg)) {
      pc_json(['ok' => false, 'error' => 'Solo el administrador puede eliminar usuarios'], 403);
    }
    $targetEmail = strtolower(trim((string)($payload['targetEmail'] ?? '')));
    if ($targetEmail === '' || pc_is_admin_email($targetEmail, $cfg)) {
      pc_json(['ok' => false, 'error' => 'No se puede eliminar esta cuenta'], 400);
    }
    try {
      $pdo->beginTransaction();
      $deleted = pc_delete_user_by_email($pdo, $targetEmail);
      $pdo->commit();
      pc_json(['ok' => true, 'deleted' => $deleted, 'targetEmail' => $targetEmail]);
    } catch (Throwable $e) {
      if ($pdo->inTransaction()) $pdo->rollBack();
      pc_json(['ok' => false, 'error' => $e->getMessage()], 500);
    }
  }

  if ($postAction === 'purge_demo') {
    if (!pc_is_admin_email($email, $cfg)) {
      pc_json(['ok' => false, 'error' => 'Solo el administrador puede limpiar datos de prueba'], 403);
    }
    pc_purge_legacy_demo_rows($pdo);
    pc_json(['ok' => true, 'purged' => true]);
  }

  if ($postAction === 'submit_feedback') {
    $utility = max(1, min(5, (int)($payload['utility'] ?? 5)));
    $ease    = max(1, min(5, (int)($payload['ease'] ?? 5)));
    $comment = trim((string)($payload['comment'] ?? ''));
    $bizName = trim((string)($payload['businessName'] ?? 'Emprendimiento'));
    $bizType = trim((string)($payload['type'] ?? 'Sin definir'));
    $owner   = trim((string)($payload['owner'] ?? 'Usuario'));
    $sendTicket = !empty($payload['sendTicket']);
    $monthsEs = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    $todayEs = date('d') . ' ' . $monthsEs[(int)date('n') - 1] . ' ' . date('Y');

    try {
      $pdo->beginTransaction();
      $raw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'admin_config' LIMIT 1")->fetchColumn();
      $admCfg = ($raw && is_array($dec = json_decode((string)$raw, true))) ? $dec : [];
      $admCfg['validationFeedback'] = is_array($admCfg['validationFeedback'] ?? null) ? $admCfg['validationFeedback'] : [];
      array_unshift($admCfg['validationFeedback'], [
        'id'           => 'VAL-' . time() . '-' . random_int(10, 99),
        'email'        => $email,
        'businessName' => mb_substr($bizName, 0, 140),
        'type'         => mb_substr($bizType, 0, 80),
        'utility'      => $utility,
        'ease'         => $ease,
        'comment'      => mb_substr($comment, 0, 800),
        'date'         => $todayEs
      ]);
      if ($sendTicket) {
        $admCfg['supportTickets'] = is_array($admCfg['supportTickets'] ?? null) ? $admCfg['supportTickets'] : [];
        array_unshift($admCfg['supportTickets'], [
          'id'           => 'TCK-' . random_int(210, 999),
          'businessName' => mb_substr($bizName, 0, 140),
          'owner'        => mb_substr($owner, 0, 120),
          'category'     => 'Validación / Consulta',
          'subject'      => mb_substr($comment ?: 'Consulta desde plataforma', 0, 60),
          'message'      => mb_substr($comment ?: "Valoración: {$utility}/5 utilidad, {$ease}/5 facilidad", 0, 800),
          'date'         => $todayEs,
          'status'       => 'Abierto',
          'reply'        => ''
        ]);
      }
      $stmt = $pdo->prepare('
        INSERT INTO app_settings (setting_key, setting_value_json)
        VALUES (:k, :v)
        ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)
      ');
      $stmt->execute([':k' => 'admin_config', ':v' => json_encode($admCfg, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
      $pdo->commit();
      pc_json(['ok' => true, 'saved' => true]);
    } catch (Throwable $e) {
      if ($pdo->inTransaction()) $pdo->rollBack();
      pc_json(['ok' => false, 'error' => $e->getMessage()], 500);
    }
  }

  $state = isset($payload['state']) && is_array($payload['state']) ? $payload['state'] : null;

  if (!$state || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    pc_json(['connected' => true, 'saved' => false, 'error' => 'Correo o estado inválido'], 400);
  }

  $sess = $state['session'] ?? [];
  $biz  = $state['business'] ?? [];
  $diag = $state['diagnosis'] ?? [];
  $strat = $state['strategy'] ?? [];
  $lines = is_array($state['thematicLines'] ?? null) ? $state['thematicLines'] : [];
  $plans = is_array($state['plans'] ?? null) ? $state['plans'] : [];
  $activePlanId = (string)($state['activePlanId'] ?? '');
  $isAdmin = pc_is_admin_email($email, $cfg);

  try {
    $pdo->beginTransaction();

    // 1. Upsert user
    $role = $isAdmin ? 'admin' : (($sess['role'] ?? 'user') === 'admin' ? 'admin' : 'user');
    $passHash = !empty($sess['password']) ? password_hash((string)$sess['password'], PASSWORD_BCRYPT) : null;
    $userStmt = $pdo->prepare('
      INSERT INTO users (name, email, password_hash, role, auth_provider, email_verified, subscription_plan)
      VALUES (:name, :email, :password_hash, :role, :provider, :verified, :plan)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        role = VALUES(role),
        email_verified = GREATEST(email_verified, VALUES(email_verified)),
        subscription_plan = IF(VALUES(subscription_plan) = "", subscription_plan, VALUES(subscription_plan))
    ');
    $cleanPlan = trim((string)($state['subscription'] ?? ''));
    if ($cleanPlan === '' || $cleanPlan === 'Sin plan') $cleanPlan = $role === 'admin' ? 'Premium' : 'Gratis';
    $userStmt->execute([
      ':name'          => mb_substr((string)($sess['userName'] ?? 'Emprendedora'), 0, 150),
      ':email'         => $email,
      ':password_hash' => $passHash,
      ':role'          => $role,
      ':provider'      => 'google',
      ':verified'      => !empty($sess['emailVerified']) ? 1 : 0,
      ':plan'          => $cleanPlan
    ]);

    $idStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $idStmt->execute([':email' => $email]);
    $userId = (int)$idStmt->fetchColumn();

    // 2. Upsert business
    $social = $biz['socialLinks'] ?? [];
    $bizStmt = $pdo->prepare('
      INSERT INTO businesses (
        user_id, name, type, description, services, location, sector_label, logo_data_url,
        networks_json, social_ig, social_tt, social_fb, social_wa, tones_json,
        audience, audience_need, booking_channel, peak_time, monthly_goal, posts_per_week, preferred_formats_json
      ) VALUES (
        :user_id, :name, :type, :description, :services, :location, :sector_label, :logo_data_url,
        :networks_json, :social_ig, :social_tt, :social_fb, :social_wa, :tones_json,
        :audience, :audience_need, :booking_channel, :peak_time, :monthly_goal, :posts_per_week, :preferred_formats_json
      )
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        type = VALUES(type),
        description = VALUES(description),
        services = VALUES(services),
        location = VALUES(location),
        sector_label = VALUES(sector_label),
        logo_data_url = VALUES(logo_data_url),
        networks_json = VALUES(networks_json),
        social_ig = VALUES(social_ig),
        social_tt = VALUES(social_tt),
        social_fb = VALUES(social_fb),
        social_wa = VALUES(social_wa),
        tones_json = VALUES(tones_json),
        audience = VALUES(audience),
        audience_need = VALUES(audience_need),
        booking_channel = VALUES(booking_channel),
        peak_time = VALUES(peak_time),
        monthly_goal = VALUES(monthly_goal),
        posts_per_week = VALUES(posts_per_week),
        preferred_formats_json = VALUES(preferred_formats_json)
    ');
    $bizStmt->execute([
      ':user_id'                => $userId,
      ':name'                   => mb_substr((string)($biz['name'] ?? ''), 0, 180),
      ':type'                   => mb_substr((string)($biz['type'] ?? ''), 0, 100),
      ':description'            => (string)($biz['description'] ?? ''),
      ':services'               => (string)($biz['services'] ?? ''),
      ':location'               => mb_substr((string)($biz['location'] ?? ''), 0, 160),
      ':sector_label'           => mb_substr((string)($biz['sectorLabel'] ?? 'Belleza'), 0, 80),
      ':logo_data_url'          => (string)($biz['logoDataUrl'] ?? ''),
      ':networks_json'          => json_encode($biz['networks'] ?? [], JSON_UNESCAPED_UNICODE),
      ':social_ig'              => mb_substr((string)($social['instagram'] ?? ''), 0, 180),
      ':social_tt'              => mb_substr((string)($social['tiktok'] ?? ''), 0, 180),
      ':social_fb'              => mb_substr((string)($social['facebook'] ?? ''), 0, 180),
      ':social_wa'              => mb_substr((string)($social['whatsapp'] ?? ''), 0, 80),
      ':tones_json'             => json_encode($biz['tones'] ?? [], JSON_UNESCAPED_UNICODE),
      ':audience'               => mb_substr((string)($biz['audience'] ?? ''), 0, 255),
      ':audience_need'          => (string)($biz['audienceNeed'] ?? ''),
      ':booking_channel'        => mb_substr((string)($biz['bookingChannel'] ?? 'WhatsApp'), 0, 120),
      ':peak_time'              => mb_substr((string)($biz['peakTime'] ?? ''), 0, 120),
      ':monthly_goal'           => mb_substr((string)($biz['monthlyGoal'] ?? ''), 0, 160),
      ':posts_per_week'         => (int)($biz['postsPerWeek'] ?? 2),
      ':preferred_formats_json' => json_encode($biz['preferredFormats'] ?? [], JSON_UNESCAPED_UNICODE)
    ]);

    $bIdStmt = $pdo->prepare('SELECT id FROM businesses WHERE user_id = :user_id LIMIT 1');
    $bIdStmt->execute([':user_id' => $userId]);
    $businessId = (int)$bIdStmt->fetchColumn();

    // 3. Upsert diagnosis
    $diagStmt = $pdo->prepare('
      INSERT INTO diagnoses (
        business_id, caracteristicas_json, publico_json, necesidades_json,
        diferenciadores_json, oportunidades_json, competitors_json, competitor_notes_json, competitor_insights_json
      ) VALUES (
        :business_id, :car, :pub, :nec, :dif, :opo, :comp, :notes, :ins
      )
      ON DUPLICATE KEY UPDATE
        caracteristicas_json = VALUES(caracteristicas_json),
        publico_json = VALUES(publico_json),
        necesidades_json = VALUES(necesidades_json),
        diferenciadores_json = VALUES(diferenciadores_json),
        oportunidades_json = VALUES(oportunidades_json),
        competitors_json = VALUES(competitors_json),
        competitor_notes_json = VALUES(competitor_notes_json),
        competitor_insights_json = VALUES(competitor_insights_json)
    ');
    $diagStmt->execute([
      ':business_id' => $businessId,
      ':car'   => json_encode($diag['caracteristicas'] ?? [], JSON_UNESCAPED_UNICODE),
      ':pub'   => json_encode($diag['publico'] ?? [], JSON_UNESCAPED_UNICODE),
      ':nec'   => json_encode($diag['necesidades'] ?? [], JSON_UNESCAPED_UNICODE),
      ':dif'   => json_encode($diag['diferenciadores'] ?? [], JSON_UNESCAPED_UNICODE),
      ':opo'   => json_encode($diag['oportunidades'] ?? [], JSON_UNESCAPED_UNICODE),
      ':comp'  => json_encode($diag['competitors'] ?? [], JSON_UNESCAPED_UNICODE),
      ':notes' => json_encode($diag['competitorNotes'] ?? [], JSON_UNESCAPED_UNICODE),
      ':ins'   => json_encode($diag['competitorInsights'] ?? [], JSON_UNESCAPED_UNICODE)
    ]);

    // 4. Upsert strategy
    $stratStmt = $pdo->prepare('
      INSERT INTO strategies (business_id, objetivos_json, estrategias_json, pilares_json, recomendacion)
      VALUES (:business_id, :obj, :est, :pil, :rec)
      ON DUPLICATE KEY UPDATE
        objetivos_json = VALUES(objetivos_json),
        estrategias_json = VALUES(estrategias_json),
        pilares_json = VALUES(pilares_json),
        recomendacion = VALUES(recomendacion)
    ');
    $stratStmt->execute([
      ':business_id' => $businessId,
      ':obj' => json_encode($strat['objetivos'] ?? [], JSON_UNESCAPED_UNICODE),
      ':est' => json_encode($strat['estrategias'] ?? [], JSON_UNESCAPED_UNICODE),
      ':pil' => json_encode($strat['pilares'] ?? [], JSON_UNESCAPED_UNICODE),
      ':rec' => (string)($strat['recomendacion'] ?? '')
    ]);

    // 5. Sync thematic_lines
    $lineStmt = $pdo->prepare('
      INSERT INTO thematic_lines (business_id, line_key, name, description, frequency, objective, active, sort_order)
      VALUES (:business_id, :line_key, :name, :description, :frequency, :objective, :active, :sort_order)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        description = VALUES(description),
        frequency = VALUES(frequency),
        objective = VALUES(objective),
        active = VALUES(active),
        sort_order = VALUES(sort_order)
    ');
    foreach ($lines as $idx => $ln) {
      $lKey = (string)($ln['id'] ?? ('line-' . $idx));
      $lineStmt->execute([
        ':business_id' => $businessId,
        ':line_key'    => mb_substr($lKey, 0, 64),
        ':name'        => mb_substr((string)($ln['name'] ?? 'Línea'), 0, 150),
        ':description' => (string)($ln['desc'] ?? ''),
        ':frequency'   => mb_substr((string)($ln['frequency'] ?? ''), 0, 80),
        ':objective'   => mb_substr((string)($ln['objective'] ?? ''), 0, 160),
        ':active'      => !empty($ln['active']) ? 1 : 0,
        ':sort_order'  => (int)$idx
      ]);
    }

    // 6. Sync plans and posts
    $planStmt = $pdo->prepare('
      INSERT INTO plans (business_id, plan_key, name, month_label, short_month, year, start_offset, days_in_month, today_day, networks_json, status, is_active)
      VALUES (:business_id, :plan_key, :name, :month_label, :short_month, :year, :start_offset, :days_in_month, :today_day, :networks_json, :status, :is_active)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        month_label = VALUES(month_label),
        short_month = VALUES(short_month),
        year = VALUES(year),
        start_offset = VALUES(start_offset),
        days_in_month = VALUES(days_in_month),
        today_day = VALUES(today_day),
        networks_json = VALUES(networks_json),
        status = VALUES(status),
        is_active = VALUES(is_active)
    ');
    $planIdStmt = $pdo->prepare('SELECT id FROM plans WHERE business_id = :business_id AND plan_key = :plan_key LIMIT 1');
    $postStmt = $pdo->prepare('
      INSERT INTO posts (plan_id, post_key, day, weekday, title, format, network, line_name, objective, status, metrics_registered, reach, interactions, views, new_followers, content_json)
      VALUES (:plan_id, :post_key, :day, :weekday, :title, :format, :network, :line_name, :objective, :status, :metrics_registered, :reach, :interactions, :views, :new_followers, :content_json)
      ON DUPLICATE KEY UPDATE
        day = VALUES(day),
        weekday = VALUES(weekday),
        title = VALUES(title),
        format = VALUES(format),
        network = VALUES(network),
        line_name = VALUES(line_name),
        objective = VALUES(objective),
        status = VALUES(status),
        metrics_registered = VALUES(metrics_registered),
        reach = VALUES(reach),
        interactions = VALUES(interactions),
        views = VALUES(views),
        new_followers = VALUES(new_followers),
        content_json = VALUES(content_json)
    ');

    foreach ($plans as $pl) {
      $pKey = (string)($pl['id'] ?? 'plan-dic-2026');
      $planStmt->execute([
        ':business_id'   => $businessId,
        ':plan_key'      => mb_substr($pKey, 0, 64),
        ':name'          => mb_substr((string)($pl['name'] ?? 'Plan mensual'), 0, 150),
        ':month_label'   => mb_substr((string)($pl['monthLabel'] ?? ''), 0, 80),
        ':short_month'   => mb_substr((string)($pl['shortMonth'] ?? ''), 0, 20),
        ':year'          => (int)($pl['year'] ?? 2026),
        ':start_offset'  => (int)($pl['startOffset'] ?? 0),
        ':days_in_month' => (int)($pl['daysInMonth'] ?? 30),
        ':today_day'     => isset($pl['todayDay']) && $pl['todayDay'] !== null ? (int)$pl['todayDay'] : null,
        ':networks_json' => json_encode($pl['networks'] ?? [], JSON_UNESCAPED_UNICODE),
        ':status'        => mb_substr((string)($pl['status'] ?? 'Activo'), 0, 40),
        ':is_active'     => ($pKey === $activePlanId) ? 1 : 0
      ]);
      $planIdStmt->execute([':business_id' => $businessId, ':plan_key' => $pKey]);
      $planRowId = (int)$planIdStmt->fetchColumn();

      $posts = is_array($pl['posts'] ?? null) ? $pl['posts'] : [];
      foreach ($posts as $pIdx => $post) {
        $metrics = $post['metrics'] ?? [];
        $postStmt->execute([
          ':plan_id'            => $planRowId,
          ':post_key'           => mb_substr((string)($post['id'] ?? ('post-' . $pIdx)), 0, 64),
          ':day'                => (int)($post['day'] ?? 1),
          ':weekday'            => mb_substr((string)($post['weekday'] ?? ''), 0, 30),
          ':title'              => mb_substr((string)($post['title'] ?? ''), 0, 255),
          ':format'             => mb_substr((string)($post['format'] ?? 'Post'), 0, 40),
          ':network'            => mb_substr((string)($post['network'] ?? 'Instagram'), 0, 60),
          ':line_name'          => mb_substr((string)($post['line'] ?? ''), 0, 120),
          ':objective'          => mb_substr((string)($post['objective'] ?? ''), 0, 180),
          ':status'             => mb_substr((string)($post['status'] ?? 'Programada'), 0, 40),
          ':metrics_registered' => !empty($post['metricsRegistered']) ? 1 : 0,
          ':reach'              => (int)($metrics['reach'] ?? 0),
          ':interactions'       => (int)($metrics['interactions'] ?? 0),
          ':views'              => (int)($metrics['views'] ?? 0),
          ':new_followers'      => (int)($metrics['newFollowers'] ?? 0),
          ':content_json'       => json_encode($post['content'] ?? new stdClass(), JSON_UNESCAPED_UNICODE)
        ]);
      }
    }

    // 7. Save user snapshot (without plaintext password)
    $snapshotState = $state;
    if (isset($snapshotState['session']) && is_array($snapshotState['session'])) {
      unset($snapshotState['session']['password']);
    }
    $snapSave = $pdo->prepare('
      INSERT INTO user_snapshots (email, state_json)
      VALUES (:email, :state_json)
      ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)
    ');
    $snapSave->execute([
      ':email'      => $email,
      ':state_json' => json_encode($snapshotState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
    ]);

    // 8. Sync global admin tables & plan changes/payments
    $adm = is_array($state['adminData'] ?? null) ? $state['adminData'] : [];
    if ($isAdmin && !empty($adm)) {
      $setStmt = $pdo->prepare('
        INSERT INTO app_settings (setting_key, setting_value_json)
        VALUES (:k, :v)
        ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)
      ');
      if (isset($adm['planPrices'])) {
        $setStmt->execute([':k' => 'plan_prices', ':v' => json_encode($adm['planPrices'], JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['paymentMethods'])) {
        $setStmt->execute([':k' => 'payment_methods', ':v' => json_encode($adm['paymentMethods'], JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['integrations'])) {
        $setStmt->execute([':k' => 'integrations', ':v' => json_encode($adm['integrations'], JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['aiControl'])) {
        $setStmt->execute([':k' => 'ai_control', ':v' => json_encode($adm['aiControl'], JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['payphoneConfig']) && is_array($adm['payphoneConfig'])) {
        $ppIn = $adm['payphoneConfig'];
        $existingTok = '';
        try {
          $exStmt = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'payphone_config' LIMIT 1");
          $exRaw = $exStmt->fetchColumn();
          if ($exRaw) {
            $exArr = json_decode((string)$exRaw, true);
            if (is_array($exArr) && !empty($exArr['token'])) $existingTok = (string)$exArr['token'];
          }
        } catch (Throwable $e) {}
        $newTok = trim((string)($ppIn['tokenInput'] ?? ''));
        $ppSave = [
          'storeId' => trim((string)($ppIn['storeId'] ?? '')),
          'token'   => $newTok !== '' ? $newTok : $existingTok,
          'taxPct'  => max(0.0, min(25.0, (float)($ppIn['taxPct'] ?? 0))),
          'enabled' => isset($ppIn['enabled']) ? (bool)$ppIn['enabled'] : true
        ];
        $setStmt->execute([':k' => 'payphone_config', ':v' => json_encode($ppSave, JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['whatsappConfig']) && is_array($adm['whatsappConfig'])) {
        $waIn = $adm['whatsappConfig'];
        $exWaTok = '';
        $exWaCron = '';
        try {
          $exRaw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'whatsapp_config' LIMIT 1")->fetchColumn();
          if ($exRaw) {
            $exArr = json_decode((string)$exRaw, true);
            if (is_array($exArr)) {
              $exWaTok = (string)($exArr['token'] ?? '');
              $exWaCron = (string)($exArr['cronSecret'] ?? '');
            }
          }
        } catch (Throwable $e) {}
        $newWaTok = trim((string)($waIn['tokenInput'] ?? ''));
        $newWaCron = trim((string)($waIn['cronSecretInput'] ?? ''));
        $finalCron = $newWaCron !== '' ? $newWaCron : ($exWaCron !== '' ? $exWaCron : bin2hex(random_bytes(8)));
        $waSave = [
          'phoneId'      => trim((string)($waIn['phoneId'] ?? '')),
          'wabaId'       => trim((string)($waIn['wabaId'] ?? '')),
          'token'        => $newWaTok !== '' ? $newWaTok : $exWaTok,
          'cronSecret'   => $finalCron,
          'templateName' => trim((string)($waIn['templateName'] ?? 'recordatorio_publicacion')) ?: 'recordatorio_publicacion',
          'templateLang' => trim((string)($waIn['templateLang'] ?? 'es')) ?: 'es',
          'enabled'      => isset($waIn['enabled']) ? (bool)$waIn['enabled'] : true
        ];
        $setStmt->execute([':k' => 'whatsapp_config', ':v' => json_encode($waSave, JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['instagramConfig']) && is_array($adm['instagramConfig'])) {
        $igIn = $adm['instagramConfig'];
        $exIgSec = '';
        try {
          $exRaw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'instagram_config' LIMIT 1")->fetchColumn();
          if ($exRaw) {
            $exArr = json_decode((string)$exRaw, true);
            if (is_array($exArr) && !empty($exArr['appSecret'])) $exIgSec = (string)$exArr['appSecret'];
          }
        } catch (Throwable $e) {}
        $newIgSec = trim((string)($igIn['secretInput'] ?? ''));
        $igSave = [
          'appId'     => trim((string)($igIn['appId'] ?? '')),
          'configId'  => trim((string)($igIn['configId'] ?? '')),
          'appSecret' => $newIgSec !== '' ? $newIgSec : $exIgSec,
          'enabled'   => isset($igIn['enabled']) ? (bool)$igIn['enabled'] : true
        ];
        $setStmt->execute([':k' => 'instagram_config', ':v' => json_encode($igSave, JSON_UNESCAPED_UNICODE)]);
      }
      if (isset($adm['smtpConfig']) && is_array($adm['smtpConfig'])) {
        $smtpIn = $adm['smtpConfig'];
        $exPass = '';
        try {
          $exRaw = $pdo->query("SELECT setting_value_json FROM app_settings WHERE setting_key = 'smtp_config' LIMIT 1")->fetchColumn();
          if ($exRaw) {
            $exArr = json_decode((string)$exRaw, true);
            if (is_array($exArr) && !empty($exArr['pass'])) $exPass = (string)$exArr['pass'];
          }
        } catch (Throwable $e) {}
        $newPass = trim((string)($smtpIn['passInput'] ?? ''));
        $port = (int)($smtpIn['port'] ?? 465);
        if ($port <= 0 || $port > 65535) $port = 465;
        $secure = strtolower(trim((string)($smtpIn['secure'] ?? ($port === 587 ? 'tls' : 'ssl'))));
        if (!in_array($secure, ['ssl', 'tls', 'none'], true)) $secure = ($port === 587 ? 'tls' : 'ssl');
        $smtpSave = [
          'host'      => trim((string)($smtpIn['host'] ?? 'smtp.hostinger.com')),
          'port'      => $port,
          'secure'    => $secure,
          'user'      => trim((string)($smtpIn['user'] ?? '')),
          'pass'      => $newPass !== '' ? $newPass : $exPass,
          'fromEmail' => trim((string)($smtpIn['fromEmail'] ?? '')),
          'fromName'  => trim((string)($smtpIn['fromName'] ?? 'PlanConect')) ?: 'PlanConect',
          'enabled'   => isset($smtpIn['enabled']) ? (bool)$smtpIn['enabled'] : true
        ];
        $setStmt->execute([':k' => 'smtp_config', ':v' => json_encode($smtpSave, JSON_UNESCAPED_UNICODE)]);
      }
      $admCfgKeys = ['plansConfig', 'categories', 'contentPillars', 'seedTrends', 'coupons', 'supportTickets', 'validationFeedback', 'activityLogs', 'aiErrorLogs', 'platformInfo', 'securityPolicy', 'adminEmails'];
      $admCfgPayload = [];
      foreach ($admCfgKeys as $k) {
        if (isset($adm[$k])) $admCfgPayload[$k] = $adm[$k];
      }
      if (!empty($admCfgPayload)) {
        $setStmt->execute([':k' => 'admin_config', ':v' => json_encode($admCfgPayload, JSON_UNESCAPED_UNICODE)]);
      }

      if (is_array($adm['accounts'] ?? null)) {
        $accUpd = $pdo->prepare('UPDATE users SET subscription_plan = :plan, status = :status WHERE email = :email');
        foreach ($adm['accounts'] as $acc) {
          $accEmail = strtolower(trim((string)($acc['email'] ?? '')));
          if ($accEmail === '' || in_array($accEmail, pc_demo_emails(), true)) continue;
          $accUpd->execute([
            ':plan'   => (string)($acc['plan'] ?? 'Gratis'),
            ':status' => (string)($acc['status'] ?? 'Activo'),
            ':email'  => $accEmail
          ]);
        }
      }
    }

    if (is_array($adm['payments'] ?? null)) {
      $payStmt = $pdo->prepare('
        INSERT INTO payments (payment_code, user_id, business_name, plan_name, amount, method, status, payment_date)
        VALUES (:code, :user_id, :biz, :plan, :amount, :method, :status, :pdate)
        ON DUPLICATE KEY UPDATE status = VALUES(status), amount = VALUES(amount), method = VALUES(method)
      ');
      foreach ($adm['payments'] as $p) {
        $pCode = (string)($p['id'] ?? '');
        if ($pCode === '' || in_array($pCode, pc_demo_payment_ids(), true)) continue;
        $payStmt->execute([
          ':code'    => mb_substr($pCode, 0, 40),
          ':user_id' => $userId,
          ':biz'     => mb_substr((string)($p['businessName'] ?? ''), 0, 180),
          ':plan'    => mb_substr((string)($p['plan'] ?? 'Pro'), 0, 40),
          ':amount'  => (float)($p['amount'] ?? 0),
          ':method'  => mb_substr((string)($p['method'] ?? 'Transferencia bancaria'), 0, 80),
          ':status'  => mb_substr((string)($p['status'] ?? 'Pendiente'), 0, 40),
          ':pdate'   => mb_substr((string)($p['date'] ?? ''), 0, 40)
        ]);
      }
    }

    if (is_array($adm['planChanges'] ?? null)) {
      $chgStmt = $pdo->prepare('
        INSERT IGNORE INTO plan_changes (change_code, user_id, business_name, from_plan, to_plan, actor, changed_at)
        VALUES (:code, :user_id, :biz, :from_p, :to_p, :actor, :cdate)
      ');
      foreach ($adm['planChanges'] as $c) {
        $cCode = (string)($c['id'] ?? '');
        if ($cCode === '' || in_array($cCode, pc_demo_change_ids(), true)) continue;
        $chgStmt->execute([
          ':code'    => mb_substr($cCode, 0, 40),
          ':user_id' => $userId,
          ':biz'     => mb_substr((string)($c['businessName'] ?? ''), 0, 180),
          ':from_p'  => mb_substr((string)($c['fromPlan'] ?? ''), 0, 40),
          ':to_p'    => mb_substr((string)($c['toPlan'] ?? ''), 0, 40),
          ':actor'   => mb_substr((string)($c['actor'] ?? ''), 0, 120),
          ':cdate'   => mb_substr((string)($c['date'] ?? ''), 0, 60)
        ]);
      }
    }

    $pdo->commit();
    pc_json(['connected' => true, 'saved' => true, 'db' => 'mysql']);
  } catch (Throwable $e) {
    if ($pdo->inTransaction()) {
      $pdo->rollBack();
    }
    pc_json(['connected' => true, 'saved' => false, 'error' => $e->getMessage()], 500);
  }
}

pc_json(['error' => 'Method not allowed'], 405);

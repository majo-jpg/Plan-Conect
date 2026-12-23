<?php
/**
 * Plantilla de configuración de base de datos MySQL para Hostinger.
 *
 * INSTRUCCIONES:
 * 1. Copia este archivo como "config.php" en la misma carpeta "api/".
 * 2. Coloca los datos de tu base de datos MySQL creada en Hostinger hPanel.
 * 3. No subas "config.php" a repositorios públicos (está protegido en .gitignore).
 */
return [
  'db_host'    => 'localhost',
  'db_name'    => 'u000000000_planconect',
  'db_user'    => 'u000000000_admin',
  'db_pass'    => 'TU_CONTRASENA_MYSQL',
  'db_charset' => 'utf8mb4',
  // Opcional: coloca tu clave de OpenAI o Gemini para generar textos e ideas con IA real desde el servidor.
  // Si quedan vacías, la plataforma usa el motor de plantillas estratégicas sin costo de API.
  'gemini_api_key' => '',
  'openai_api_key' => '',
  // Opcional: credenciales PayPhone Developer (Ecuador) para cobros automáticos en línea.
  // También puedes configurarlas desde PLANConect | ADMIN -> Planes y suscripciones.
  'payphone_token' => '',
  'payphone_store_id' => '',
  // Opcional: WhatsApp Cloud API (Meta) + clave cron para recordatorios automáticos.
  // También puedes configurarlas desde PLANConect | ADMIN -> Seguridad y configuración.
  'whatsapp_phone_id' => '',
  'whatsapp_token' => '',
  'whatsapp_cron_secret' => '',
  // Opcional: Instagram Unified Login / Graph API (Meta) para publicación automática programada.
  'instagram_app_id' => '',
  'instagram_app_secret' => '',
  'instagram_config_id' => '',
  // Opcional: SMTP autenticado (Hostinger correo corporativo / Gmail App Password / Brevo)
  // para que los códigos de verificación lleguen a Bandeja de entrada con firma DKIM/SPF.
  'smtp_host' => '',
  'smtp_port' => 465,
  'smtp_secure' => 'ssl',
  'smtp_user' => '',
  'smtp_pass' => '',
  'smtp_from_email' => '',
  'smtp_from_name' => 'PlanConect',
  'admin_emails' => [
    'mariabarzola977@gmail.com',
    'planconectec@gmail.com',
    'soporte@planconect.com'
  ]
];

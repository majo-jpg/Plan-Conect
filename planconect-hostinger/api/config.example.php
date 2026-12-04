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
  'admin_emails' => [
    'mariaajosebarzola@gmail.com',
    'admin@planconect.ec',
    'maria@planconect.ec'
  ]
];

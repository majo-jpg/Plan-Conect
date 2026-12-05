-- ============================================================================
-- PlanConect - Esquema relacional MySQL / MariaDB para Hostinger
-- Compatible con MySQL 8.0+ y MariaDB 10.4+ (phpMyAdmin Hostinger)
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '-05:00';

-- 1. Usuarios y cuentas (clientes y administradora)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) DEFAULT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'google',
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  subscription_plan VARCHAR(40) NOT NULL DEFAULT 'Gratis',
  status VARCHAR(40) NOT NULL DEFAULT 'Activo',
  renewal_date VARCHAR(40) NOT NULL DEFAULT '—',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Códigos de verificación de correo (6 dígitos)
CREATE TABLE IF NOT EXISTS email_verifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(190) NOT NULL,
  code VARCHAR(16) NOT NULL,
  expires_at DATETIME NOT NULL,
  verified_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ver_email_code (email, code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Perfil de negocio / emprendimiento (incluye logo y redes vinculadas)
CREATE TABLE IF NOT EXISTS businesses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(180) NOT NULL,
  type VARCHAR(100) NOT NULL DEFAULT 'Salón de belleza',
  description TEXT,
  services TEXT,
  location VARCHAR(160) NOT NULL DEFAULT 'Vía a la Costa',
  sector_label VARCHAR(80) NOT NULL DEFAULT 'Belleza',
  logo_data_url MEDIUMTEXT,
  networks_json LONGTEXT,
  social_ig VARCHAR(180) DEFAULT '',
  social_tt VARCHAR(180) DEFAULT '',
  social_fb VARCHAR(180) DEFAULT '',
  social_wa VARCHAR(80) DEFAULT '',
  tones_json LONGTEXT,
  audience VARCHAR(255) DEFAULT '',
  audience_need TEXT,
  booking_channel VARCHAR(120) DEFAULT 'WhatsApp',
  peak_time VARCHAR(120) DEFAULT '',
  monthly_goal VARCHAR(160) DEFAULT '',
  posts_per_week INT NOT NULL DEFAULT 2,
  preferred_formats_json LONGTEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_business_user (user_id),
  CONSTRAINT fk_business_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Diagnóstico del negocio y observaciones de competencia
CREATE TABLE IF NOT EXISTS diagnoses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id BIGINT UNSIGNED NOT NULL,
  caracteristicas_json LONGTEXT,
  publico_json LONGTEXT,
  necesidades_json LONGTEXT,
  diferenciadores_json LONGTEXT,
  oportunidades_json LONGTEXT,
  competitors_json LONGTEXT,
  competitor_notes_json LONGTEXT,
  competitor_insights_json LONGTEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_diagnosis_business (business_id),
  CONSTRAINT fk_diagnosis_business FOREIGN KEY (business_id) REFERENCES businesses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Estrategia y pilares de contenido
CREATE TABLE IF NOT EXISTS strategies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id BIGINT UNSIGNED NOT NULL,
  objetivos_json LONGTEXT,
  estrategias_json LONGTEXT,
  pilares_json LONGTEXT,
  recomendacion TEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_strategy_business (business_id),
  CONSTRAINT fk_strategy_business FOREIGN KEY (business_id) REFERENCES businesses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Líneas temáticas por negocio
CREATE TABLE IF NOT EXISTS thematic_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id BIGINT UNSIGNED NOT NULL,
  line_key VARCHAR(64) NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  frequency VARCHAR(80) DEFAULT '',
  objective VARCHAR(160) DEFAULT '',
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_line_business_key (business_id, line_key),
  CONSTRAINT fk_line_business FOREIGN KEY (business_id) REFERENCES businesses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Planes mensuales (ej. Plan de diciembre 2026)
CREATE TABLE IF NOT EXISTS plans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  business_id BIGINT UNSIGNED NOT NULL,
  plan_key VARCHAR(64) NOT NULL,
  name VARCHAR(150) NOT NULL,
  month_label VARCHAR(80) NOT NULL,
  short_month VARCHAR(20) NOT NULL,
  year INT NOT NULL,
  start_offset INT NOT NULL DEFAULT 0,
  days_in_month INT NOT NULL DEFAULT 30,
  today_day INT DEFAULT NULL,
  networks_json LONGTEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'Activo',
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_plan_business_key (business_id, plan_key),
  CONSTRAINT fk_plan_business FOREIGN KEY (business_id) REFERENCES businesses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Publicaciones del calendario editorial y métricas de seguimiento
CREATE TABLE IF NOT EXISTS posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  plan_id BIGINT UNSIGNED NOT NULL,
  post_key VARCHAR(64) NOT NULL,
  day INT NOT NULL,
  weekday VARCHAR(30) NOT NULL,
  title VARCHAR(255) NOT NULL,
  format VARCHAR(40) NOT NULL,
  network VARCHAR(60) NOT NULL,
  line_name VARCHAR(120) DEFAULT '',
  objective VARCHAR(180) DEFAULT '',
  status VARCHAR(40) NOT NULL DEFAULT 'Programada',
  metrics_registered TINYINT(1) NOT NULL DEFAULT 0,
  reach INT NOT NULL DEFAULT 0,
  interactions INT NOT NULL DEFAULT 0,
  views INT NOT NULL DEFAULT 0,
  new_followers INT NOT NULL DEFAULT 0,
  content_json LONGTEXT,
  PRIMARY KEY (id),
  UNIQUE KEY uq_post_plan_key (plan_id, post_key),
  CONSTRAINT fk_post_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Pagos y cobros de suscripciones (Panel Administradora)
CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_code VARCHAR(40) NOT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  business_name VARCHAR(180) NOT NULL,
  plan_name VARCHAR(40) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  method VARCHAR(80) NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pendiente',
  payment_date VARCHAR(40) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_code (payment_code),
  CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Historial de cambios de plan (auditoría)
CREATE TABLE IF NOT EXISTS plan_changes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  change_code VARCHAR(40) NOT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  business_name VARCHAR(180) NOT NULL,
  from_plan VARCHAR(40) NOT NULL,
  to_plan VARCHAR(40) NOT NULL,
  actor VARCHAR(120) NOT NULL,
  changed_at VARCHAR(60) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_change_code (change_code),
  CONSTRAINT fk_change_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Configuración global (tarifas, métodos de cobro, integraciones Google/EmailJS)
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(80) NOT NULL,
  setting_value_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Snapshot completo por usuario para sincronización rápida de la app web
CREATE TABLE IF NOT EXISTS user_snapshots (
  email VARCHAR(190) NOT NULL,
  state_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Datos iniciales (Seed)
-- ============================================================================

INSERT IGNORE INTO users (name, email, password_hash, role, auth_provider, email_verified, subscription_plan, status, renewal_date)
VALUES
  ('María José Barzola', 'mariabarzola977@gmail.com', NULL, 'admin', 'google', 1, 'Premium', 'Activo', '—'),
  ('Camila Mendoza', 'camila@salonbrisa.ec', NULL, 'user', 'google', 1, 'Pro', 'Activo', '01 ene 2027'),
  ('Valeria Andrade', 'valeria@spabruma.ec', NULL, 'user', 'google', 1, 'Premium', 'Activo', '15 dic 2026'),
  ('Diego Morales', 'diego@costanorte.ec', NULL, 'user', 'google', 1, 'Básico', 'Activo', '10 dic 2026'),
  ('Sofía Cevallos', 'sofia@atelierunas.ec', NULL, 'user', 'google', 1, 'Pro', 'Pendiente de pago', '03 dic 2026'),
  ('Paula Viteri', 'paula@esteticaaura.ec', NULL, 'user', 'google', 1, 'Gratis', 'Activo', '—');

INSERT IGNORE INTO businesses (user_id, name, type, description, services, location, sector_label, networks_json, social_ig, social_tt, social_fb, social_wa, tones_json, audience, booking_channel)
SELECT id, 'Salón Brisa', 'Salón de belleza', 'Salón de belleza familiar especializado en corte, coloración y cuidado capilar en Vía a la Costa.', 'Corte, color, tratamientos capilares, peinados', 'Vía a la Costa', 'Belleza', '["Instagram","TikTok","WhatsApp Business"]', '@salonbrisa.ec', '@salonbrisa.ec', 'Salón Brisa Vía a la Costa', '+593990000000', '["Cercano","Profesional"]', 'Mujeres y familias de la zona', 'WhatsApp'
FROM users WHERE email = 'camila@salonbrisa.ec';

INSERT IGNORE INTO businesses (user_id, name, type, location, sector_label)
SELECT id, 'Spa Bruma Costa', 'Spa', 'Vía a la Costa', 'Belleza' FROM users WHERE email = 'valeria@spabruma.ec';

INSERT IGNORE INTO businesses (user_id, name, type, location, sector_label)
SELECT id, 'Barbería Costa Norte', 'Barbería', 'Vía a la Costa', 'Belleza' FROM users WHERE email = 'diego@costanorte.ec';

INSERT IGNORE INTO businesses (user_id, name, type, location, sector_label)
SELECT id, 'Atelier Uñas Studio', 'Uñas y estética', 'Vía a la Costa', 'Belleza' FROM users WHERE email = 'sofia@atelierunas.ec';

INSERT IGNORE INTO businesses (user_id, name, type, location, sector_label)
SELECT id, 'Estética Aura', 'Spa', 'Vía a la Costa', 'Belleza' FROM users WHERE email = 'paula@esteticaaura.ec';

INSERT IGNORE INTO payments (payment_code, user_id, business_name, plan_name, amount, method, status, payment_date)
VALUES
  ('PAY-1041', (SELECT id FROM users WHERE email = 'sofia@atelierunas.ec' LIMIT 1), 'Atelier Uñas Studio', 'Pro', 10.00, 'Transferencia bancaria', 'Pendiente', '03 dic 2026'),
  ('PAY-1040', (SELECT id FROM users WHERE email = 'camila@salonbrisa.ec' LIMIT 1), 'Salón Brisa', 'Pro', 10.00, 'Deuna / PayPhone', 'Pagado', '01 dic 2026'),
  ('PAY-1039', (SELECT id FROM users WHERE email = 'valeria@spabruma.ec' LIMIT 1), 'Spa Bruma Costa', 'Premium', 20.00, 'Tarjeta', 'Pagado', '28 nov 2026'),
  ('PAY-1038', (SELECT id FROM users WHERE email = 'diego@costanorte.ec' LIMIT 1), 'Barbería Costa Norte', 'Básico', 5.00, 'Transferencia bancaria', 'Pagado', '25 nov 2026'),
  ('PAY-1037', (SELECT id FROM users WHERE email = 'sofia@atelierunas.ec' LIMIT 1), 'Atelier Uñas Studio', 'Pro', 10.00, 'Deuna / PayPhone', 'Vencido', '15 nov 2026');

INSERT IGNORE INTO plan_changes (change_code, user_id, business_name, from_plan, to_plan, actor, changed_at)
VALUES
  ('CHG-302', (SELECT id FROM users WHERE email = 'camila@salonbrisa.ec' LIMIT 1), 'Salón Brisa', 'Básico', 'Pro', 'Cliente (Planes y precios)', '01 dic 2026 · 09:40'),
  ('CHG-301', (SELECT id FROM users WHERE email = 'valeria@spabruma.ec' LIMIT 1), 'Spa Bruma Costa', 'Pro', 'Premium', 'Administradora', '28 nov 2026 · 16:15'),
  ('CHG-300', (SELECT id FROM users WHERE email = 'diego@costanorte.ec' LIMIT 1), 'Barbería Costa Norte', 'Gratis', 'Básico', 'Cliente (Planes y precios)', '18 nov 2026 · 11:20');

INSERT IGNORE INTO app_settings (setting_key, setting_value_json)
VALUES
  ('plan_prices', '{"Gratis":0,"Básico":5,"Pro":10,"Premium":20}'),
  ('payment_methods', '["Transferencia bancaria","Deuna / PayPhone","Tarjeta"]'),
  ('integrations', '{"googleClientId":"735688124807-gs8eh2hhp3ajg41j12fp0jknnh9jgif3.apps.googleusercontent.com","emailjsServiceId":"","emailjsTemplateId":"","emailjsPublicKey":"","fromEmail":"no-reply@planconnect.com"}');

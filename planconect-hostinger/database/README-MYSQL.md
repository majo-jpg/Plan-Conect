# Conexión de Base de Datos MySQL en Hostinger (PlanConect)

1. **Crear la base de datos en Hostinger hPanel**
   - Entra a **Bases de datos -> Gestión** en Hostinger.
   - Crea una base de datos MySQL y un usuario con contraseña. Anota:
     - Nombre de la base de datos (`uXXXXXXXXX_planconect`)
     - Usuario (`uXXXXXXXXX_admin`)
     - Contraseña

2. **Importar las tablas iniciales**
   - Abre **phpMyAdmin** desde Hostinger para esa base de datos.
   - Ve a la pestaña **Importar**, selecciona el archivo `database/schema.sql` y haz clic en **Importar**.
   - Se crearán 12 tablas relacionales (`users`, `email_verifications`, `businesses`, `diagnoses`, `strategies`, `thematic_lines`, `plans`, `posts`, `payments`, `plan_changes`, `app_settings`, `user_snapshots`) con los datos iniciales y tu usuario administradora (`mariaajosebarzola@gmail.com`).

3. **Configurar credenciales en el servidor**
   - En el **Administrador de archivos** de Hostinger (dentro de `public_html/api/`), copia `config.example.php` como `config.php`.
   - Edita `api/config.php` y reemplaza `db_name`, `db_user` y `db_pass` con los valores reales de Hostinger.
   - *(Seguridad)* El archivo `.htaccess` ya bloquea descargas públicas de `.sql` y `config.php`, y `.gitignore` evita subir `api/config.php` a GitHub.

4. **Verificar conexión**
   - Entra a tu dominio con tu cuenta de administradora (`mariaajosebarzola@gmail.com`), abre **Administración -> Precios y cobro** y pulsa **Probar conexión BD**. Debe mostrar **"MySQL conectado y tablas listas"**.

# Sistema de Gestión de Citas Médicas — integración web
**GA8-220501096-AA1-EV01** · Richard Medina · ADSO · ficha 3186644 · SENA

Proyecto integrado de AA4-EV03 (React) y AA5-EV03 (API Express). El cliente compilado se sirve desde el mismo servidor que la API. Se incorpora persistencia relacional SQLite y la agenda y seguimiento de medicamentos para médicos.

## Ejecución (Windows, PowerShell en VS Code)
Requiere Node.js 22.13 o superior compatible con Vite 8 (se recomienda Node 24), npm y Git.
Desde esta carpeta, que contiene package.json:
```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd start
```
Abrir http://127.0.0.1:3003. Mantener la terminal abierta.
Para desarrollo, usar `npm.cmd run dev` en vez de start. El servidor usa Vite en modo middleware.
La carpeta dist contiene el cliente compilado. El servidor JavaScript ejecuta directamente en Node.
Para otro puerto o archivo de base de datos, antes de arrancar:
```powershell
$env:PORT="3003"
$env:DB_PATH="datos/sistema.sqlite"
```
SQLite crea las tablas automáticamente con server/esquema.sql y carga datos ficticios cuando la base está vacía. No hace falta instalar un motor externo. No se versiona datos/, ni node_modules/ ni .env. No borrar la base salvo que se quiera reiniciar la demostración.

## Accesos ficticios
| Rol | Correo | Clave |
|---|---|---|
| Paciente | demo@correo.com | Demo1234 |
| Médico autorizado | medico@correo.com | Medico1234 |
| Otro médico | medico2@correo.com | Medico1234 |

El registro público crea pacientes; el catálogo de cuatro médicos tiene dos cuentas demostrativas. Un médico consulta medicamentos del paciente autorizado o vinculado por una cita confirmada. Si se cancela una cita, esa relación deja de autorizar, salvo autorización explícita u otra cita confirmada. No existe conexión con una farmacia real.

## Estructura
- src/: presentación React, componentes y cliente HTTP.
- server/: rutas de Express, autenticación, lógica de citas, repositorio y esquema SQL.
- test/: pruebas unitarias y HTTP con bases temporales.
- dist/: archivos compilados del cliente web.
- docs/: arquitectura, requisitos, endpoints y ambientes.
- PRUEBAS.md: resultados de verificación.
- ENLACE_REPOSITORIO.txt: URL del repositorio.

## Alcance y seguridad
Uso académico local con datos ficticios. Contraseñas derivadas con scrypt y sal; cookies HttpOnly, SameSite Strict, expiración de una hora; roles comprobados en servidor; parámetros SQL y claves foráneas. Las sesiones terminan al reiniciar el servidor. Antes de un despliegue real se requiere HTTPS, cookies Secure, limitación de intentos, auditoría, gestión de secretos y datos personales, pruebas de carga, política clínica definitiva y revisión de seguridad.
SQLite se eligió para ejecutar y verificar persistencia sin instalar MySQL. La migración al motor MySQL previsto originalmente queda pendiente; no se afirma que fue probada.

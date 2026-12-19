# Verificación de integración
Ejecutada el 18 de diciembre de 2026, Node.js 24.24.0, SQLite integrado en Node y Chromium en ambiente local de desarrollo.
- `npm test`: 15 aprobadas, 0 fallidas (11 HTTP y 4 unidades/persistencia).
- `npm run build`: compilación correcta de React con Vite.
- Recorrido real en Chromium, servidor compilado y base temporal: inicio incorrecto y correcto, registro, confirmación y retorno sin confirmar, agendamiento, reprogramación, conservar antes de cancelar, cancelación, consulta de medicamentos, cierre de sesión, agenda del médico, consulta autorizada y médico sin pacientes autorizados. Sin errores JavaScript ni desbordamiento horizontal en ancho de 390 px.
- La persistencia de datos se comprobó al abrir una segunda instancia con el mismo archivo SQLite, mientras la sesión anterior no se conserva.
- Capturas en docs/capturas; ejecutadas con datos ficticios.
- Pendiente: verificar en el computador del aprendiz y publicar repositorio. No se probó MySQL, despliegue público, ni conexión real a farmacia.

# Documentación de servicios web — GA8-220501096-AA1-EV01

Base URL local: http://127.0.0.1:3003

Formato: JSON UTF-8. POST y PUT con cuerpo deben llevar Content-Type: application/json. Los servicios protegidos esperan la cookie de sesión entregada por POST /api/sesion (citas_demo, HttpOnly, SameSite=Strict; duración de una hora). Un cliente como Postman conserva esta cookie al usar el mismo host. En PowerShell use -SessionVariable al iniciar sesión y -WebSession en las solicitudes posteriores. Las fechas de cita se evalúan en America/Bogota.

## Resumen

| Método | Endpoint | Acceso | Éxito |
| --- | --- | --- | --- |
| GET | /api/estado | Público | 200 |
| POST | /api/registro | Público (crea paciente) | 201 |
| POST | /api/sesion | Público | 200 |
| GET | /api/sesion | Autenticado | 200 |
| DELETE | /api/sesion | Público/idempotente | 204 |
| GET | /api/especialidades | Autenticado | 200 |
| GET | /api/medicos | Autenticado | 200 |
| GET | /api/horarios | Autenticado | 200 |
| GET | /api/citas | Paciente o médico (propias) | 200 |
| GET | /api/citas/:id | Paciente o médico (propia) | 200 |
| POST | /api/citas | Paciente | 201 |
| PUT | /api/citas/:id | Paciente titular | 200 |
| PATCH | /api/citas/:id/cancelar | Paciente titular | 200 |
| GET | /api/medicamentos | Paciente titular | 200 |
| GET | /api/pacientes | Médico | 200 |
| GET | /api/pacientes/:id/medicamentos | Médico autorizado | 200 |

Todas las rutas pueden responder 500 por error interno; las protegidas devuelven 401 si falta la sesión o está vencida y 403 cuando el rol no está permitido. Los errores se devuelven como {"error":"Descripción"}. Los cuerpos JSON malformados generan 400, los superiores a 16 KB 413, los tipos distintos de JSON en POST/PUT que lo requieren 415 y las rutas inexistentes 404.

## 1. Disponibilidad

**GET /api/estado**. Sin parámetros ni cuerpo. Verifica el servicio.
Respuesta 200:
```json
{"servicio":"Sistema de Gestión de Citas Médicas","estado":"Disponible","modo":"Demostración local","version":"1.0.0"}
```

## 2. Registro y autenticación

**POST /api/registro**. Registra un paciente. Cuerpo:
```json
{"nombres":"Persona","apellidos":"Prueba","cedula":"12345678","nacimiento":"2000-01-01","correo":"prueba@example.com","clave":"Ejemplo1234"}
```
Nombres y apellidos: 1-60 caracteres; cédula: texto de 5-15 dígitos; nacimiento: fecha ISO válida no futura; correo: formato válido hasta 120 caracteres; clave: 8-128 caracteres. No permite registrar rol médico. Respuesta 201 de ejemplo:
```json
{"mensaje":"Cuenta creada. Ya puedes iniciar sesión.","usuario":{"id":4,"nombre":"Persona Prueba","correo":"prueba@example.com","rol":"paciente"}}
```
Errores específicos: 400 campos incorrectos; 409 correo o cédula duplicados.

**POST /api/sesion**. Inicia sesión. Cuerpo:
```json
{"correo":"demo@correo.com","clave":"Demo1234"}
```
Respuesta 200 de ejemplo:
```json
{"id":1,"nombre":"Usuario de ejemplo","correo":"demo@correo.com","rol":"paciente"}
```
Para médico también se devuelve idMedico. El servidor envía Set-Cookie para autenticar solicitudes posteriores. Errores: 400 estructura inválida, 401 credenciales incorrectas.

**GET /api/sesion**. Sin cuerpo. Devuelve perfil de la sesión (mismo formato anterior), sin clave ni hash. 200; 401 si no hay sesión válida.

**DELETE /api/sesion**. Sin cuerpo. Invalida la sesión y elimina la cookie. 204 sin cuerpo; es idempotente.

## 3. Especialidades, médicos y horarios

**GET /api/especialidades**. Sin parámetros. Devuelve un arreglo 200:
```json
["Medicina general","Odontología","Pediatría"]
```

**GET /api/medicos**. Parámetro opcional especialidad (texto, p. ej. Pediatría). Devuelve catálogo filtrado, horarios del sistema y fecha mínima.
Ejemplo GET /api/medicos?especialidad=Pediatr%C3%ADa:
```json
{"medicos":[{"id":4,"nombre":"Dr. Andrés Ruiz","especialidad":"Pediatría"}],"horarios":["08:00","09:00","10:00","14:00","15:00"],"fechaMinima":"2026-12-18"}
```
200 (puede no haber coincidencias); 400 filtro no textual. fechaMinima depende del día de ejecución.

**GET /api/horarios?idMedico=1&fecha=2026-12-23**. idMedico entero positivo y fecha ISO no pasada. Devuelve horas libres, sin mostrar citas de otros pacientes. Ejemplo 200:
```json
{"idMedico":1,"fecha":"2026-12-23","disponibles":["08:00","09:00","10:00","14:00","15:00"]}
```
400 identificador o fecha inválidos, 404 médico inexistente. La lista cambia al reservar y cancelar; también excluye horas ocupadas por el propio paciente.

## 4. Gestión de citas

Formato de cita (ejemplo):
```json
{"id":1,"idPaciente":1,"medico":{"id":1,"nombre":"Dra. Ana Pérez","especialidad":"Medicina general"},"fecha":"2026-12-23","hora":"09:00","motivo":"Consulta general","estado":"Confirmada"}
```
El idPaciente proviene de la sesión, no del cliente. Las fechas de los ejemplos se deben sustituir por una fecha futura al realizar pruebas.

**GET /api/citas**. Sin cuerpo. Devuelve un arreglo de citas como el ejemplo, ordenadas por fecha y hora; incluye canceladas. El paciente ve las propias y el médico las de su agenda. 200, arreglo vacío si no hay citas.

**GET /api/citas/:id**. id entero positivo. Devuelve una cita visible para la cuenta (200). 400 identificador inválido, 404 cita inexistente o ajena.

**POST /api/citas**. Agenda una cita. Cuerpo:
```json
{"idMedico":1,"fecha":"2026-12-23","hora":"09:00","motivo":"Consulta general"}
```
idMedico debe existir; fecha y hora futuras en catálogo; motivo opcional de hasta 255 caracteres. 201 con cita confirmada; 400 datos inválidos, 409 horario ocupado por médico o paciente.

**PUT /api/citas/:id**. Reprograma una cita activa del paciente. Cuerpo con los mismos campos (p. ej. hora 10:00, fecha futura). 200 con cita actualizada; 400 datos inválidos, 404 cita activa no encontrada, 409 conflicto.

**PATCH /api/citas/:id/cancelar**. Sin cuerpo. Cancela una cita activa propia sin borrar su historial, liberando la franja. 200 con la cita y estado Cancelada; 400 identificador inválido, 404 cita activa no encontrada.

## 5. Seguimiento de medicamentos y autorización médica

**GET /api/medicamentos**. Sin cuerpo. Consulta del paciente de sus propios medicamentos. Devuelve 200:
```json
[{"id":1,"nombre":"Medicamento A","estado":"Entregado"},{"id":2,"nombre":"Medicamento B","estado":"No reclamado"},{"id":3,"nombre":"Medicamento C","estado":"No hay en bodega"}]
```
Arreglo vacío si no hay registros. 403 para médicos. Los tres estados son los previstos por el proyecto, no una conexión a inventario real.

**GET /api/pacientes**. Sin parámetros. Para el médico lista únicamente los pacientes autorizados: autorización precargada o relación por cita confirmada. Respuesta 200:
```json
[{"id":1,"nombre":"Usuario de ejemplo"}]
```
403 para pacientes.

**GET /api/pacientes/:id/medicamentos**. id del paciente. Solo para médico autorizado; devuelve el arreglo de medicamentos y estados con el mismo formato de GET /api/medicamentos. 200, 400 identificador inválido, 403 rol incorrecto o paciente no autorizado. La autorización no depende de un id de médico proporcionado por el cliente.

## Control de permisos y límites

Las validaciones y los permisos se aplican en servidor, incluso si se cambia manualmente una solicitud. Los datos se conservan en base relacional SQLite de demostración. No se entrega edición de inventario porque el requisito del proyecto es consultar los estados. Para producción se requiere integrar MySQL, políticas de autorización clínica definitivas, HTTPS, límites de intentos, auditoría y gestión de datos personales.

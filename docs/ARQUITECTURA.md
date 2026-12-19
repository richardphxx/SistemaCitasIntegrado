# Diseño e integración
## Requerimientos e historias de usuario
| ID | Historia / criterio de aceptación | Componentes | Prueba |
|---|---|---|---|
| HU01 | Como paciente, quiero crear mi cuenta; solo datos válidos y únicos. | RegistroUsuario, API registro, cuenta | Registro, duplicados |
| HU02 | Como usuario, quiero iniciar y cerrar sesión; bloquear acceso sin credenciales válidas. | InicioSesion, App, sesión, scrypt | Sesión, seguridad |
| HU03 | Como paciente, quiero agendar con especialidad, médico, fecha y hora; sin choques. | ModuloCitas, FormularioCita, ConfirmarCita, ServicioCitas | Catálogo, validaciones, reservas |
| HU04 | Como paciente, quiero consultar mis citas sin acceder a las de otros. | ListaCitas, TarjetaCita, API citas | Aislamiento |
| HU05 | Como paciente, quiero reprogramar una cita activa. | ModuloCitas, ServicioCitas | Ciclo de cita |
| HU06 | Como paciente, quiero cancelar y conservar historial. | ConfirmarCancelacion, ServicioCitas | Ciclo de cita |
| HU07 | Como paciente, quiero conocer los tres estados de medicamentos. | ModuloMedicamentos, TablaMedicamentos | Medicamentos |
| HU08 | Como médico, quiero consultar mi agenda y medicamentos de pacientes autorizados. | AgendaMedica, ConsultaMedica, TablaMedicamentos | Permisos y revocación |
Los identificadores se organizan para esta evidencia a partir de los módulos existentes; no son una transcripción literal de numeración previa.

## Capas y componentes
```mermaid
flowchart TD
    A[Navegador: React + CSS] -->|HTTP JSON mismo origen| B[Express: rutas y sesión]
    B --> C[ServicioCitas: reglas de negocio]
    B --> S[Autenticación y autorización]
    C --> D[RepositorioLocal]
    S --> D
    D --> E[(SQLite: sistema.sqlite)]
```
Patrones aplicados: presentación por componentes reutilizables; capa de servicio para reglas de agenda; repositorio para abstraer datos; middleware para autorización. Dependencias: React y React DOM (presentación), Vite (compilación/desarrollo), Express (HTTP), node:crypto (hash y tokens), node:sqlite (persistencia), node:test (pruebas).

## Paquetes y clases
```mermaid
flowchart LR
    src[src/components + App] --> api[src/api.js]
    api --> app[server/app.js]
    app --> servicio[server/servicio-citas.js]
    app --> auth[server/contrasenas.js]
    servicio --> repo[server/repositorio.js]
    app --> repo
    repo --> sql[server/esquema.sql]
    test[test/] -. verifica .-> app
    test -. verifica .-> servicio
```
```mermaid
classDiagram
    class Cuenta
    class Paciente
    class Medico
    class Especialidad
    class Cita
    class Medicamento
    class ServicioCitas
    class RepositorioLocal
    Cuenta <|-- Paciente
    Cuenta <|-- Medico
    Especialidad "1" -- "0..*" Medico
    Paciente "1" -- "0..*" Cita
    Medico "1" -- "0..*" Cita
    Paciente "1" -- "0..*" Medicamento
    ServicioCitas --> RepositorioLocal
```
Modelo conceptual: los roles se representan mediante la tabla cuenta; médico del catálogo es una entidad independiente. No se usa herencia de JavaScript para Paciente y Médico; se implementan roles y relaciones relacionales. Cada cita tiene fecha, hora, motivo, estado, paciente y médico. El esquema usa claves foráneas e índices únicos parciales para citas activas.

## Navegación
Inicio -> Registro -> Inicio -> Menú (según rol).
Paciente: Menú -> Citas -> Confirmar / Reprogramar / Cancelar -> Citas; Menú -> Medicamentos.
Médico: Menú -> Agenda médica; Menú -> Seguimiento -> Seleccionar paciente.
Ambos: Menú -> Cerrar sesión -> Inicio.

## Método de trabajo y ambientes
Desarrollo incremental: recuperación de módulos previos, integración HTTP, persistencia, interfaz médica, pruebas, compilación y versionamiento. IDE Visual Studio Code; Git para cambios por etapa. En desarrollo, Vite middleware con `npm.cmd run dev`, Express en 127.0.0.1:3003 y SQLite local. En prueba, node:test usa puerto efímero y base temporal; no modifica la base de uso normal. En ejecución compilada, Express sirve dist y API en el mismo origen. Variables PORT y DB_PATH documentadas en README.

import express from "express";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { RepositorioLocal } from "./repositorio.js";
import { generarHash, comprobarHash } from "./contrasenas.js";
import { ServicioCitas, ErrorCita, HORARIOS, fechaValida, fechaHoraLocal } from "./servicio-citas.js";

const COOKIE = "citas_demo";
const HORA_MS = 3600000;

export async function crearAplicacion({ archivo = resolve("datos/sistema.sqlite"), reloj = () => new Date() } = {}) {
    const repo = await RepositorioLocal.abrir(archivo);
    const servicio = new ServicioCitas(repo, reloj);
    const sesiones = new Map();
    const app = express();
    app.disable("x-powered-by");
    app.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
    app.use(express.json({ limit: "16kb" }));

    const error = (res, codigo, mensaje) => res.status(codigo).json({ error: mensaje });
    const perfil = c => ({ id: c.id, nombre: c.nombre, correo: c.correo, rol: c.rol, ...(c.rol === "medico" ? { idMedico: c.idMedico } : {}) });
    function token(req) {
        return (req.headers.cookie || "").split(";").map(c => c.trim())
            .find(c => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
    }
    function autenticar(req, res, next) {
        const clave = token(req);
        const sesion = sesiones.get(clave);
        if (!sesion || sesion.expira <= Date.now()) {
            sesiones.delete(clave);
            return error(res, 401, "Inicia sesión para continuar.");
        }
        req.cuenta = repo.buscarCuentaId(sesion.id);
        if (!req.cuenta) return error(res, 401, "Inicia sesión para continuar.");
        next();
    }
    function rolPermitido(rol) {
        return (req, res, next) => req.cuenta.rol === rol ? next() : error(res, 403, "No tienes autorización para esta operación.");
    }
    function exigirJson(req, res, next) {
        if (!req.is("application/json")) return error(res, 415, "Envía los datos como application/json.");
        next();
    }
    function idValido(valor) {
        if (typeof valor !== "string" && typeof valor !== "number") throw new ErrorCita("Identificador inválido.");
        if (!/^\d+$/.test(String(valor))) throw new ErrorCita("Identificador inválido.");
        const id = Number(valor);
        if (!Number.isSafeInteger(id) || id < 1) throw new ErrorCita("Identificador inválido.");
        return id;
    }

    app.get("/api/estado", (req, res) => res.json({ servicio: "Sistema de Gestión de Citas Médicas", estado: "Disponible", modo: "Demostración local", version: "1.0.0" }));

    // El registro público crea exclusivamente pacientes; no admite elevar privilegios.
    app.post("/api/registro", exigirJson, async (req, res) => {
        const { nombres, apellidos, cedula, nacimiento, correo, clave, rol } = req.body || {};
        const nombreValido = v => typeof v === "string" && v.trim().length > 0 && v.trim().length <= 60;
        if (!nombreValido(nombres) || !nombreValido(apellidos)
            || typeof cedula !== "string" || !/^\d{5,15}$/.test(cedula)
            || !fechaValida(nacimiento) || nacimiento > servicio.obtenerFechaMinima()
            || typeof correo !== "string" || correo.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())
            || typeof clave !== "string" || clave.length < 8 || clave.length > 128
            || (rol !== undefined && rol !== "paciente")) {
            return error(res, 400, "Revisa los campos del registro. Solo se permiten cuentas de paciente.");
        }
        const cuenta = repo.registrarCuenta({
            nombre: nombres.trim() + " " + apellidos.trim(), cedula, nacimiento,
            correo: correo.trim().toLowerCase(), ...await generarHash(clave)
        });
        if (!cuenta) return error(res, 409, "Ya existe una cuenta con ese correo o cédula.");
        res.status(201).json({ mensaje: "Cuenta creada. Ya puedes iniciar sesión.", usuario: perfil(cuenta) });
    });
    app.post("/api/sesion", exigirJson, async (req, res) => {
        const { correo, clave } = req.body || {};
        if (typeof correo !== "string" || correo.length > 120 || typeof clave !== "string" || !clave.length || clave.length > 128) {
            return error(res, 400, "Datos de inicio de sesión inválidos.");
        }
        const cuenta = repo.buscarCuenta(correo.trim().toLowerCase());
        if (!await comprobarHash(clave, cuenta)) return error(res, 401, "El correo o la contraseña no son correctos.");
        sesiones.delete(token(req));
        for (const [id, sesion] of sesiones) if (sesion.expira <= Date.now()) sesiones.delete(id);
        const nueva = randomBytes(32).toString("hex");
        sesiones.set(nueva, { id: cuenta.id, expira: Date.now() + HORA_MS });
        res.cookie(COOKIE, nueva, { httpOnly: true, sameSite: "strict", path: "/", maxAge: HORA_MS });
        res.json(perfil(cuenta));
    });
    app.get("/api/sesion", autenticar, (req, res) => res.json(perfil(req.cuenta)));
    app.delete("/api/sesion", (req, res) => {
        sesiones.delete(token(req));
        res.clearCookie(COOKIE, { httpOnly: true, sameSite: "strict", path: "/" });
        res.status(204).end();
    });

    // El catálogo y sus horarios se conservan compatibles con el front-end anterior.
    app.get("/api/especialidades", autenticar, async (req, res) => {
        const medicos = await servicio.listarMedicos();
        res.json([...new Set(medicos.map(m => m.especialidad))]);
    });
    app.get("/api/medicos", autenticar, async (req, res) => {
        const especialidad = req.query.especialidad;
        if (especialidad !== undefined && typeof especialidad !== "string") return error(res, 400, "Especialidad inválida.");
        const medicos = (await servicio.listarMedicos()).filter(m => !especialidad || m.especialidad === especialidad);
        res.json({ medicos, horarios: HORARIOS, fechaMinima: servicio.obtenerFechaMinima() });
    });
    app.get("/api/horarios", autenticar, async (req, res) => {
        const idMedico = idValido(req.query.idMedico);
        const { fecha } = req.query;
        if (!fechaValida(fecha) || fecha < servicio.obtenerFechaMinima()) return error(res, 400, "Selecciona una fecha válida futura.");
        if (!(await repo.listarMedicos()).some(m => m.id === idMedico)) return error(res, 404, "Médico no encontrado.");
        const citas = await repo.listarCitas();
        const disponibles = HORARIOS.filter(hora => fecha + "T" + hora > fechaHoraLocal(reloj())
            && !citas.some(c => c.fecha === fecha && c.hora === hora && c.estado !== "Cancelada"
                && (c.medico.id === idMedico || (req.cuenta.rol === "paciente" && c.idPaciente === req.cuenta.id))));
        res.json({ idMedico, fecha, disponibles });
    });

    async function citasVisibles(cuenta) {
        if (cuenta.rol === "paciente") return servicio.consultarCitas(cuenta.id);
        return (await repo.listarCitas()).filter(c => c.medico.id === cuenta.idMedico)
            .sort((a,b) => (a.fecha+a.hora).localeCompare(b.fecha+b.hora))
            .map(c => ({...c, paciente: repo.buscarCuentaId(c.idPaciente)?.nombre}));
    }
    app.get("/api/citas", autenticar, async (req, res) => res.json(await citasVisibles(req.cuenta)));
    app.get("/api/citas/:id", autenticar, async (req, res) => {
        const id = idValido(req.params.id);
        const cita = (await citasVisibles(req.cuenta)).find(c => c.id === id);
        if (!cita) return error(res, 404, "Cita no encontrada.");
        res.json(cita);
    });
    // El paciente se obtiene de la sesión y nunca del cuerpo enviado por el cliente.
    app.post("/api/citas", autenticar, rolPermitido("paciente"), exigirJson, async (req, res) => {
        res.status(201).json(await servicio.guardarCita(0, req.cuenta.id, req.body));
    });
    app.put("/api/citas/:id", autenticar, rolPermitido("paciente"), exigirJson, async (req, res) => {
        res.json(await servicio.guardarCita(idValido(req.params.id), req.cuenta.id, req.body));
    });
    app.patch("/api/citas/:id/cancelar", autenticar, rolPermitido("paciente"), async (req, res) => {
        res.json(await servicio.cancelarCita(idValido(req.params.id), req.cuenta.id));
    });

    // Seguimiento informativo: un paciente consulta lo suyo; el médico, solo pacientes autorizados.
    app.get("/api/medicamentos", autenticar, rolPermitido("paciente"), (req, res) => {
        res.json(repo.medicamentosPaciente(req.cuenta.id));
    });
    app.get("/api/pacientes", autenticar, rolPermitido("medico"), (req, res) => {
        res.json(repo.pacientesAutorizados(req.cuenta.idMedico));
    });
    app.get("/api/pacientes/:id/medicamentos", autenticar, rolPermitido("medico"), (req, res) => {
        const id = idValido(req.params.id);
        const paciente = repo.pacientesAutorizados(req.cuenta.idMedico).find(p => p.id === id);
        if (!paciente) return error(res, 403, "No tienes autorización para consultar este paciente.");
        res.json(repo.medicamentosPaciente(id));
    });
    app.use("/api", (req, res) => error(res, 404, "Ruta no encontrada."));
    app.use((e, req, res, next) => {
        if (res.headersSent) return next(e);
        if (e instanceof ErrorCita) return error(res, e.estado, e.message);
        if (e.type === "entity.parse.failed" || e.type === "entity.too.large") return error(res, e.status, "Datos de solicitud inválidos.");
        console.error("Error interno:", e.code || e.name);
        error(res, 500, "No fue posible completar la operación.");
    });
    app.locals.cerrar = () => repo.cerrar();
    return app;
}

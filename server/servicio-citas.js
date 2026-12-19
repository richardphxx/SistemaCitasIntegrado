
const HORARIOS = ["08:00", "09:00", "10:00", "14:00", "15:00"];

class ErrorCita extends Error {
    constructor(mensaje, estado = 400) {
        super(mensaje);
        this.estado = estado;
    }
}

// La fecha de referencia se interpreta en el horario de Colombia.
function fechaHoraLocal(fecha) {
    const partes = new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(fecha);
    const datos = Object.fromEntries(partes.map(p => [p.type, p.value]));
    return datos.year + "-" + datos.month + "-" + datos.day + "T" + datos.hour + ":" + datos.minute;
}

function fechaValida(fecha) {
    if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
    const valor = new Date(fecha + "T00:00:00Z");
    return !Number.isNaN(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

class ServicioCitas {
    constructor(repositorio, reloj = () => new Date()) {
        this.repositorio = repositorio;
        this.reloj = reloj;
        this.turno = Promise.resolve();
    }

    async listarMedicos() {
        return this.repositorio.listarMedicos();
    }

    obtenerFechaMinima() {
        return fechaHoraLocal(this.reloj()).slice(0, 10);
    }

    async consultarCitas(idPaciente) {
        const citas = await this.repositorio.listarCitas();
        return citas.filter(cita => cita.idPaciente === idPaciente)
            .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    }

    async buscarCita(id, idPaciente) {
        const cita = (await this.consultarCitas(idPaciente))
            .find(c => c.id === id && c.estado !== "Cancelada");
        if (!cita) throw new ErrorCita("No se encontró una cita activa.", 404);
        return cita;
    }

    // Serializa el cambio de horario dentro de esta instancia de demostración.
    ejecutarCambio(accion) {
        const tarea = this.turno.then(accion);
        this.turno = tarea.catch(() => {});
        return tarea;
    }

    guardarCita(id, idPaciente, datos) {
        return this.ejecutarCambio(async () => {
            if (id !== 0) await this.buscarCita(id, idPaciente);
            if (!datos || typeof datos !== "object") throw new ErrorCita("Datos de cita inválidos.");
            const { fecha, hora } = datos;
            const idMedico = (typeof datos.idMedico === "number" || (typeof datos.idMedico === "string" && /^\d+$/.test(datos.idMedico))) ? Number(datos.idMedico) : NaN;
            if (datos.motivo !== undefined && typeof datos.motivo !== "string") throw new ErrorCita("El motivo debe ser texto.");
            const motivo = typeof datos.motivo === "string" ? datos.motivo.trim() : "";
            if (!fechaValida(fecha) || !HORARIOS.includes(hora)
                || fecha + "T" + hora <= fechaHoraLocal(this.reloj())) {
                throw new ErrorCita("Selecciona una fecha futura y un horario válido.");
            }
            const medico = (await this.listarMedicos()).find(m => m.id === idMedico);
            if (!medico) throw new ErrorCita("Selecciona un médico válido.");
            if (motivo.length > 255) throw new ErrorCita("El motivo admite hasta 255 caracteres.");
            const citas = await this.repositorio.listarCitas();
            const ocupada = citas.some(c => c.id !== id && c.estado !== "Cancelada"
                && c.fecha === fecha && c.hora === hora
                && (c.medico.id === idMedico || c.idPaciente === idPaciente));
            if (ocupada) throw new ErrorCita("Ya existe una cita en ese horario.", 409);
            return this.repositorio.guardar({
                id, idPaciente, medico, fecha, hora, motivo, estado: "Confirmada"
            });
        });
    }

    cancelarCita(id, idPaciente) {
        return this.ejecutarCambio(async () => {
            const cita = await this.buscarCita(id, idPaciente);
            return this.repositorio.guardar({ ...cita, estado: "Cancelada" });
        });
    }
}

export { ServicioCitas, ErrorCita, HORARIOS, fechaValida, fechaHoraLocal };

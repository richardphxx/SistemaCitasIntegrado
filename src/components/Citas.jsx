import React, { useEffect, useState } from "react";
import { solicitar, fechaMostrada } from "../api.js";
import { BotonAccion, CampoFormulario, MensajeEstado, Volver } from "./Comunes.jsx";

const VACIO = { especialidad: "", idMedico: "", fecha: "", hora: "", motivo: "" };
const opciones = (lista, texto) => [{ valor: "", texto }, ...lista.map(v => ({ valor: v, texto: v }))];

export function FormularioCita({ datos, setDatos, catalogo, editando, onRevisar, onDescartar, error }) {
    const especialidades = [...new Set(catalogo.medicos.map(m => m.especialidad))];
    const medicos = catalogo.medicos.filter(m => m.especialidad === datos.especialidad);
    const campo = nombre => ({ value: datos[nombre], onChange: e => setDatos(d => ({ ...d, [nombre]: e.target.value })) });
    return <div className="tarjeta">
        <h3>{editando ? "Reprogramar cita" : "Agendar una cita"}</h3>
        <form onSubmit={e => { e.preventDefault(); onRevisar(); }}>
            <div className="campos">
                <CampoFormulario etiqueta="Especialidad" required opciones={opciones(especialidades, "Seleccionar especialidad")} value={datos.especialidad} onChange={e => setDatos(d => ({ ...d, especialidad: e.target.value, idMedico: "" }))} />
                <CampoFormulario etiqueta="Médico" required disabled={!datos.especialidad} opciones={[{ valor: "", texto: "Seleccionar médico" }, ...medicos.map(m => ({ valor: String(m.id), texto: m.nombre }))]} {...campo("idMedico")} />
                <CampoFormulario etiqueta="Fecha" required type="date" min={catalogo.fechaMinima} {...campo("fecha")} />
                <CampoFormulario etiqueta="Hora" required opciones={opciones(catalogo.horarios, "Seleccionar horario")} {...campo("hora")} />
                <CampoFormulario etiqueta="Motivo (opcional)" maxLength={255} {...campo("motivo")} placeholder="Motivo de ejemplo" />
            </div>
            <MensajeEstado tipo="error">{error}</MensajeEstado>
            <div className="acciones">
                <BotonAccion type="submit">{editando ? "Revisar cambios" : "Agendar cita"}</BotonAccion>
                {editando && <BotonAccion secundario onClick={onDescartar}>Descartar cambios</BotonAccion>}
            </div>
        </form>
    </div>;
}

export function TarjetaCita({ cita, onEditar, onCancelar }) {
    return <article className="cita">
        <p><strong>{cita.medico.especialidad} — {cita.medico.nombre}</strong></p>
        <p>Fecha: {fechaMostrada(cita.fecha)} | Hora: {cita.hora} | Estado: <strong>{cita.estado}</strong></p>
        {cita.motivo && <p>Motivo: {cita.motivo}</p>}
        {cita.estado !== "Cancelada" && <div className="acciones">
            <BotonAccion secundario onClick={() => onEditar(cita)}>Reprogramar</BotonAccion>
            <BotonAccion secundario onClick={() => onCancelar(cita)}>Cancelar cita</BotonAccion>
        </div>}
    </article>;
}

export function ListaCitas({ citas, onEditar, onCancelar }) {
    return <div className="tarjeta"><h3>Mis citas programadas</h3>
        {citas.length ? citas.map(cita => <TarjetaCita key={cita.id} cita={cita} onEditar={onEditar} onCancelar={onCancelar} />) : <p className="nota">No tienes citas registradas.</p>}
    </div>;
}

export function ConfirmarCita({ datos, medico, editando, onConfirmar, onVolver, cargando, error }) {
    return <section>
        <h2>Confirmar cita</h2>
        <div className="tarjeta confirmacion">
            <h3 className="texto-centro">Revisar los datos de la cita</h3>
            <dl className="detalle">
                <dt>Especialidad:</dt><dd>{datos.especialidad}</dd>
                <dt>Médico:</dt><dd>{medico?.nombre}</dd>
                <dt>Fecha:</dt><dd>{fechaMostrada(datos.fecha)}</dd>
                <dt>Hora:</dt><dd>{datos.hora}</dd>
                {datos.motivo && <><dt>Motivo:</dt><dd>{datos.motivo}</dd></>}
            </dl>
            <MensajeEstado tipo="error">{error}</MensajeEstado>
            <BotonAccion clase="ancho" onClick={onConfirmar} disabled={cargando}>{cargando ? "Guardando..." : editando ? "Confirmar cambios" : "Confirmar y volver a citas"}</BotonAccion>
            <Volver onClick={onVolver} disabled={cargando}>Regresar sin confirmar</Volver>
        </div>
    </section>;
}

export function ConfirmarCancelacion({ cita, onConfirmar, onConservar, cargando, error }) {
    return <section>
        <h2>Cancelar cita</h2>
        <div className="tarjeta confirmacion">
            <h3 className="texto-centro">¿Deseas cancelar la cita?</h3>
            <p className="texto-centro">{cita.medico.especialidad} — {fechaMostrada(cita.fecha)}, {cita.hora}</p>
            <MensajeEstado tipo="error">{error}</MensajeEstado>
            <div className="acciones">
                <BotonAccion onClick={onConfirmar} disabled={cargando}>Confirmar cancelación</BotonAccion>
                <BotonAccion secundario onClick={onConservar} disabled={cargando}>Conservar cita</BotonAccion>
            </div>
        </div>
    </section>;
}

export function ModuloCitas({ onVolver, onSesionVencida }) {
    const [catalogo, setCatalogo] = useState(null);
    const [citas, setCitas] = useState([]);
    const [datos, setDatos] = useState(VACIO);
    const [editando, setEditando] = useState(null);
    const [fase, setFase] = useState("lista");
    const [porCancelar, setPorCancelar] = useState(null);
    const [mensaje, setMensaje] = useState("");
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);

    // Se cargan los datos una vez al entrar al módulo; abortar evita respuestas de vistas desmontadas.
    useEffect(() => {
        const controller = new AbortController();
        Promise.all([solicitar("/medicos", { signal: controller.signal }), solicitar("/citas", { signal: controller.signal })])
            .then(([cat, lista]) => { setCatalogo(cat); setCitas(lista); })
            .catch(e => { if (e.name !== "AbortError") { if (e.status === 401) onSesionVencida(); else setError(e.message); } });
        return () => controller.abort();
    }, [onSesionVencida]);

    function reiniciar() { setDatos(VACIO); setEditando(null); setError(""); }
    function volverLista() { setFase("lista"); setError(""); }
    function editar(cita) {
        setEditando(cita.id); setDatos({ especialidad: cita.medico.especialidad, idMedico: String(cita.medico.id), fecha: cita.fecha, hora: cita.hora, motivo: cita.motivo });
        setMensaje(""); setError(""); window.scrollTo(0, 0);
    }
    function revisar() {
        setMensaje(""); setError("");
        if (!catalogo.medicos.some(m => m.id === Number(datos.idMedico) && m.especialidad === datos.especialidad) || datos.fecha < catalogo.fechaMinima) {
            setError("Selecciona un médico y una fecha válidos."); return;
        }
        setFase("confirmar");
    }
    function cancelar(cita) { setPorCancelar(cita); setMensaje(""); setError(""); setFase("cancelar"); }
    // La respuesta del servidor es la fuente de verdad. Conservamos las citas canceladas.
    async function ejecutar(esCancelacion) {
        if (cargando) return;
        setCargando(true); setError("");
        try {
            const cita = esCancelacion
                ? await solicitar(`/citas/${porCancelar.id}/cancelar`, { method: "PATCH" })
                : await solicitar(editando ? `/citas/${editando}` : "/citas", { method: editando ? "PUT" : "POST", body: { idMedico: Number(datos.idMedico), fecha: datos.fecha, hora: datos.hora, motivo: datos.motivo } });
            setCitas(lista => [...lista.filter(c => c.id !== cita.id), cita].sort((a,b) => (a.fecha+a.hora).localeCompare(b.fecha+b.hora)));
            setMensaje(esCancelacion ? "Cita cancelada correctamente." : editando ? "Cita reprogramada correctamente." : "Cita agendada correctamente.");
            reiniciar(); setPorCancelar(null); setFase("lista");
        } catch (e) { if (e.status === 401) onSesionVencida(); else setError(e.message); }
        finally { setCargando(false); }
    }
    if (!catalogo) return <section><h2>Gestión de citas médicas</h2><MensajeEstado tipo={error ? "error" : "carga"}>{error || "Cargando citas..."}</MensajeEstado><Volver onClick={onVolver} /></section>;
    if (fase === "confirmar") return <ConfirmarCita datos={datos} medico={catalogo.medicos.find(m => m.id === Number(datos.idMedico))} editando={editando} onConfirmar={() => ejecutar(false)} onVolver={volverLista} cargando={cargando} error={error} />;
    if (fase === "cancelar") return <ConfirmarCancelacion cita={porCancelar} onConfirmar={() => ejecutar(true)} onConservar={volverLista} cargando={cargando} error={error} />;
    return <section>
        <h2>Gestión de citas médicas</h2>
        <MensajeEstado>{mensaje}</MensajeEstado>
        <FormularioCita datos={datos} setDatos={setDatos} catalogo={catalogo} editando={editando} onRevisar={revisar} onDescartar={reiniciar} error={error} />
        <ListaCitas citas={citas} onEditar={editar} onCancelar={cancelar} />
        <Volver onClick={onVolver} />
    </section>;
}

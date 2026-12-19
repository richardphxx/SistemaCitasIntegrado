import React, { useEffect, useState } from "react";
import { solicitar, fechaMostrada } from "../api.js";
import { CampoFormulario, MensajeEstado, Volver } from "./Comunes.jsx";
import { TablaMedicamentos } from "./Medicamentos.jsx";

// El servidor filtra por médico autenticado; la interfaz solo representa el resultado.
export function AgendaMedica({ onVolver, onSesionVencida }) {
    const [citas, setCitas] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        solicitar("/citas", {signal:controller.signal}).then(setCitas).catch(e => {
            if (e.name !== "AbortError") { if (e.status === 401) onSesionVencida(); else setError(e.message); }
        });
        return () => controller.abort();
    }, [onSesionVencida]);
    return <section><h2>Agenda médica</h2><div className="tarjeta">
        <MensajeEstado tipo="error">{error}</MensajeEstado>
        {citas === null ? !error && <p>Cargando agenda...</p> : citas.length ? citas.map(c => <article className="cita" key={c.id}>
            <p><strong>{c.paciente}</strong></p><p>Fecha: {fechaMostrada(c.fecha)} | Hora: {c.hora} | Estado: {c.estado}</p>
            {c.motivo && <p>Motivo: {c.motivo}</p>}
        </article>) : <p>No tienes citas registradas.</p>}
    </div><Volver onClick={onVolver}/></section>;
}

export function ConsultaMedica({ onVolver, onSesionVencida }) {
    const [pacientes,setPacientes] = useState(null);
    const [id,setId] = useState("");
    const [medicamentos,setMedicamentos] = useState(null);
    const [error,setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        solicitar("/pacientes",{signal:controller.signal}).then(setPacientes).catch(e=>{
            if(e.name!=="AbortError"){if(e.status===401)onSesionVencida();else setError(e.message);}
        });
        return ()=>controller.abort();
    },[onSesionVencida]);
    useEffect(() => {
        if(!id)return;
        const controller = new AbortController();
        solicitar("/pacientes/"+id+"/medicamentos",{signal:controller.signal}).then(setMedicamentos).catch(e=>{
            if(e.name!=="AbortError"){if(e.status===401)onSesionVencida();else setError(e.message);}
        });
        return ()=>controller.abort();
    },[id,onSesionVencida]);
    return <section><h2>Seguimiento de medicamentos</h2><p className="subtitulo">Consulta de pacientes autorizados</p>
        <div className="tarjeta">
            <MensajeEstado tipo="error">{error}</MensajeEstado>
            {pacientes===null ? !error && <p>Cargando pacientes...</p> : pacientes.length ?
                <CampoFormulario etiqueta="Paciente" opciones={[{valor:"",texto:"Seleccionar paciente"},...pacientes.map(p=>({valor:String(p.id),texto:p.nombre}))]}
                    value={id} onChange={e=>{setMedicamentos(null);setError("");setId(e.target.value);}}/> : <p>No tienes pacientes autorizados.</p>}
            {id && (medicamentos===null ? !error && <p>Cargando medicamentos...</p> : medicamentos.length ? <TablaMedicamentos medicamentos={medicamentos}/> : <p>El paciente no tiene medicamentos registrados.</p>)}
            <p className="nota">Datos de demostración. No corresponde a una farmacia real.</p>
        </div><Volver onClick={onVolver}/></section>;
}

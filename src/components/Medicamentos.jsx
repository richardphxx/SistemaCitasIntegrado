import React, { useEffect, useState } from "react";
import { solicitar } from "../api.js";
import { MensajeEstado, Volver } from "./Comunes.jsx";

export function EstadoEntrega({ estado }) {
    const clases = { "Entregado": "entregado", "No reclamado": "pendiente", "No hay en bodega": "bodega" };
    return <span className={`estado ${clases[estado] || ""}`}>{estado}</span>;
}
export function TablaMedicamentos({ medicamentos }) {
    return <div className="tabla-contenedor"><table>
        <thead><tr><th scope="col">Medicamento</th><th scope="col">Estado de entrega</th></tr></thead>
        <tbody>{medicamentos.map(m => <tr key={m.id}><td>{m.nombre}</td><td><EstadoEntrega estado={m.estado} /></td></tr>)}</tbody>
    </table></div>;
}
export function ModuloMedicamentos({ usuario, onVolver, onSesionVencida }) {
    const [medicamentos, setMedicamentos] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        solicitar("/medicamentos", { signal: controller.signal }).then(setMedicamentos).catch(e => {
            if (e.name !== "AbortError") { if (e.status === 401) onSesionVencida(); else setError(e.message); }
        });
        return () => controller.abort();
    }, [onSesionVencida]);
    return <section>
        <h2>Seguimiento de medicamentos</h2>
        <p className="subtitulo">Vista de consulta para paciente. Datos ilustrativos.</p>
        <div className="tarjeta">
            <h3>Paciente: {usuario.nombre}</h3>
            {medicamentos === null ? <MensajeEstado tipo={error ? "error" : "carga"}>{error || "Cargando medicamentos..."}</MensajeEstado> :
                medicamentos.length ? <TablaMedicamentos medicamentos={medicamentos} /> : <p>No tienes medicamentos registrados.</p>}
            <p className="nota">Datos de demostración. No corresponde a una farmacia real.</p>
        </div>
        <Volver onClick={onVolver} />
    </section>;
}

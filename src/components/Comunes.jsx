import React, { useId } from "react";

export function Encabezado() {
    return <header className="encabezado"><h1>Sistema de Gestión de Citas Médicas</h1></header>;
}
export function PiePagina() {
    return <footer>Sistema de Gestión de Citas Médicas</footer>;
}
export function BotonAccion({ children, secundario = false, clase = "", type = "button", ...props }) {
    return <button type={type} className={`boton ${secundario ? "secundario" : ""} ${clase}`} {...props}>{children}</button>;
}
// La etiqueta siempre queda asociada al control, incluso si se reutiliza el componente.
export function CampoFormulario({ etiqueta, opciones, error, ...props }) {
    const id = useId();
    return <div>
        <label htmlFor={id}>{etiqueta}</label>
        {opciones ? <select id={id} aria-describedby={error ? id + "-error" : undefined} {...props}>
            {opciones.map(opcion => <option key={opcion.valor} value={opcion.valor}>{opcion.texto}</option>)}
        </select> : <input id={id} aria-describedby={error ? id + "-error" : undefined} {...props} />}
        {error && <p id={id + "-error"} className="error">{error}</p>}
    </div>;
}
export function MensajeEstado({ tipo = "aviso", children }) {
    if (!children) return null;
    return <p className={tipo === "error" ? "error" : tipo === "carga" ? "nota" : "aviso"} role={tipo === "error" ? "alert" : "status"}>{children}</p>;
}
export function Volver({ onClick, disabled = false, children = "Volver al menú" }) {
    return <p className="enlace-centro"><button className="enlace" type="button" disabled={disabled} onClick={onClick}>{children}</button></p>;
}

import React, { useState } from "react";
import { solicitar } from "../api.js";
import { BotonAccion, CampoFormulario, MensajeEstado, Volver } from "./Comunes.jsx";

export function InicioSesion({ onAcceso, onRegistro, correoInicial, mensaje }) {
    const [correo, setCorreo] = useState(correoInicial || "");
    const [clave, setClave] = useState("");
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);
    async function ingresar(evento) {
        evento.preventDefault();
        setCargando(true);
        setError("");
        try {
            onAcceso(await solicitar("/sesion", { method: "POST", body: { correo, clave } }));
        } catch (e) {
            setError(e.status === 401 ? "El correo o la contraseña no son correctos." : e.message);
            setClave("");
        } finally { setCargando(false); }
    }
    if (error) return <section className="tarjeta acceso">
        <h2>No se pudo iniciar sesión</h2>
        <MensajeEstado tipo="error">{error}</MensajeEstado>
        <p className="texto-centro">Revisa los datos e intenta nuevamente.</p>
        <BotonAccion clase="ancho" onClick={() => setError("")}>Volver a intentar</BotonAccion>
    </section>;
    return <section className="tarjeta acceso">
        <h2>Iniciar sesión</h2>
        <p className="subtitulo">Ingresa tus datos para continuar.</p>
        <MensajeEstado>{mensaje}</MensajeEstado>
        <form onSubmit={ingresar}>
            <CampoFormulario etiqueta="Correo electrónico" type="email" value={correo} onChange={e => setCorreo(e.target.value)} autoComplete="username" required />
            <CampoFormulario etiqueta="Contraseña" type="password" value={clave} onChange={e => setClave(e.target.value)} autoComplete="current-password" required />
            <BotonAccion type="submit" clase="ancho" disabled={cargando}>{cargando ? "Ingresando..." : "Ingresar"}</BotonAccion>
        </form>
        <Volver onClick={onRegistro}>¿No tienes cuenta? Regístrate</Volver>
        <details className="demo"><summary>Acceso de demostración</summary><p>Correo: demo@correo.com<br />Contraseña: Demo1234</p><p>Médico: medico@correo.com<br />Contraseña: Medico1234</p></details>
    </section>;
}

export function RegistroUsuario({ onCreado, onVolver }) {
    const [datos, setDatos] = useState({ nombres: "", apellidos: "", cedula: "", nacimiento: "", correo: "", clave: "" });
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);
    function campo(nombre) {
        return { value: datos[nombre], onChange: e => setDatos(anterior => ({ ...anterior, [nombre]: e.target.value })), required: true };
    }
    async function registrar(evento) {
        evento.preventDefault();
        setCargando(true); setError("");
        try {
            const respuesta = await solicitar("/registro", { method: "POST", body: datos });
            onCreado(datos.correo, respuesta.mensaje);
        } catch (e) { setError(e.message); }
        finally { setCargando(false); }
    }
    return <section>
        <h2>Registro de usuario</h2>
        <div className="tarjeta">
            <form onSubmit={registrar}>
                <div className="campos">
                    <CampoFormulario etiqueta="Nombres" maxLength={60} autoComplete="given-name" {...campo("nombres")} />
                    <CampoFormulario etiqueta="Apellidos" maxLength={60} autoComplete="family-name" {...campo("apellidos")} />
                    <CampoFormulario etiqueta="Cédula" inputMode="numeric" pattern="[0-9]{5,15}" {...campo("cedula")} />
                    <CampoFormulario etiqueta="Fecha de nacimiento" type="date" max={new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())} {...campo("nacimiento")} />
                    <CampoFormulario etiqueta="Correo electrónico" type="email" maxLength={120} autoComplete="email" {...campo("correo")} />
                    <CampoFormulario etiqueta="Contraseña (mínimo 8 caracteres)" type="password" minLength={8} maxLength={128} autoComplete="new-password" {...campo("clave")} />
                </div>
                <MensajeEstado tipo="error">{error}</MensajeEstado>
                <p className="nota">Utiliza únicamente datos ficticios. Esta cuenta es de demostración.</p>
                <BotonAccion type="submit" clase="centrado" disabled={cargando}>{cargando ? "Creando..." : "Crear cuenta"}</BotonAccion>
            </form>
            <Volver onClick={onVolver}>¿Ya tienes cuenta? Inicia sesión</Volver>
        </div>
    </section>;
}

export function MenuPrincipal({ usuario, onIr, onSalir, error }) {
    return <section>
        <h2>Menú principal</h2>
        <p className="subtitulo">{usuario.nombre} · {usuario.rol === "medico" ? "Médico" : "Paciente"}</p>
        <MensajeEstado tipo="error">{error}</MensajeEstado>
        <div className="modulos">
            <article className="tarjeta modulo"><h3>{usuario.rol === "medico" ? "Agenda médica" : "Citas médicas"}</h3><p>{usuario.rol === "medico" ? "Consulta tus citas asignadas." : "Agenda y consulta tus citas."}</p><BotonAccion clase="ancho" onClick={() => onIr("citas")}>Ir a citas</BotonAccion></article>
            <article className="tarjeta modulo"><h3>Medicamentos</h3><p>Consulta el estado de entrega.</p><BotonAccion clase="ancho" onClick={() => onIr("medicamentos")}>Ir a medicamentos</BotonAccion></article>
        </div>
        <BotonAccion secundario clase="centrado" onClick={onSalir}>Cerrar sesión</BotonAccion>
    </section>;
}

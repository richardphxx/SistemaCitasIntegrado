import React, { useCallback, useEffect, useState } from "react";
import { solicitar } from "./api.js";
import { Encabezado, PiePagina, MensajeEstado } from "./components/Comunes.jsx";
import { InicioSesion, RegistroUsuario, MenuPrincipal } from "./components/Acceso.jsx";
import { ModuloCitas } from "./components/Citas.jsx";
import { ModuloMedicamentos } from "./components/Medicamentos.jsx";

import { AgendaMedica, ConsultaMedica } from "./components/Medico.jsx";

export default function App() {
    const [usuario, setUsuario] = useState(null);
    const [vista, setVista] = useState("carga");
    const [correo, setCorreo] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [error, setError] = useState("");
    const ir = useCallback(v => { setVista(v); window.scrollTo(0, 0); }, []);
    const sesionVencida = useCallback(() => { setUsuario(null); setMensaje("Inicia sesión para continuar."); ir("inicio"); }, [ir]);

    useEffect(() => {
        const controller = new AbortController();
        solicitar("/sesion", { signal: controller.signal }).then(perfil => { setUsuario(perfil); ir("menu"); })
            .catch(e => { if (e.name !== "AbortError") ir("inicio"); });
        return () => controller.abort();
    }, [ir]);

    function acceso(perfil) { setUsuario(perfil); setMensaje(""); setError(""); ir("menu"); }
    async function salir() {
        setError("");
        try {
            await solicitar("/sesion", { method: "DELETE" });
            setUsuario(null); setCorreo(""); setMensaje(""); ir("inicio");
        } catch (e) { setError(e.message); }
    }
    // Las vistas privadas se montan solo cuando existe una sesión válida; el servidor también verifica permisos.
    let contenido;
    if (vista === "carga") contenido = <MensajeEstado tipo="carga">Cargando aplicación...</MensajeEstado>;
    else if (vista === "registro" && !usuario) contenido = <RegistroUsuario onCreado={(email, aviso) => { setCorreo(email); setMensaje(aviso); ir("inicio"); }} onVolver={() => ir("inicio")} />;
    else if (!usuario) contenido = <InicioSesion correoInicial={correo} mensaje={mensaje} onAcceso={acceso} onRegistro={() => ir("registro")} />;
    else if (usuario.rol === "medico" && vista === "citas") contenido = <AgendaMedica onVolver={() => ir("menu")} onSesionVencida={sesionVencida} />;
    else if (usuario.rol === "medico" && vista === "medicamentos") contenido = <ConsultaMedica onVolver={() => ir("menu")} onSesionVencida={sesionVencida} />;
    else if (vista === "citas") contenido = <ModuloCitas onVolver={() => ir("menu")} onSesionVencida={sesionVencida} />;
    else if (vista === "medicamentos") contenido = <ModuloMedicamentos usuario={usuario} onVolver={() => ir("menu")} onSesionVencida={sesionVencida} />;
    else contenido = <MenuPrincipal usuario={usuario} onIr={ir} onSalir={salir} error={error} />;
    return <div className="contenedor"><Encabezado /><main id="contenido">{contenido}</main><PiePagina /></div>;
}

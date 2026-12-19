// Todas las peticiones se realizan contra el servidor Express del mismo origen.
export async function solicitar(ruta, { method = "GET", body, signal } = {}) {
    const respuesta = await fetch("/api" + ruta, {
        method, signal,
        credentials: "same-origin",
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const datos = respuesta.status === 204 ? null : await respuesta.json();
    if (!respuesta.ok) {
        const error = new Error(datos.error || "No fue posible completar la operación.");
        error.status = respuesta.status;
        throw error;
    }
    return datos;
}

export function fechaMostrada(fecha) {
    return fecha.split("-").reverse().join("/");
}

import express from "express";
import { resolve } from "node:path";
import { crearAplicacion } from "./app.js";
const puerto = Number(process.env.PORT || 3003);
const archivo = resolve(process.env.DB_PATH || "datos/sistema.sqlite");
const app = await crearAplicacion({ archivo });
if (process.argv.includes("--dev")) {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
} else {
    app.use(express.static(resolve("dist")));
}
app.use((req,res) => res.status(404).send("Ruta no encontrada."));
const servidor = app.listen(puerto, "127.0.0.1", () => console.log("Sistema de citas integrado: http://127.0.0.1:" + puerto));
process.on("SIGINT", () => servidor.close(() => { app.locals.cerrar(); process.exit(0); }));

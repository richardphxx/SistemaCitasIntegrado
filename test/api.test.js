import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crearAplicacion } from "../server/app.js";

const reloj = () => new Date("2026-12-18T18:00:00Z");
const paciente = { correo: "demo@correo.com", clave: "Demo1234" };
const medico = { correo: "medico@correo.com", clave: "Medico1234" };
const medico2 = { correo: "medico2@correo.com", clave: "Medico1234" };
const nuevo = { nombres: "Persona", apellidos: "Prueba", cedula: "1234567890", nacimiento: "2000-01-01", correo: "prueba@example.com", clave: "Ejemplo1234" };
const cita = { idMedico: 1, fecha: "2026-12-23", hora: "09:00", motivo: "Consulta general" };

async function entorno(t) {
    const carpeta = await mkdtemp(join(tmpdir(),"citas-api-"));
    const archivo = join(carpeta,"sistema.sqlite");
    const servidores = [];
    const aplicaciones = [];
    t.after(async () => {
        for (const s of servidores) await new Promise(r => s.close(r));
        for (const app of aplicaciones) app.locals.cerrar();
        await rm(carpeta,{recursive:true,force:true});
    });
    async function abrir() {
        const app = await crearAplicacion({ archivo,reloj });
        aplicaciones.push(app);
        const s = app.listen(0,"127.0.0.1");
        await new Promise(r => s.once("listening",r));
        servidores.push(s);
        const base = "http://127.0.0.1:" + s.address().port;
        return async (ruta, method="GET", body, cookie, extra={}) => {
            const r = await fetch(base+ruta, { method, headers:{...(body !== undefined ? {"Content-Type":"application/json"}:{}),...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body),...extra });
            return { status:r.status, data:r.status===204?null:await r.json(), cookie:r.headers.get("set-cookie")?.split(";")[0] };
        };
    }
    return { api:await abrir(), archivo, abrir };
}
async function login(api, datos=paciente) {
    const r = await api("/api/sesion","POST",datos);
    assert.equal(r.status,200);
    return r.cookie;
}
test("Disponibilidad, sesión válida, rechazo y cierre de sesión",async t=>{
    const {api}=await entorno(t);
    assert.equal((await api("/api/estado")).status,200);
    assert.equal((await api("/api/citas")).status,401);
    assert.equal((await api("/api/sesion","POST",{...paciente,clave:"incorrecta"})).status,401);
    const cookie=await login(api);
    assert.equal((await api("/api/sesion","GET",undefined,cookie)).data.rol,"paciente");
    assert.equal((await api("/api/sesion","DELETE",undefined,cookie)).status,204);
    assert.equal((await api("/api/sesion","GET",undefined,cookie)).status,401);
});
test("Registro, duplicados y bloqueo de elevación de rol",async t=>{
    const {api,archivo}=await entorno(t);
    for(const v of [{rol:"medico"},{cedula:"abc"},{nacimiento:"2027-01-01"},{clave:"123"},{correo:"invalido"}]) assert.equal((await api("/api/registro","POST",{...nuevo,...v})).status,400);
    const r=await api("/api/registro","POST",nuevo);
    assert.equal(r.status,201); assert.equal(r.data.usuario.rol,"paciente");
    assert.equal((await api("/api/registro","POST",nuevo)).status,409);
    await login(api,{correo:nuevo.correo,clave:nuevo.clave});
    const texto=await readFile(archivo,"utf8");
    assert.ok(!texto.includes(nuevo.clave)); assert.ok(!texto.includes(paciente.clave));
    assert.ok(!Object.hasOwn(r.data.usuario,"hash"));
});
test("Especialidades, médicos filtrados y horarios disponibles",async t=>{
    const {api}=await entorno(t);
    const cookie=await login(api);
    assert.equal((await api("/api/especialidades","GET",undefined,cookie)).data.length,3);
    assert.equal((await api("/api/medicos?especialidad=Pediatr%C3%ADa","GET",undefined,cookie)).data.medicos[0].id,4);
    assert.ok((await api("/api/horarios?idMedico=1&fecha=2026-12-23","GET",undefined,cookie)).data.disponibles.includes("09:00"));
    const r=await api("/api/citas","POST",cita,cookie); assert.equal(r.status,201);
    assert.ok(!(await api("/api/horarios?idMedico=1&fecha=2026-12-23","GET",undefined,cookie)).data.disponibles.includes("09:00"));
    assert.equal((await api("/api/horarios?idMedico=99&fecha=2026-12-23","GET",undefined,cookie)).status,404);
});
test("Agendar, consultar detalle, reprogramar, cancelar y conservar historial",async t=>{
    const {api}=await entorno(t);
    const cookie=await login(api);
    const r=await api("/api/citas","POST",cita,cookie); assert.equal(r.status,201);
    const id=r.data.id;
    assert.equal((await api("/api/citas/"+id,"GET",undefined,cookie)).data.id,id);
    assert.equal((await api("/api/citas","GET",undefined,cookie)).data.length,1);
    assert.equal((await api("/api/citas/"+id,"PUT",{...cita,hora:"10:00"},cookie)).data.hora,"10:00");
    assert.equal((await api("/api/citas/"+id+"/cancelar","PATCH",undefined,cookie)).data.estado,"Cancelada");
    assert.equal((await api("/api/citas","GET",undefined,cookie)).data[0].estado,"Cancelada");
    assert.equal((await api("/api/citas/"+id,"PUT",cita,cookie)).status,404);
    assert.ok((await api("/api/horarios?idMedico=1&fecha=2026-12-23","GET",undefined,cookie)).data.disponibles.includes("10:00"));
});
test("Rechazo de fechas, médicos, motivos inválidos y dobles reservas",async t=>{
    const {api}=await entorno(t); const cookie=await login(api);
    for(const v of [{fecha:"2026-12-17"},{fecha:"2026-02-30"},{idMedico:999},{idMedico:true},{hora:"11:00"},{motivo:123},{motivo:"x".repeat(256)}]) assert.equal((await api("/api/citas","POST",{...cita,...v},cookie)).status,400);
    const resultados=await Promise.all([api("/api/citas","POST",cita,cookie),api("/api/citas","POST",{...cita,idMedico:2},cookie)]);
    assert.deepEqual(resultados.map(r=>r.status).sort(),[201,409]);
});
test("Aislamiento entre pacientes y limitación de cambios al propio usuario",async t=>{
    const {api}=await entorno(t); const cookie=await login(api);
    const r=await api("/api/citas","POST",cita,cookie); const id=r.data.id;
    await api("/api/registro","POST",nuevo);
    const otra=await login(api,{correo:nuevo.correo,clave:nuevo.clave});
    assert.deepEqual((await api("/api/citas","GET",undefined,otra)).data,[]);
    assert.equal((await api("/api/citas/"+id,"GET",undefined,otra)).status,404);
    assert.equal((await api("/api/citas/"+id,"PUT",cita,otra)).status,404);
    assert.equal((await api("/api/citas/"+id+"/cancelar","PATCH",undefined,otra)).status,404);
    assert.equal((await api("/api/citas","POST",cita,otra)).status,409);
});
test("Medicamentos: tres estados y consulta del paciente titular",async t=>{
    const {api}=await entorno(t); const cookie=await login(api);
    assert.deepEqual((await api("/api/medicamentos","GET",undefined,cookie)).data.map(m=>m.estado),["Entregado","No reclamado","No hay en bodega"]);
    assert.equal((await api("/api/pacientes","GET",undefined,cookie)).status,403);
    await api("/api/registro","POST",nuevo);
    const otra=await login(api,{correo:nuevo.correo,clave:nuevo.clave});
    assert.deepEqual((await api("/api/medicamentos","GET",undefined,otra)).data,[]);
});
test("Médico autorizado: consulta y agenda; otro médico sin acceso",async t=>{
    const {api}=await entorno(t); const d=await login(api,medico); const d2=await login(api,medico2);
    assert.deepEqual((await api("/api/pacientes","GET",undefined,d)).data.map(p=>p.id),[1]);
    assert.equal((await api("/api/pacientes/1/medicamentos","GET",undefined,d)).data.length,3);
    assert.equal((await api("/api/pacientes/1/medicamentos","GET",undefined,d2)).status,403);
    assert.equal((await api("/api/medicamentos","GET",undefined,d)).status,403);
    assert.equal((await api("/api/citas","POST",cita,d)).status,403);
    const p=await login(api); await api("/api/citas","POST",cita,p);
    assert.equal((await api("/api/citas","GET",undefined,d)).data.length,1);
    assert.deepEqual((await api("/api/citas","GET",undefined,d2)).data,[]);
});
test("Autorización por cita confirmada y revocación al cancelarla",async t=>{
    const {api}=await entorno(t); const d=await login(api,medico2); const p=await login(api);
    const creada=await api("/api/citas","POST",{...cita,idMedico:2},p);
    assert.equal(creada.status,201);
    assert.equal((await api("/api/pacientes/1/medicamentos","GET",undefined,d)).status,200);
    await api("/api/citas/"+creada.data.id+"/cancelar","PATCH",undefined,p);
    assert.equal((await api("/api/pacientes/1/medicamentos","GET",undefined,d)).status,403);
});
test("Persistencia de registro y cita en nueva instancia; sesión no persistida",async t=>{
    const {api,abrir}=await entorno(t);
    await api("/api/registro","POST",nuevo);
    const cookie=await login(api,{correo:nuevo.correo,clave:nuevo.clave});
    await api("/api/citas","POST",cita,cookie);
    const nueva=await abrir();
    assert.equal((await nueva("/api/citas","GET",undefined,cookie)).status,401);
    const c=await login(nueva,{correo:nuevo.correo,clave:nuevo.clave});
    assert.equal((await nueva("/api/citas","GET",undefined,c)).data.length,1);
});
test("Errores de JSON, tipo, tamaño, identificador y ruta",async t=>{
    const {api}=await entorno(t); const cookie=await login(api);
    assert.equal((await api("/api/registro","POST",{},{}, {body:"{{"})).status,400);
    assert.equal((await api("/api/registro","POST",{clave:"x".repeat(18000)})).status,413);
    assert.equal((await api("/api/registro","POST",{},undefined,{headers:{"Content-Type":"text/plain"},body:"x"})).status,415);
    assert.equal((await api("/api/citas/abc","GET",undefined,cookie)).status,400);
    assert.equal((await api("/api/no-existe")).status,404);
});

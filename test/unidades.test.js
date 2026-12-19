import test from "node:test";
import assert from "node:assert/strict";
import { ServicioCitas, fechaValida, fechaHoraLocal } from "../server/servicio-citas.js";
import { generarHash, comprobarHash } from "../server/contrasenas.js";
import { RepositorioLocal } from "../server/repositorio.js";
import { fechaMostrada } from "../src/api.js";

test("Unidad: validación de fechas y transformación de presentación", () => {
    assert.equal(fechaValida("2026-02-29"),false);
    assert.equal(fechaValida("2028-02-29"),true);
    assert.equal(fechaHoraLocal(new Date("2026-12-19T02:00:00Z")),"2026-12-18T21:00");
    assert.equal(fechaMostrada("2026-12-23"),"23/12/2026");
});
test("Unidad: contraseña con sal aleatoria y comprobación", async () => {
    const a=await generarHash("Prueba1234"); const b=await generarHash("Prueba1234");
    assert.notEqual(a.sal,b.sal); assert.notEqual(a.hash,b.hash);
    assert.equal(await comprobarHash("Prueba1234",a),true);
    assert.equal(await comprobarHash("mal",a),false);
    assert.equal(await comprobarHash("Prueba1234",undefined),false);
});
test("Unidad: reglas de citas con repositorio simulado", async () => {
    let citas=[];
    const medico={id:1,nombre:"Prueba",especialidad:"General"};
    const repo={listarMedicos:()=>[medico],listarCitas:()=>citas,guardar:c=>{
        const guardada={...c,id:c.id||1}; citas=[guardada]; return guardada;
    }};
    const servicio=new ServicioCitas(repo,()=>new Date("2026-12-18T18:00:00Z"));
    const datos={idMedico:1,fecha:"2026-12-23",hora:"09:00",motivo:"Revisión"};
    await assert.rejects(servicio.guardarCita(0,1,{...datos,fecha:"2026-12-17"}));
    assert.equal((await servicio.guardarCita(0,1,datos)).estado,"Confirmada");
    await assert.rejects(servicio.guardarCita(0,2,datos),{estado:409});
    assert.equal((await servicio.cancelarCita(1,1)).estado,"Cancelada");
});
test("Unidad de persistencia: catálogo, medicamentos y autorización", async t => {
    const repo=await RepositorioLocal.abrir(":memory:"); t.after(()=>repo.cerrar());
    assert.equal((await repo.listarMedicos()).length,4);
    assert.deepEqual(repo.medicamentosPaciente(1).map(m=>m.estado),["Entregado","No reclamado","No hay en bodega"]);
    assert.equal(repo.pacientesAutorizados(1)[0].id,1);
    assert.equal(repo.pacientesAutorizados(2).length,0);
    assert.equal(repo.registrarCuenta({nombre:"Duplicado",cedula:"1000000000",nacimiento:"2000-01-01",correo:"otra@correo.com",sal:"x",hash:"x"}),null);
});

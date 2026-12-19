import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { generarHash } from "./contrasenas.js";
import { ErrorCita } from "./servicio-citas.js";

const consultaMedico = "SELECT m.id,m.nombre,e.nombre especialidad FROM medico m JOIN especialidad e ON e.id=m.id_especialidad";
const consultaCuenta = "SELECT id,rol,nombre,cedula,nacimiento,correo,sal,hash,id_medico idMedico FROM cuenta";

// Repositorio relacional: sus métodos mantienen el contrato de la API anterior.
export class RepositorioLocal {
    constructor(db) { this.db = db; }
    static async abrir(archivo) {
        if (archivo !== ":memory:") mkdirSync(dirname(archivo), { recursive: true });
        const db = new DatabaseSync(archivo);
        try {
            db.exec(readFileSync(new URL("./esquema.sql", import.meta.url), "utf8"));
            if (!db.prepare("SELECT id FROM cuenta LIMIT 1").get()) {
                const paciente = await generarHash("Demo1234");
                const medico = await generarHash("Medico1234");
                const medico2 = await generarHash("Medico1234");
                db.exec("BEGIN IMMEDIATE");
                try {
                    if (!db.prepare("SELECT id FROM cuenta LIMIT 1").get()) {
                        db.exec(`INSERT INTO especialidad VALUES (1,'Medicina general'),(2,'Odontología'),(3,'Pediatría');
                        INSERT INTO medico VALUES (1,'Dra. Ana Pérez',1),(2,'Dr. Carlos Díaz',1),(3,'Dra. Laura Gómez',2),(4,'Dr. Andrés Ruiz',3);`);
                        const insertar = db.prepare("INSERT INTO cuenta (id,rol,nombre,cedula,nacimiento,correo,sal,hash,id_medico) VALUES (?,?,?,?,?,?,?,?,?)");
                        insertar.run(1,"paciente","Usuario de ejemplo","1000000000","2000-01-01","demo@correo.com",paciente.sal,paciente.hash,null);
                        insertar.run(2,"medico","Dra. Ana Pérez",null,null,"medico@correo.com",medico.sal,medico.hash,1);
                        insertar.run(3,"medico","Dr. Carlos Díaz",null,null,"medico2@correo.com",medico2.sal,medico2.hash,2);
                        db.exec(`INSERT INTO autorizacion VALUES(1,1);
                        INSERT INTO medicamento VALUES(1,1,'Medicamento A','Entregado'),(2,1,'Medicamento B','No reclamado'),(3,1,'Medicamento C','No hay en bodega');`);
                    }
                    db.exec("COMMIT");
                } catch(e) { db.exec("ROLLBACK"); throw e; }
            }
            return new RepositorioLocal(db);
        } catch(e) { db.close(); throw e; }
    }
    cerrar() { this.db.close(); }
    buscarCuenta(correo) { return this.db.prepare(consultaCuenta+" WHERE correo=?").get(correo); }
    buscarCuentaId(id) { return this.db.prepare(consultaCuenta+" WHERE id=?").get(id); }
    registrarCuenta(datos) {
        const r = this.db.prepare("INSERT INTO cuenta(rol,nombre,cedula,nacimiento,correo,sal,hash) VALUES('paciente',?,?,?,?,?,?) ON CONFLICT DO NOTHING")
            .run(datos.nombre,datos.cedula,datos.nacimiento,datos.correo,datos.sal,datos.hash);
        return r.changes ? this.buscarCuentaId(Number(r.lastInsertRowid)) : null;
    }
    async listarMedicos() { return this.db.prepare(consultaMedico+" ORDER BY m.id").all(); }
    async listarCitas() {
        return this.db.prepare(`SELECT c.id,c.id_paciente idPaciente,c.fecha,c.hora,c.motivo,c.estado,
        m.id idMedico,m.nombre,e.nombre especialidad FROM cita c JOIN medico m ON m.id=c.id_medico JOIN especialidad e ON e.id=m.id_especialidad ORDER BY c.id`).all()
            .map(({idMedico,nombre,especialidad,...c})=>({...c,medico:{id:idMedico,nombre,especialidad}}));
    }
    async guardar(cita) {
        try {
            if (!cita.id) {
                const r = this.db.prepare("INSERT INTO cita(id_paciente,id_medico,fecha,hora,motivo,estado) VALUES(?,?,?,?,?,?)")
                    .run(cita.idPaciente,cita.medico.id,cita.fecha,cita.hora,cita.motivo,cita.estado);
                return {...cita,id:Number(r.lastInsertRowid)};
            }
            const r = this.db.prepare("UPDATE cita SET id_medico=?,fecha=?,hora=?,motivo=?,estado=? WHERE id=? AND id_paciente=?")
                .run(cita.medico.id,cita.fecha,cita.hora,cita.motivo,cita.estado,cita.id,cita.idPaciente);
            if (!r.changes) throw new ErrorCita("Cita no encontrada.",404);
            return cita;
        } catch(e) {
            if (e.errcode === 2067) throw new ErrorCita("Ya existe una cita en ese horario.",409);
            throw e;
        }
    }
    pacientesAutorizados(idMedico) {
        return this.db.prepare(`SELECT id,nombre FROM cuenta WHERE rol='paciente' AND id IN
            (SELECT id_paciente FROM autorizacion WHERE id_medico=? UNION SELECT id_paciente FROM cita WHERE id_medico=? AND estado='Confirmada') ORDER BY id`).all(idMedico,idMedico);
    }
    medicamentosPaciente(idPaciente) {
        return this.db.prepare("SELECT id,nombre,estado FROM medicamento WHERE id_paciente=? ORDER BY id").all(idPaciente);
    }
}

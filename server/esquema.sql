PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS especialidad (id INTEGER PRIMARY KEY, nombre TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS medico (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, id_especialidad INTEGER NOT NULL REFERENCES especialidad(id));
CREATE TABLE IF NOT EXISTS cuenta (
 id INTEGER PRIMARY KEY, rol TEXT NOT NULL CHECK(rol IN ('paciente','medico')), nombre TEXT NOT NULL,
 cedula TEXT UNIQUE, nacimiento TEXT, correo TEXT UNIQUE NOT NULL, sal TEXT NOT NULL, hash TEXT NOT NULL,
 id_medico INTEGER UNIQUE REFERENCES medico(id),
 CHECK((rol='paciente' AND cedula IS NOT NULL AND nacimiento IS NOT NULL AND id_medico IS NULL) OR (rol='medico' AND id_medico IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS cita (
 id INTEGER PRIMARY KEY, id_paciente INTEGER NOT NULL REFERENCES cuenta(id), id_medico INTEGER NOT NULL REFERENCES medico(id),
 fecha TEXT NOT NULL, hora TEXT NOT NULL, motivo TEXT NOT NULL CHECK(length(motivo)<=255),
 estado TEXT NOT NULL CHECK(estado IN ('Confirmada','Cancelada'))
);
CREATE UNIQUE INDEX IF NOT EXISTS cita_medico_activa ON cita(id_medico,fecha,hora) WHERE estado='Confirmada';
CREATE UNIQUE INDEX IF NOT EXISTS cita_paciente_activa ON cita(id_paciente,fecha,hora) WHERE estado='Confirmada';
CREATE TABLE IF NOT EXISTS autorizacion (id_medico INTEGER REFERENCES medico(id), id_paciente INTEGER REFERENCES cuenta(id), PRIMARY KEY(id_medico,id_paciente));
CREATE TABLE IF NOT EXISTS medicamento (id INTEGER PRIMARY KEY, id_paciente INTEGER NOT NULL REFERENCES cuenta(id), nombre TEXT NOT NULL, estado TEXT NOT NULL CHECK(estado IN ('Entregado','No reclamado','No hay en bodega')));

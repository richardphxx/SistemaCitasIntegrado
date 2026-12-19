import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derivar = promisify(scrypt);
const PARAMETROS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const SAL_AUXILIAR = randomBytes(16);

// Una sal aleatoria por usuario evita guardar o reutilizar contraseñas en texto plano.
export async function generarHash(contrasena) {
    const sal = randomBytes(16);
    const hash = await derivar(contrasena, sal, 64, PARAMETROS);
    return { sal: sal.toString("hex"), hash: hash.toString("hex") };
}

export async function comprobarHash(contrasena, cuenta) {
    // Se deriva una clave incluso si el usuario no existe; la respuesta no identifica la causa.
    const sal = cuenta ? Buffer.from(cuenta.sal, "hex") : SAL_AUXILIAR;
    const esperado = cuenta ? Buffer.from(cuenta.hash, "hex") : Buffer.alloc(64);
    const calculado = await derivar(contrasena, sal, 64, PARAMETROS);
    const coincide = esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
    return Boolean(cuenta) && coincide;
}

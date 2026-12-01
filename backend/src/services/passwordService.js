const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);
const SCRYPT_COST = 32768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 64 * 1024 * 1024;
const MAX_VERIFICATION_MEMORY = 128 * 1024 * 1024;
const HASH_PREFIX = 'scrypt$';

const compararEnTiempoConstante = (primero, segundo) => {
  const bufferPrimero = Buffer.from(primero, 'utf8');
  const bufferSegundo = Buffer.from(segundo, 'utf8');

  return bufferPrimero.length === bufferSegundo.length
    && crypto.timingSafeEqual(bufferPrimero, bufferSegundo);
};

const crearHash = async (clave, salt) => scrypt(clave, salt, KEY_LENGTH, {
  N: SCRYPT_COST,
  r: SCRYPT_BLOCK_SIZE,
  p: SCRYPT_PARALLELIZATION,
  maxmem: MAX_MEMORY
});

const hashPassword = async (clave) => {
  if (typeof clave !== 'string' || !clave) {
    throw new TypeError('La contraseña debe ser una cadena no vacía');
  }

  const salt = crypto.randomBytes(SALT_LENGTH);
  const derivada = await crearHash(clave, salt);

  return [
    'scrypt',
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELIZATION,
    salt.toString('base64url'),
    derivada.toString('base64url')
  ].join('$');
};

const leerHash = (valor) => {
  const coincidencia = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/.exec(valor);

  if (!coincidencia) return null;

  const [, costoTexto, bloqueTexto, paralelismoTexto, saltTexto, derivadaTexto] = coincidencia;
  const costo = Number(costoTexto);
  const bloque = Number(bloqueTexto);
  const paralelismo = Number(paralelismoTexto);
  const salt = Buffer.from(saltTexto, 'base64url');
  const derivada = Buffer.from(derivadaTexto, 'base64url');
  const memoriaNecesaria = 128 * costo * bloque * paralelismo;

  // Limita los parámetros leídos de la base para evitar costos descontrolados.
  if (
    !Number.isInteger(costo)
    || costo < 2 ** 14
    || costo > 2 ** 17
    || (costo & (costo - 1)) !== 0
    || !Number.isInteger(bloque)
    || bloque < 1
    || bloque > 16
    || !Number.isInteger(paralelismo)
    || paralelismo < 1
    || paralelismo > 4
    || memoriaNecesaria > MAX_VERIFICATION_MEMORY
    || salt.length !== SALT_LENGTH
    || derivada.length !== KEY_LENGTH
    || salt.toString('base64url') !== saltTexto
    || derivada.toString('base64url') !== derivadaTexto
  ) {
    return null;
  }

  return { costo, bloque, paralelismo, salt, derivada };
};

const verifyPassword = async (clave, claveGuardada) => {
  if (typeof clave !== 'string' || !clave || typeof claveGuardada !== 'string') {
    return { valid: false, needsRehash: false };
  }

  if (claveGuardada.startsWith(HASH_PREFIX)) {
    const hash = leerHash(claveGuardada);
    if (!hash) {
      // Compatibilidad con la versión inicial: salt hexadecimal como texto UTF-8.
      const anterior = /^scrypt\$([a-fA-F0-9]{32})\$([a-fA-F0-9]{128})$/.exec(claveGuardada);
      if (!anterior) return { valid: false, needsRehash: false };
      const derivadaAnterior = await scrypt(clave, anterior[1], KEY_LENGTH);
      const valid = crypto.timingSafeEqual(derivadaAnterior, Buffer.from(anterior[2], 'hex'));
      return { valid, needsRehash: valid };
    }

    const memoriaNecesaria = 128 * hash.costo * hash.bloque * hash.paralelismo;
    const derivada = await scrypt(clave, hash.salt, hash.derivada.length, {
      N: hash.costo,
      r: hash.bloque,
      p: hash.paralelismo,
      maxmem: Math.max(MAX_MEMORY, memoriaNecesaria + 1024 * 1024)
    });

    return {
      valid: crypto.timingSafeEqual(derivada, hash.derivada),
      needsRehash: false
    };
  }

  const coincide = compararEnTiempoConstante(clave, claveGuardada);
  return { valid: coincide, needsRehash: coincide };
};

module.exports = { hashPassword, verifyPassword };

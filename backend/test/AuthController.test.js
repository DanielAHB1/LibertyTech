const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let usuarioActual;
let cantidadActualizaciones;

const usuarioBase = () => ({
  id_usuario: 1,
  clave_hash: 'clave heredada',
  activo: 1,
  id_empleado: 7,
  id_sucursal: 1,
  nombre: 'Usuario',
  apellido: 'Prueba',
  cargo: 'GERENTE',
  empleado_activo: 1,
  sucursal: 'Principal'
});

const poolFalso = {
  request() {
    const parametros = {};
    return {
      input(nombre, _tipo, valor) {
        parametros[nombre] = valor;
        return this;
      },
      async query(consulta) {
        if (/^\s*SELECT/i.test(consulta)) {
          return {
            recordset: usuarioActual ? [{ ...usuarioActual }] : []
          };
        }

        if (/^\s*UPDATE\s+Usuario/i.test(consulta)) {
          if (
            usuarioActual
            && usuarioActual.id_usuario === parametros.id_usuario
            && usuarioActual.clave_hash === parametros.hash_anterior
          ) {
            usuarioActual.clave_hash = parametros.hash_nuevo;
            cantidadActualizaciones += 1;
            return { rowsAffected: [1] };
          }

          return { rowsAffected: [0] };
        }

        throw new Error('Consulta inesperada en la prueba');
      }
    };
  }
};

const moduloDbFalso = {
  getPool: async () => poolFalso,
  sql: {
    Int: 'INT',
    NVarChar: (longitud) => `NVARCHAR(${longitud})`
  }
};

const rutaController = require.resolve('../src/controllers/AuthController');
const cargarModuloOriginal = Module._load;

Module._load = function (solicitud, padre, esPrincipal) {
  if (padre?.filename === rutaController && solicitud === 'jsonwebtoken') {
    return { sign: () => 'token-de-prueba' };
  }
  if (padre?.filename === rutaController && solicitud === '../config/db') {
    return moduloDbFalso;
  }
  return cargarModuloOriginal.call(this, solicitud, padre, esPrincipal);
};

const { login } = require('../src/controllers/AuthController');
Module._load = cargarModuloOriginal;

const secretoOriginal = process.env.JWT_SECRET;

test.beforeEach(() => {
  usuarioActual = usuarioBase();
  cantidadActualizaciones = 0;
  process.env.JWT_SECRET = 'secreto-de-prueba';
});

test.after(() => {
  if (secretoOriginal === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = secretoOriginal;
  }
});

const crearRespuesta = () => {
  const respuesta = {
    statusCode: 200,
    body: null,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(cuerpo) {
      this.body = cuerpo;
      return this;
    }
  };
  return respuesta;
};

test('migra una clave heredada al iniciar sesión y conserva el acceso', async () => {
  const primeraRespuesta = crearRespuesta();
  await login(
    { body: { usuario: 'gerente', clave: 'clave heredada' } },
    primeraRespuesta
  );

  assert.equal(primeraRespuesta.statusCode, 200);
  assert.match(usuarioActual.clave_hash, /^scrypt\$/);
  assert.equal(cantidadActualizaciones, 1);

  const segundaRespuesta = crearRespuesta();
  await login(
    { body: { usuario: 'gerente', clave: 'clave heredada' } },
    segundaRespuesta
  );

  assert.equal(segundaRespuesta.statusCode, 200);
  assert.equal(cantidadActualizaciones, 1);
});

test('no altera la clave cuando el inicio de sesión falla', async () => {
  const claveOriginal = usuarioActual.clave_hash;
  const respuesta = crearRespuesta();

  await login(
    { body: { usuario: 'gerente', clave: 'clave equivocada' } },
    respuesta
  );

  assert.equal(respuesta.statusCode, 401);
  assert.equal(usuarioActual.clave_hash, claveOriginal);
  assert.equal(cantidadActualizaciones, 0);
});

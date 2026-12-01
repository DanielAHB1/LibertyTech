const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../src/services/passwordService');

test('genera hashes scrypt distintos para la misma contraseña', async () => {
  const [primero, segundo] = await Promise.all([
    hashPassword('clave de prueba'),
    hashPassword('clave de prueba')
  ]);

  assert.match(primero, /^scrypt\$32768\$8\$1\$/);
  assert.notEqual(primero, segundo);
  assert.equal(primero.includes('clave de prueba'), false);
});

test('verifica hashes scrypt y rechaza una contraseña incorrecta', async () => {
  const hash = await hashPassword('clave de prueba');

  assert.deepEqual(await verifyPassword('clave de prueba', hash), {
    valid: true,
    needsRehash: false
  });
  assert.deepEqual(await verifyPassword('otra clave', hash), {
    valid: false,
    needsRehash: false
  });
});

test('acepta claves antiguas y marca la verificación para migrarlas', async () => {
  assert.deepEqual(await verifyPassword('clave heredada', 'clave heredada'), {
    valid: true,
    needsRehash: true
  });
  assert.deepEqual(await verifyPassword('clave incorrecta', 'clave heredada'), {
    valid: false,
    needsRehash: false
  });
});

test('rechaza hashes scrypt malformados sin tratarlos como texto plano', async () => {
  assert.deepEqual(await verifyPassword('scrypt$invalido', 'scrypt$invalido'), {
    valid: false,
    needsRehash: false
  });
});

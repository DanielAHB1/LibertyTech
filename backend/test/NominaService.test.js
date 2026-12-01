const test = require('node:test');
const assert = require('node:assert/strict');

const {
    calcularISSS,
    calcularAFP,
    calcularISRQuincenal,
    calcularBoleta,
    validarPeriodo
} = require('../src/services/NominaService');

// Cálculo de ISSS.

test('ISSS aplica 3% y el límite quincenal de $500', () => {
    assert.equal(calcularISSS(400), 12);
    assert.equal(calcularISSS(500), 15);
    assert.equal(calcularISSS(700), 15);
});

// Cálculo de AFP.

test('AFP aplica 7.25%', () => {
    assert.equal(calcularAFP(400), 29);
});

// Cálculo de ISR.

test('ISR utiliza la tabla quincenal configurada', () => {
    assert.equal(calcularISRQuincenal(275), 0);
    assert.equal(calcularISRQuincenal(300), 11.33);
    assert.equal(calcularISRQuincenal(500), 40.48);
});

// Generación de boleta.

test('Calcula la boleta con sus deducciones', () => {
    const empleado = {
        id_empleado: 1,
        nombre: 'Ana',
        apellido: 'Perez',
        cargo: 'BARISTA',
        dui: '00000000-0',
        salario_mensual: 800
    };

    const resultado = calcularBoleta(empleado);

    assert.equal(resultado.salario_bruto, 400);
    assert.equal(resultado.renta_gravada, 359);
    assert.equal(resultado.deducciones.isss, 12);
    assert.equal(resultado.deducciones.afp, 29);
    assert.equal(resultado.deducciones.isr, 17.23);
    assert.equal(resultado.deducciones.total, 58.23);
    assert.equal(resultado.salario_neto, 341.77);
});

// Validación de salarios.

test('Rechaza salarios cero y negativos', () => {
    assert.throws(() => {
        calcularBoleta({ salario_mensual: -100 });
    }, /mayor a cero/);

    assert.throws(() => {
        calcularBoleta({ salario_mensual: 0 });
    }, /mayor a cero/);
});

// Validación de primera quincena.

test('Acepta la primera quincena del mes', () => {
    assert.equal(
        validarPeriodo({
            id_sucursal: 1,
            periodo_inicio: '2026-11-01',
            periodo_fin: '2026-11-15',
            fecha_pago: '2026-11-15'
        }),
        1
    );
});

// Validación de segunda quincena.

test('Acepta la segunda quincena hasta el último día', () => {
    assert.equal(
        validarPeriodo({
            id_sucursal: 1,
            periodo_inicio: '2026-11-16',
            periodo_fin: '2026-11-30',
            fecha_pago: '2026-11-30'
        }),
        1
    );
});

// Rechazo de períodos incorrectos.

test('Rechaza períodos que no sean quincenales', () => {
    assert.throws(() => {
        validarPeriodo({
            id_sucursal: 1,
            periodo_inicio: '2026-11-02',
            periodo_fin: '2026-11-15',
            fecha_pago: '2026-11-15'
        });
    });

    assert.throws(() => {
        validarPeriodo({
            id_sucursal: 1,
            periodo_inicio: '2026-11-16',
            periodo_fin: '2026-11-29',
            fecha_pago: '2026-11-30'
        });
    });
});
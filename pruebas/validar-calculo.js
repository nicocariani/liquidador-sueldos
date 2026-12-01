/* Validación del motor de cálculo del liquidador de sueldos.
 *
 * Cada caso declara los valores ESPERADOS calculados a mano según la normativa
 * y el convenio, NO tomados de la salida del programa. Si coinciden, el motor
 * liquida bien ese escenario; si no, hay que mirar quién tiene razón.
 *
 * Uso:  node pruebas-liquidador.js "<ruta a calc.js>"
 */
'use strict';

const ruta = process.argv[2];
if (!ruta) { console.error('Falta la ruta a calc.js'); process.exit(1); }
const C = require(ruta);

const P = C.parametrosIniciales();                       // 11% jub, 3% PAMI, 3% OS, 30 días, div vac 25
const COM = C.conveniosIniciales().find((c) => c.id === 'comercio');
const EMPRESA = { tipo: 'PyME', art_pct: 0.03, art_fijo: 0, art_base: 'rem' };

// Escala de Comercio usada en los casos
const BASICO = 1060000;   // Administrativo "A"
const NR = 40000;         // suma no remunerativa de la escala

const emp = (extra) => Object.assign({
  legajo: 1, nombre: 'Prueba', cuil: '20123456789',
  categoria: 'Administrativo "A"', ingreso: '2026-01-15',
  basico_pactado: 0, afiliado: true, activo: true
}, extra || {});

const casos = [];

// ───────────────────────────────────────────────────────────── 1
casos.push({
  titulo: '1. Mes completo, sin antigüedad',
  porque: 'El caso base: básico de escala + presentismo (1/12), y la suma no remunerativa con su presentismo.',
  emp: emp(), nov: {}, periodo: '2026-06',
  esperado: {
    anios: 0, dias: 30,
    basico: 1060000,                 // 1.060.000 × 30/30
    antig: 0,                        // 0 años
    pres: 88298,                     // 1.060.000 × 8,33%
    rem: 1148298,                    // 1.060.000 + 88.298
    nr: 40000,
    nrPres: 3332,                    // 40.000 × 8,33%
    noRem: 43332,
    jub: 126312.78,                  // 11% de lo remunerativo
    pami: 34448.94,                  // 3%
    os: 35748.90,                    // 3% sobre rem + NR (el convenio manda OS sobre la NR)
    sind: 23832.60,                  // 2% sobre rem + NR
    ap1: 5958.15,                    // FAECyS 0,5%
    aportes: 226301.37,
    bruto: 1191630,
    neto: 965328.63
  }
});

// ───────────────────────────────────────────────────────────── 2
casos.push({
  titulo: '2. Cinco años de antigüedad',
  porque: 'La antigüedad es 1% por año y el presentismo de Comercio se calcula sobre básico + antigüedad.',
  emp: emp({ ingreso: '2021-03-10' }), nov: {}, periodo: '2026-06',
  esperado: {
    anios: 5,
    antig: 53000,                    // 1.060.000 × 1% × 5
    pres: 92712.90,                  // (1.060.000 + 53.000) × 8,33%
    rem: 1205712.90,
    nrAntig: 2000,                   // la NR también genera antigüedad
    nrPres: 3498.60,                 // (40.000 + 2.000) × 8,33%
    noRem: 45498.60,
    jub: 132628.42, pami: 36171.39, os: 37536.35,
    sind: 25024.23, ap1: 6256.06,
    bruto: 1251211.50,
    neto: 1013595.05
  }
});

// ───────────────────────────────────────────────────────────── 3
casos.push({
  titulo: '3. Dos ausencias injustificadas',
  porque: 'Con ausencias se pierde TODO el presentismo y el resto va proporcional a los días trabajados.',
  emp: emp({ ingreso: '2021-03-10' }), nov: { aus: 2 }, periodo: '2026-06',
  esperado: {
    dias: 28,
    basico: 989333.33,               // 1.060.000 × 28/30
    antig: 49466.67,                 // 1% × 5 sobre el básico proporcional
    pres: 0,                         // se pierde entero
    rem: 1038800,
    nr: 37333.33,                    // 40.000 × 28/30
    nrPres: 0,
    noRem: 39200,
    jub: 114268, pami: 31164, os: 32340,
    sind: 21560, ap1: 5390,
    bruto: 1078000,
    neto: 873278
  }
});

// ───────────────────────────────────────────────────────────── 4
casos.push({
  titulo: '4. Diez días de vacaciones',
  porque: 'Las vacaciones se pagan con divisor 25 sobre la remuneración habitual, y los días gozados no se pagan como básico.',
  emp: emp({ ingreso: '2021-03-10' }), nov: { vac: 10 }, periodo: '2026-06',
  esperado: {
    dias: 20,
    basico: 706666.67,               // 1.060.000 × 20/30
    antig: 35333.33,
    pres: 61808.60,                  // (706.666,67 + 35.333,33) × 8,33%
    vacaciones: 482285.16,           // (1.060.000 × 1,05 + 1.060.000 × 1,05 × 8,33%) / 25 × 10
    rem: 1286093.76,
    bruto: 1331592.36,
    neto: 1078301.66
  }
});

// ───────────────────────────────────────────────────────────── 5
casos.push({
  titulo: '5. Horas extra al 50% y al 100%',
  porque: 'El valor hora sale del básico con sus adicionales dividido el divisor del convenio (200).',
  emp: emp(), nov: { he50: 10, he100: 5 }, periodo: '2026-06',
  esperado: {
    valorHora: 5300,                 // 1.060.000 / 200
    he50: 79500,                     // 10 hs × 5.300 × 1,5
    he100: 53000,                    // 5 hs × 5.300 × 2
    rem: 1280798                     // 1.060.000 + 88.298 + 79.500 + 53.000
  }
});

// ───────────────────────────────────────────────────────────── 6
casos.push({
  titulo: '6. SAC proporcional (90 días)',
  porque: 'El aguinaldo es la mitad de la mejor remuneración, proporcional a los días del semestre.',
  emp: emp(), nov: { sac_mr: 1200000, sac_dias: 90 }, periodo: '2026-06',
  esperado: {
    sac: 300000,                     // 1.200.000 / 2 × 90/180
    rem: 1448298                     // 1.060.000 + 88.298 + 300.000
  }
});

// ───────────────────────────────────────────────────────────── 7
casos.push({
  titulo: '7. Empleado NO afiliado al sindicato',
  porque: 'La cuota sindical (2%) sólo se descuenta al afiliado; el aporte FAECyS se descuenta a todos.',
  emp: emp({ afiliado: false }), nov: {}, periodo: '2026-06',
  esperado: {
    sind: 0,
    ap1: 5958.15,                    // FAECyS sigue
    aportes: 202468.77               // 226.301,37 − 23.832,60
  }
});

// ───────────────────────────────────────────────────────────── 8
casos.push({
  titulo: '8. Tope de base imponible',
  porque: 'Con tope, jubilación/PAMI/OS se calculan sobre el tope; la cuota sindical NO tiene tope.',
  emp: emp(), nov: {}, periodo: '2026-06',
  params: Object.assign({}, P, { tope: 1000000 }),
  esperado: {
    jub: 110000,                     // 11% de 1.000.000 (topeado)
    pami: 30000,                     // 3% de 1.000.000
    os: 30000,                       // 3% de 1.000.000 (base rem+NR topeada)
    sind: 23832.60                   // 2% sobre 1.191.630, SIN tope
  }
});

// ───────────────────────────────────────────────────────────── 9
casos.push({
  titulo: '9. Contribuciones patronales (PyME)',
  porque: 'Seguridad social 18% sobre lo remunerativo menos la detracción; obra social 6%; ART 3%; SCVO fijo.',
  emp: emp(), nov: {}, periodo: '2026-06',
  esperado: {
    ss: 205432.98,                   // (1.148.298 − 7.003,68) × 18% = 1.141.294,32 × 0,18
    contOS: 71497.80,                // (1.148.298 + 43.332) × 6%
    art: 34448.94,                   // 1.148.298 × 3%
    scvo: 424.62
  }
});

// ───────────────────────────────────────────────────────────── 10
casos.push({
  titulo: '10. Básico pactado por encima del convenio',
  porque: 'Si hay sueldo pactado mayor, reemplaza al de la escala y todo se calcula sobre él.',
  emp: emp({ basico_pactado: 1500000, ingreso: '2021-03-10' }), nov: {}, periodo: '2026-06',
  esperado: {
    basico: 1500000,
    antig: 75000,                    // 1.500.000 × 1% × 5
    pres: 131197.50,                 // (1.500.000 + 75.000) × 8,33%
    rem: 1706197.50
  }
});

// ───────────────────────────────────────────────────────── ejecución
let totalOk = 0, totalMal = 0;
const fallos = [];

for (const caso of casos) {
  const p = caso.params || P;
  const r = C.liquidar(caso.emp, COM, EMPRESA, p, caso.nov, caso.periodo);
  const filas = [];
  let malDelCaso = 0;

  for (const [campo, esperado] of Object.entries(caso.esperado)) {
    const obtenido = r[campo];
    const dif = Math.round((Number(obtenido) - Number(esperado)) * 100) / 100;
    const ok = Math.abs(dif) < 0.02;                     // tolerancia de 1 centavo por redondeos
    if (ok) totalOk++; else { totalMal++; malDelCaso++; }
    filas.push({ campo, esperado, obtenido, dif, ok });
  }

  console.log('\n' + '─'.repeat(78));
  console.log(caso.titulo + (malDelCaso ? '   ❌ ' + malDelCaso + ' diferencia(s)' : '   ✅'));
  console.log('   ' + caso.porque);
  console.log('');
  console.log('   ' + 'concepto'.padEnd(14) + 'esperado'.padStart(15) + 'obtenido'.padStart(15) + 'diferencia'.padStart(14));
  for (const f of filas) {
    console.log('   ' + (f.ok ? ' ' : '✗') + f.campo.padEnd(13) +
      String(f.esperado).padStart(15) + String(f.obtenido).padStart(15) +
      (f.ok ? '' : String(f.dif).padStart(14)));
  }
  if (malDelCaso) fallos.push(caso.titulo);
  if (r.avisos && r.avisos.length) console.log('   avisos del motor: ' + r.avisos.join(' | '));
}

console.log('\n' + '═'.repeat(78));
console.log('RESULTADO:  ' + totalOk + ' valores correctos, ' + totalMal + ' con diferencia');
if (fallos.length) { console.log('Casos con diferencias:'); fallos.forEach((f) => console.log('   - ' + f)); }
else console.log('Los 10 casos dan exactamente lo esperado.');

/* Motor de cálculo de la liquidación.
 * Funciones puras: no tocan la pantalla ni el disco (se prueban con node). */
(function (global) {
  'use strict';

  const r2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
  const num = (x) => (x === '' || x === null || x === undefined || isNaN(Number(x)) ? 0 : Number(x));

  // ---------------------------------------------------------------- valores iniciales
  function parametrosIniciales() {
    return {
      ap_jub: 0.11,          // jubilación
      ap_pami: 0.03,         // Ley 19.032
      ap_os: 0.03,           // obra social
      ss_pyme: 0.18,         // contribución seguridad social PyME
      ss_grande: 0.204,      // contribución seguridad social grandes empresas
      inssjp_pct: 0.0158,    // parte de la contribución que va al INSSJP (para el detalle del recibo)
      cont_os: 0.06,         // contribución obra social
      detraccion: 7003.68,   // Ley 27.541
      scvo: 424.62,          // seguro colectivo de vida obligatorio
      tope: 0,               // base imponible máxima (0 = sin tope)
      dias_mes: 30,
      div_vac: 25
    };
  }

  function convenioVacio(nombre) {
    return {
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      nombre: nombre || 'NUEVO CONVENIO', referencia: '', verificar: true,
      antig_pct: 0, pres_nombre: '', pres_pct: 0, pres_incluye_antig: false,
      adic_nombre: '', adic_pct: 0, adic_fijo_nombre: '',
      nr_nombre: 'Suma no remunerativa', nr_antig_pres: false, nr_os: false, nr_sind: false,
      sind_nombre: '', sind_pct: 0,
      ap1_nombre: '', ap1_pct: 0, ap2_nombre: '', ap2_pct: 0,
      contribs: [], divisor_hora: 200, notas: '',
      escalas: []
    };
  }

  function conveniosIniciales() {
    const com = Object.assign(convenioVacio('COMERCIO'), {
      id: 'comercio', referencia: 'CCT 130/75 (FAECyS)',
      antig_pct: 0.01, pres_nombre: 'Presentismo', pres_pct: 0.0833, pres_incluye_antig: true,
      nr_nombre: 'Acuerdo no remunerativo', nr_antig_pres: true, nr_os: true, nr_sind: true,
      sind_nombre: 'Sindicato Empleados de Comercio', sind_pct: 0.02,
      ap1_nombre: 'FAECyS', ap1_pct: 0.005,
      contribs: [
        { nombre: 'Contribución OSECAC', tipo: '$', valor: 28000, rubro: 'Obra social' },
        { nombre: 'Contribución INACAP', tipo: '$', valor: 5567.94, rubro: 'Sindical' },
        { nombre: 'Seguro de retiro La Estrella', tipo: '%', valor: 0.016, rubro: 'Sindical' },
        { nombre: 'Seguro de vida CCT 130/75', tipo: '$', valor: 6381, rubro: 'Sindical' }
      ],
      notas: 'Valores tomados de la planilla de ejemplo. Verificar con el último acuerdo.',
      escalas: [
        { categoria: 'Maestranza "A"', basico: 1050000, nr: 40000, adic_fijo: 0 },
        { categoria: 'Administrativo "A"', basico: 1060000, nr: 40000, adic_fijo: 0 },
        { categoria: 'Administrativo "B"', basico: 1066000, nr: 40000, adic_fijo: 0 },
        { categoria: 'Cajero "A"', basico: 1063000, nr: 40000, adic_fijo: 0 },
        { categoria: 'Vendedor "A"', basico: 1063000, nr: 40000, adic_fijo: 0 },
        { categoria: 'Vendedor "B"', basico: 1080000, nr: 40000, adic_fijo: 0 }
      ]
    });
    const gas = Object.assign(convenioVacio('GASTRONÓMICOS'), {
      id: 'gastronomicos', referencia: 'CCT 389/04 (UTHGRA-FEHGRA)',
      antig_pct: 0.01, pres_nombre: 'Asistencia perfecta', pres_pct: 0.10, pres_incluye_antig: false,
      adic_nombre: 'Complemento de servicio', adic_pct: 0.12, adic_fijo_nombre: 'Alimentación',
      nr_nombre: 'Suma no remunerativa', nr_antig_pres: false, nr_os: true, nr_sind: true,
      sind_nombre: 'Cuota sindical UTHGRA', sind_pct: 0.02,
      notas: 'VERIFICAR todos los valores con el CCT 389/04 y el último acta UTHGRA-FEHGRA. Cargar los aportes y contribuciones que correspondan.',
      escalas: [1, 2, 3, 4, 5, 6].map((n, i) => ({
        categoria: 'Nivel ' + n, basico: [950000, 980000, 1020000, 1070000, 1130000, 1200000][i], nr: 0, adic_fijo: 55000
      }))
    });
    const fc = Object.assign(convenioVacio('FUERA DE CONVENIO'), {
      id: 'fuera', referencia: 'LCT 20.744', verificar: false, nr_nombre: '',
      notas: 'Sin escala: el sueldo se carga en cada empleado (Básico pactado).',
      escalas: [{ categoria: 'Según contrato', basico: 0, nr: 0, adic_fijo: 0 }]
    });
    return [com, gas, fc];
  }

  // ---------------------------------------------------------------- utilidades
  function antiguedadAnios(ingreso, periodo) {
    if (!ingreso || !periodo) return 0;
    const [y, m] = periodo.split('-').map(Number);
    const fin = new Date(y, m, 0);                     // último día del período
    const ing = new Date(ingreso + 'T00:00:00');
    if (isNaN(ing) || ing > fin) return 0;
    let a = fin.getFullYear() - ing.getFullYear();
    if (fin.getMonth() < ing.getMonth() || (fin.getMonth() === ing.getMonth() && fin.getDate() < ing.getDate())) a--;
    return Math.max(0, a);
  }

  function cuitValido(c) {
    const d = String(c || '').replace(/\D/g, '');
    if (d.length !== 11) return false;
    const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    let s = 0;
    for (let i = 0; i < 10; i++) s += Number(d[i]) * w[i];
    let v = 11 - (s % 11);
    if (v === 11) v = 0;
    if (v === 10) v = 9;
    return v === Number(d[10]);
  }

  function formatoCuit(c) {
    const d = String(c || '').replace(/\D/g, '');
    return d.length === 11 ? d.slice(0, 2) + '-' + d.slice(2, 10) + '-' + d.slice(10) : String(c || '');
  }

  const fmt = (x) => num(x).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (x) => (num(x) * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + '%';

  // ---------------------------------------------------------------- importe en letras
  const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce',
    'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno',
    'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos',
    'ochocientos', 'novecientos'];

  function centenas(n) {
    if (n === 100) return 'cien';
    let s = n >= 100 ? C[Math.floor(n / 100)] : '';
    n %= 100;
    if (n > 0) s += ' ' + (n < 30 ? U[n] : D[Math.floor(n / 10)] + (n % 10 ? ' y ' + U[n % 10] : ''));
    return s.trim();
  }
  // "uno" delante de mil / millones -> "un" (veintiún mil, treinta y un millones)
  const apocope = (s) => s.endsWith('veintiuno') ? s.slice(0, -9) + 'veintiún' : s.endsWith('uno') ? s.slice(0, -1) : s;

  function letras(n) {
    if (n === 0) return 'cero';
    const mill = Math.floor(n / 1e6), resto = n - mill * 1e6;
    const miles = Math.floor(resto / 1000), uni = resto - miles * 1000;
    let s = '';
    if (mill === 1) s = 'un millón';
    else if (mill > 1) s = apocope(letras(mill)) + ' millones';
    if (miles === 1) s += ' mil';
    else if (miles > 1) s += ' ' + apocope(centenas(miles)) + ' mil';
    if (uni > 0) s += ' ' + centenas(uni);
    return s.trim();
  }

  function numeroALetras(x) {
    let v = Math.round(Math.abs(num(x)) * 100);
    const ent = Math.floor(v / 100), cent = v % 100;
    return 'Pesos ' + letras(ent) + ' con ' + String(cent).padStart(2, '0') + '/100';
  }

  // ---------------------------------------------------------------- liquidación de un empleado
  /**
   * emp: datos del empleado; conv: convenio; empresa; p: parámetros; nov: novedades del mes; periodo: 'AAAA-MM'
   * Devuelve importes, la lista de conceptos del recibo, las contribuciones y la composición del costo laboral.
   */
  function liquidar(emp, conv, empresa, p, nov, periodo) {
    nov = nov || {};
    conv = conv || convenioVacio('');
    const dm = num(p.dias_mes) || 30;
    const vac = num(nov.vac), aus = num(nov.aus);
    const anios = antiguedadAnios(emp.ingreso, periodo);
    const esc = (conv.escalas || []).find((e) => e.categoria === emp.categoria) || null;
    const dias = Math.max(0, dm - vac - aus);
    const basicoMes = num(emp.basico_pactado) > 0 ? num(emp.basico_pactado) : num(esc && esc.basico);
    const escAdic = num(esc && esc.adic_fijo), escNR = num(esc && esc.nr);
    const pAnt = num(conv.antig_pct), pPres = num(conv.pres_pct), pAdic = num(conv.adic_pct);
    const presInclAnt = !!conv.pres_incluye_antig;

    const basico = r2(basicoMes * dias / dm);
    const antig = r2(basico * pAnt * anios);
    const adic = r2(basico * pAdic);
    const adicFijo = r2(escAdic * dias / dm);
    const pres = aus > 0 ? 0 : r2((basico + (presInclAnt ? antig : 0)) * pPres);
    const vacaciones = vac > 0
      ? r2((basicoMes * (1 + pAnt * anios + pAdic) + escAdic + basicoMes * (1 + (presInclAnt ? pAnt * anios : 0)) * pPres) / (num(p.div_vac) || 25) * vac)
      : 0;
    const valorHora = num(conv.divisor_hora) > 0 ? r2(basicoMes * (1 + pAnt * anios + pAdic) / num(conv.divisor_hora)) : 0;
    const he50 = r2(num(nov.he50) * valorHora * 1.5);
    const he100 = r2(num(nov.he100) * valorHora * 2);
    const sacDias = Math.min(num(nov.sac_dias), 180);
    const sac = r2(num(nov.sac_mr) / 2 * sacDias / 180);
    const otroRem = r2(num(nov.otro_rem));
    const rem = r2(basico + antig + adic + adicFijo + pres + vacaciones + he50 + he100 + sac + otroRem);

    const nr = r2(escNR * (dm - aus) / dm);
    const nrAntig = conv.nr_antig_pres ? r2(nr * pAnt * anios) : 0;
    const nrPres = conv.nr_antig_pres && aus === 0 ? r2((nr + (presInclAnt ? nrAntig : 0)) * pPres) : 0;
    const nrConv = r2(nr + nrAntig + nrPres);
    const otroNR = r2(num(nov.otro_nr));
    const noRem = r2(nrConv + otroNR);

    const tope = num(p.tope);
    const conTope = (b) => (tope > 0 ? Math.min(b, tope) : b);
    const baseJub = conTope(rem);
    const jub = r2(baseJub * num(p.ap_jub));
    const pami = r2(baseJub * num(p.ap_pami));
    const baseOS = conTope(rem + (conv.nr_os ? nrConv : 0));
    const os = r2(baseOS * num(p.ap_os));
    const baseSind = rem + (conv.nr_sind ? nrConv : 0);
    const sind = emp.afiliado === false ? 0 : r2(baseSind * num(conv.sind_pct));
    const ap1 = r2(baseSind * num(conv.ap1_pct));
    const ap2 = r2(baseSind * num(conv.ap2_pct));
    const adelanto = r2(num(nov.adelanto)), embargo = r2(num(nov.embargo)), otroDesc = r2(num(nov.otro_desc));
    const aportes = r2(jub + pami + os + sind + ap1 + ap2);
    const descuentos = r2(aportes + adelanto + embargo + otroDesc);
    const bruto = r2(rem + noRem);
    const neto = r2(bruto - descuentos);

    // Contribuciones patronales
    const ssPct = empresa.tipo === 'Grande' ? num(p.ss_grande) : num(p.ss_pyme);
    const baseSS = Math.max(0, rem - num(p.detraccion));
    const ss = r2(baseSS * ssPct);
    const inssjp = Math.min(ss, r2(baseSS * num(p.inssjp_pct)));
    const baseContOS = rem + (conv.nr_os ? nrConv : 0);
    const contOS = r2(baseContOS * num(p.cont_os));
    const baseART = empresa.art_base === 'rem' ? rem : rem + nrConv;
    const art = r2(baseART * num(empresa.art_pct) + num(empresa.art_fijo));
    const scvo = r2(num(p.scvo));
    const contribs = [
      { nombre: 'Contribución seguridad social', unidad: fmtPct(ssPct), base: baseSS, monto: ss, rubro: 'Seguridad social' },
      { nombre: 'Contribución obra social', unidad: fmtPct(p.cont_os), base: baseContOS, monto: contOS, rubro: 'Obra social' },
      { nombre: 'ART', unidad: fmtPct(empresa.art_pct) + (num(empresa.art_fijo) ? ' + $' + fmt(empresa.art_fijo) : ''), base: baseART, monto: art, rubro: 'ART' },
      { nombre: 'Seguro de vida obligatorio', unidad: '', base: null, monto: scvo, rubro: 'SCVO' }
    ];
    (conv.contribs || []).forEach((c) => {
      if (!c.nombre) return;
      const pct = c.tipo === '%';
      const monto = pct ? r2(rem * num(c.valor)) : r2(num(c.valor));
      if (monto) contribs.push({ nombre: c.nombre, unidad: pct ? fmtPct(c.valor) : '', base: pct ? rem : null, monto, rubro: c.rubro || 'Otros', convenio: true });
    });
    const totalContrib = r2(contribs.reduce((s, c) => s + c.monto, 0));
    const costoTotal = r2(bruto + totalContrib);

    // Composición del costo laboral (empleador / trabajador)
    const sumRubro = (r) => r2(contribs.filter((c) => c.rubro === r && c.convenio).reduce((s, c) => s + c.monto, 0));
    const comp = [
      { clave: 'ss', nombre: 'Seguridad social', empleador: r2(ss - inssjp), trabajador: jub },
      { clave: 'inssjp', nombre: 'INSSJP (PAMI)', empleador: inssjp, trabajador: pami },
      { clave: 'os', nombre: 'Obra social', empleador: r2(contOS + sumRubro('Obra social')), trabajador: os },
      { clave: 'sind', nombre: 'Costo sindical', empleador: sumRubro('Sindical'), trabajador: r2(sind + ap1 + ap2) },
      { clave: 'art', nombre: 'ART', empleador: art, trabajador: 0 },
      { clave: 'scvo', nombre: 'Seguro de vida (SCVO)', empleador: scvo, trabajador: 0 },
      { clave: 'otros', nombre: 'Otros', empleador: r2(sumRubro('Otros') + sumRubro('Seguridad social') + sumRubro('ART') + sumRubro('SCVO')), trabajador: 0 }
    ].map((c) => Object.assign(c, { total: r2(c.empleador + c.trabajador) }));
    const netoTrabajador = r2(bruto - aportes);   // lo que queda para el trabajador (incluye adelantos y embargos)
    const grafico = [{ nombre: 'Remuneración neta', valor: netoTrabajador }]
      .concat(comp.filter((c) => c.total > 0).map((c) => ({ nombre: c.nombre, valor: c.total })));

    // Conceptos del recibo, en orden; se muestran sólo los que tienen importe
    const L = [];
    const add = (concepto, unidad, tipo, importe, siempre) => { if (siempre || importe) L.push({ concepto, unidad, tipo, importe }); };
    add('Sueldo básico', dias + ' días', 'rem', basico, true);
    add('Antigüedad', anios + (anios === 1 ? ' año' : ' años'), 'rem', antig);
    add(conv.adic_nombre || 'Adicional', fmtPct(pAdic), 'rem', adic);
    add(conv.adic_fijo_nombre || 'Adicional fijo', dias + ' días', 'rem', adicFijo);
    add(conv.pres_nombre || 'Presentismo', fmtPct(pPres), 'rem', pres);
    add('Vacaciones', vac + ' días', 'rem', vacaciones);
    add('Horas extra 50%', num(nov.he50) + ' hs', 'rem', he50);
    add('Horas extra 100%', num(nov.he100) + ' hs', 'rem', he100);
    add('S.A.C.', sacDias + ' días', 'rem', sac);
    add(nov.otro_rem_c || 'Otros remunerativos', '', 'rem', otroRem);
    add(conv.nr_nombre || 'Suma no remunerativa', (dm - aus) + ' días', 'nr', nr);
    add('Antigüedad (no rem.)', fmtPct(pAnt * anios), 'nr', nrAntig);
    add((conv.pres_nombre || 'Presentismo') + ' (no rem.)', fmtPct(pPres), 'nr', nrPres);
    add(nov.otro_nr_c || 'Otros no remunerativos', '', 'nr', otroNR);
    add('Jubilación', fmtPct(p.ap_jub), 'desc', jub);
    add('Ley 19.032 (INSSJP)', fmtPct(p.ap_pami), 'desc', pami);
    add('Obra social', fmtPct(p.ap_os), 'desc', os);
    add(conv.sind_nombre || 'Cuota sindical', fmtPct(conv.sind_pct), 'desc', sind);
    add(conv.ap1_nombre || 'Aporte de convenio', fmtPct(conv.ap1_pct), 'desc', ap1);
    add(conv.ap2_nombre || 'Aporte de convenio', fmtPct(conv.ap2_pct), 'desc', ap2);
    add('Adelanto de haberes', '', 'desc', adelanto);
    add('Embargo judicial', '', 'desc', embargo);
    add(nov.otro_desc_c || 'Otros descuentos', '', 'desc', otroDesc);

    const avisos = [];
    if (!basicoMes) avisos.push('Básico en $0: la categoría no tiene escala y no hay básico pactado.');
    if (!esc && !num(emp.basico_pactado)) avisos.push('La categoría "' + (emp.categoria || '') + '" no existe en la escala del convenio.');
    if (neto < 0) avisos.push('El neto a cobrar es negativo.');

    return {
      anios, dias, basicoMes, valorHora,
      basico, antig, adic, adicFijo, pres, vacaciones, he50, he100, sac, otroRem, rem,
      nr, nrAntig, nrPres, otroNR, noRem,
      jub, pami, os, sind, ap1, ap2, adelanto, embargo, otroDesc, aportes, descuentos,
      bruto, neto, netoLetras: numeroALetras(neto),
      ssPct, ss, inssjp, contOS, art, scvo, contribs, totalContrib, costoTotal,
      comp, netoTrabajador, grafico, conceptos: L, avisos
    };
  }

  const api = { r2, num, fmt, fmtPct, parametrosIniciales, conveniosIniciales, convenioVacio, antiguedadAnios,
    cuitValido, formatoCuit, numeroALetras, liquidar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Calc = api;
})(this);

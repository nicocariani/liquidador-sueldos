/* Liquidador de Sueldos - interfaz */
(function () {
  'use strict';
  const C = window.Calc, R = window.Recibo, A = window.Almacen, E = window.Envio;

  // ================================================================ estado
  let DB = null;                     // todos los datos (se guardan en datos.json)
  const UI = Object.assign({ vista: 'inicio', empresaId: null, periodo: periodoActual(), convId: null, bajas: false }, leerUI());

  function periodoActual() { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function leerUI() { try { return JSON.parse(localStorage.getItem('liquidador-ui')) || {}; } catch (e) { return {}; } }
  function guardarUI() { try { localStorage.setItem('liquidador-ui', JSON.stringify(UI)); } catch (e) { /* sin almacenamiento local */ } }

  const datosVacios = () => ({ version: 1, parametros: C.parametrosIniciales(), convenios: C.conveniosIniciales(), empresas: [], envio: E.envioInicial() });
  const nuevoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ================================================================ utilidades
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = C.fmt;
  const pctTxt = (x) => (x == null || x === '' ? '' : String(C.r2(C.num(x) * 10000) / 100).replace('.', ','));

  /** Interpreta números escritos al estilo argentino: 1.050.000,50 / 1050000.5 / 8,33 */
  function parseNum(s) {
    s = String(s == null ? '' : s).trim().replace(/\$|\s|%/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    const n = Number(s);
    return isNaN(n) ? 0 : n;
  }

  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    if (ms !== 0) toast._t = setTimeout(() => (t.hidden = true), ms || 3500);
  }

  // ================================================================ íconos (trazos de Lucide, licencia ISC)
  const ICO = {
    inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    liquidar: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/>',
    empleados: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    empresas: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    convenios: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    parametros: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    datos: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>',
    correo: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    enviar: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    ver: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    bajar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    ok: '<path d="M20 6 9 17l-5-5"/>',
    alerta: '<path d="m10.29 3.86-8.47 14.14A2 2 0 0 0 3.53 21h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    editar: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
    flecha: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    carpeta: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    plata: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    reloj: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
  };
  const ico = (n, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICO[n] || '') + '</svg>';

  // ================================================================ guardado
  let tGuardar = null;
  function guardar() {
    clearTimeout(tGuardar);
    estado('Guardando…');
    tGuardar = setTimeout(async () => {
      try {
        const donde = await A.guardar(DB);
        const h = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        if (donde === 'carpeta') estado('✓ Guardado en carpeta "' + A.nombreCarpeta + '" · ' + h, 'ok');
        else estado('Guardado solo en este navegador · ' + h, 'alerta');
      } catch (e) {
        console.error(e);
        estado('⚠ Error al guardar', 'alerta');
        toast('No se pudo guardar: ' + e.message, 8000);
      }
    }, 400);
  }
  function estado(txt, clase) { const e = $('#estado'); e.textContent = txt; e.className = clase || ''; }

  // ================================================================ acceso a datos
  const empresa = () => DB.empresas.find((e) => e.id === UI.empresaId) || null;
  const convenio = (id) => DB.convenios.find((c) => c.id === id) || null;
  const empleadosDe = (emp, todos) => (emp.empleados || []).filter((e) => todos || e.activo !== false)
    .sort((a, b) => C.num(a.legajo) - C.num(b.legajo) || String(a.nombre).localeCompare(b.nombre));

  function periodoAnterior(p) { const [y, m] = p.split('-').map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function sumarMes(iso, n) { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); const f = new Date(y, m - 1 + n, Math.min(d, 28)); return f.toISOString().slice(0, 10); }

  /** Liquidación del período (se crea con los datos del mes anterior si no existe). */
  function liquidacion(emp, periodo) {
    emp.liquidaciones = emp.liquidaciones || {};
    if (!emp.liquidaciones[periodo]) {
      const ant = emp.liquidaciones[periodoAnterior(periodo)] || {};
      emp.liquidaciones[periodo] = {
        fecha_pago: ant.fecha_pago ? sumarMes(ant.fecha_pago, 1) : '',
        lugar_pago: ant.lugar_pago || emp.lugar_pago || '',
        dep_banco: ant.dep_banco || emp.banco || '',
        dep_periodo: R.periodoTxt(periodoAnterior(periodo)),
        dep_fecha: ant.dep_fecha ? sumarMes(ant.dep_fecha, 1) : '',
        novedades: {}
      };
    }
    return emp.liquidaciones[periodo];
  }
  const novedades = (liq, empId) => (liq.novedades[empId] = liq.novedades[empId] || {});
  const calcular = (emp, e, liq) => C.liquidar(e, convenio(e.convenioId), emp, DB.parametros, novedades(liq, e.id), UI.periodo);

  // ================================================================ navegación
  function ir(vista) { UI.vista = vista; guardarUI(); render(); }

  function renderBarra() {
    const sel = $('#sel-empresa');
    sel.innerHTML = DB.empresas.length
      ? DB.empresas.map((e) => '<option value="' + e.id + '"' + (e.id === UI.empresaId ? ' selected' : '') + '>' + esc(e.razon) + '</option>').join('')
      : '<option value="">(sin empresas)</option>';
    $('#sel-periodo').value = UI.periodo;
    $$('#menu button').forEach((b) => b.classList.toggle('activo', b.dataset.vista === UI.vista));
  }

  function render() {
    if (!empresa() && DB.empresas.length) UI.empresaId = DB.empresas[0].id;
    renderBarra();
    $('#pie-menu').textContent = 'Datos: ' + (A.estado === 'carpeta' ? 'carpeta "' + A.nombreCarpeta + '"' : A.estado === 'permiso' ? 'carpeta (falta permiso)' : 'este navegador');
    const v = $('#vista');
    const banner = bannerCarpeta();
    const vistas = { inicio: vistaInicio, correo: vistaCorreo, liquidar: vistaLiquidar, empleados: vistaEmpleados, empresas: vistaEmpresas, convenios: vistaConvenios, parametros: vistaParametros, datos: vistaDatos };
    v.innerHTML = banner + (vistas[UI.vista] || vistaInicio)();
    v.scrollTop = 0;
    if (UI.vista === 'convenios') prepararConvenios();
  }

  function bannerCarpeta() {
    if (!A.soportaCarpeta()) {
      return '<div class="aviso rojo">' + ico('alerta') + '<div><b>Este navegador no permite guardar en carpetas.</b> Los datos quedan solo dentro de este navegador y no se pueden guardar los PDF en la carpeta. ' +
        'Abrí el liquidador con <b>Microsoft Edge</b> o <b>Google Chrome</b> (clic derecho sobre Liquidador.html → Abrir con). Brave, Opera y Firefox no sirven para esto.</div></div>';
    }
    if (A.estado === 'permiso') {
      return '<div class="aviso amarillo"><div><b>La carpeta de datos "' + esc(A.nombreCarpeta) + '" necesita permiso.</b><br>' +
        'Por seguridad el navegador pide confirmación cada vez que se abre el liquidador.</div>' +
        '<div class="acciones"><button class="btn primario" data-accion="reconectar">Permitir acceso</button></div></div>';
    }
    if (A.estado === 'navegador' && DB.empresas.length) {
      return '<div class="aviso amarillo"><div><b>Los datos se están guardando solo en este navegador.</b> ' +
        'Conectá una carpeta (por ejemplo en OneDrive) para guardarlos como archivo, con respaldos y los PDF de los recibos.</div>' +
        (A.soportaCarpeta() ? '<div class="acciones"><button class="btn primario" data-accion="elegir-carpeta">Elegir carpeta</button></div>' : '') + '</div>';
    }
    return '';
  }

  // ================================================================ formularios genéricos
  // t: txt | num | int | pct | money | date | bool | sel | area
  function campo(spec, obj) {
    const v = obj[spec.k];
    const attrs = 'data-k="' + spec.k + '" data-t="' + spec.t + '"';
    const ayuda = spec.ayuda ? '<small class="ayuda">' + esc(spec.ayuda) + '</small>' : '';
    if (spec.t === 'bool') {
      return '<label class="campo check' + (spec.ancho ? ' ancho' : '') + '"><input type="checkbox" ' + attrs + (v ? ' checked' : '') + '><span>' + esc(spec.l) + '</span>' + ayuda + '</label>';
    }
    let input;
    if (spec.t === 'sel') {
      input = '<select ' + attrs + '>' + spec.op.map((o) => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(txt) + '</option>'; }).join('') + '</select>';
    } else if (spec.t === 'area') {
      input = '<textarea ' + attrs + '>' + esc(v) + '</textarea>';
    } else if (spec.t === 'date') {
      input = '<input type="date" ' + attrs + ' value="' + esc(v) + '">';
    } else {
      const shown = spec.t === 'pct' ? pctTxt(v) : spec.t === 'money' ? (C.num(v) ? fmt(v) : '') : spec.t === 'num' || spec.t === 'int' ? (C.num(v) ? String(v).replace('.', ',') : '') : (v == null ? '' : v);
      const num = ['pct', 'money', 'num', 'int'].includes(spec.t);
      input = '<input type="text" ' + attrs + (num ? ' class="num" inputmode="decimal"' : '') + ' value="' + esc(shown) + '"' + (spec.ph ? ' placeholder="' + esc(spec.ph) + '"' : '') + '>' + (spec.t === 'pct' ? '' : '');
    }
    return '<label class="campo' + (spec.ancho ? ' ancho' : '') + '"><span>' + esc(spec.l) + (spec.t === 'pct' ? ' (%)' : spec.t === 'money' ? ' ($)' : '') + '</span>' + input + ayuda + '</label>';
  }
  function leerCampo(el) {
    const t = el.dataset.t;
    if (t === 'bool') return el.checked;
    if (t === 'pct') return C.r2(parseNum(el.value) * 100) / 10000;
    if (t === 'money' || t === 'num') return parseNum(el.value);
    if (t === 'int') return Math.round(parseNum(el.value));
    return el.value.trim();
  }
  function formatearCampo(el) {
    const t = el.dataset.t, v = leerCampo(el);
    if (t === 'money') el.value = v ? fmt(v) : '';
    else if (t === 'pct') el.value = pctTxt(v);
    else if (t === 'num' || t === 'int') el.value = v ? String(v).replace('.', ',') : '';
  }
  const grupos = (specs, obj) => specs.map((s) => s.sec ? (s.fin ? '' : '') : campo(s, obj)).join('');
  function fieldsets(specs, obj) {
    let html = '', abierto = false;
    specs.forEach((s) => {
      if (s.sec) { if (abierto) html += '</div></fieldset>'; html += '<fieldset><legend>' + esc(s.sec) + '</legend><div class="campos">'; abierto = true; }
      else html += campo(s, obj);
    });
    return html + (abierto ? '</div></fieldset>' : '');
  }

  // ================================================================ modal
  let modalCerrar = null;
  function modal(titulo, cuerpo, botones, opciones) {
    $('#modal-titulo').textContent = titulo;
    $('#modal-cuerpo').innerHTML = cuerpo;
    $('#modal-pie').innerHTML = botones || '';
    $('.modal-caja').classList.toggle('grande', !!(opciones && opciones.grande));
    $('#modal').hidden = false;
    modalCerrar = (opciones && opciones.alCerrar) || null;
    const f = $('#modal-cuerpo input, #modal-cuerpo select');
    if (f && !(opciones && opciones.sinFoco)) f.focus();
  }
  function cerrarModal() { $('#modal').hidden = true; $('#modal-cuerpo').innerHTML = ''; if (modalCerrar) { const f = modalCerrar; modalCerrar = null; f(); } }
  function leerModal(obj) { $$('#modal-cuerpo [data-k]').forEach((el) => { obj[el.dataset.k] = leerCampo(el); }); return obj; }

  // ================================================================ BIENVENIDA
  function bienvenida() {
    return '<div class="bienvenida tarjeta"><h2>Bienvenido al Liquidador de Sueldos</h2>' +
      '<p class="sub">Para empezar, elegí dónde guardar los datos. Se recomienda una carpeta de OneDrive: ahí quedan los datos, los respaldos automáticos y los recibos en PDF.</p>' +
      '<div class="opciones">' +
      (A.soportaCarpeta() ? '<button class="opcion" data-accion="elegir-carpeta">' + ico('carpeta') + '<b>Elegir carpeta de datos</b>Si la carpeta ya tiene datos del liquidador, se abren.</button>' : '') +
      '<button class="opcion" data-accion="nueva-empresa">' + ico('empresas') + '<b>Crear la primera empresa</b>Cargar un cliente y sus empleados desde cero.</button>' +
      '<button class="opcion" data-accion="ejemplo">' + ico('liquidar') + '<b>Cargar datos de ejemplo</b>Dos empresas de prueba (comercio y gastronomía) para conocer el sistema.</button>' +
      '</div>' + (A.soportaCarpeta() ? '' : '<p class="aviso amarillo">Este navegador no permite guardar en carpetas. Usá Microsoft Edge o Google Chrome.</p>') + '</div>';
  }

  // ================================================================ LIQUIDAR MES
  function vistaLiquidar() {
    const emp = empresa();
    if (!emp) return bienvenida();
    const liq = liquidacion(emp, UI.periodo);
    const lista = empleadosDe(emp);
    const res = lista.map((e) => ({ e, r: calcular(emp, e, liq) }));
    const est = estadoMes(emp, UI.periodo);

    const avisos = [];
    if (!liq.fecha_pago) avisos.push('Falta la fecha de pago del período.');
    if (!liq.dep_banco || !liq.dep_fecha) avisos.push('Faltan los datos del último depósito de aportes (obligatorios en el recibo).');
    res.forEach(({ e, r }) => r.avisos.forEach((a) => avisos.push('Legajo ' + esc(e.legajo) + ' · ' + esc(e.nombre) + ': ' + esc(a))));
    const convVerif = [...new Set(lista.map((e) => convenio(e.convenioId)).filter((c) => c && c.verificar).map((c) => c.nombre))];
    if (convVerif.length) avisos.push('Convenio(s) con valores marcados "a verificar": ' + esc(convVerif.join(', ')) + '. Revisalos en Convenios y escalas.');

    const specsLiq = [
      { k: 'fecha_pago', l: 'Fecha de pago', t: 'date' }, { k: 'lugar_pago', l: 'Lugar de pago', t: 'txt' },
      { k: 'dep_banco', l: 'Último depósito de aportes: banco', t: 'txt' }, { k: 'dep_periodo', l: 'Período depositado', t: 'txt' },
      { k: 'dep_fecha', l: 'Fecha del depósito', t: 'date' }
    ];
    const datosOk = liq.fecha_pago && liq.dep_banco && liq.dep_fecha;

    // Encabezado con los tres pasos del mes
    const paso = (n, titulo, detalle, hecho) => '<div class="paso' + (hecho ? ' hecho' : '') + '"><span class="num">' + (hecho ? ico('ok') : n) + '</span><div><b>' + titulo + '</b><small>' + detalle + '</small></div></div>';
    let html = '<div class="encabezado"><div><div class="sub">' + esc(emp.razon) + ' · CUIT ' + esc(C.formatoCuit(emp.cuit)) + '</div><h1>Liquidación de ' + esc(R.periodoTxt(UI.periodo)) + '</h1></div>' +
      '<div class="pasos">' +
      paso(1, 'Datos del mes', datosOk ? 'Completos' : 'Faltan datos', datosOk) +
      paso(2, 'Novedades', avisos.length ? avisos.length + ' para revisar' : lista.length + ' empleado' + (lista.length === 1 ? '' : 's'), lista.length && !avisos.length) +
      paso(3, 'Emitir y enviar', est.enviados ? est.enviados + ' de ' + lista.length + ' por mail' : liq.emitidos ? 'PDF generados' : 'Pendiente', lista.length && est.enviados >= lista.length) +
      '</div></div>';

    html += '<div class="tarjeta"><div class="cab"><h3>1 · Datos del mes</h3><span class="sub">Se arrastran solos del mes anterior; revisá que estén bien.</span></div>' +
      '<div class="campos" data-form="liq">' + specsLiq.map((s) => campo(s, liq)).join('') + '</div></div>';

    if (avisos.length) html += '<div class="aviso amarillo">' + ico('alerta') + '<div><b>Revisar antes de emitir los recibos</b><ul>' + avisos.map((a) => '<li>' + a + '</li>').join('') + '</ul></div></div>';

    if (!lista.length) {
      return html + '<div class="tarjeta vacio"><p>Esta empresa todavía no tiene empleados activos.</p><button class="btn primario" data-accion="nuevo-empleado">' + ico('mas') + 'Agregar empleado</button></div>';
    }

    html += '<div class="tarjeta"><div class="cab"><h3>2 · Novedades del mes</h3><span class="sub">Escribí y se recalcula al instante. Enter baja a la fila siguiente.</span></div>' +
      '<div class="desplazable"><table class="tabla" data-form="nov"><thead><tr>' +
      '<th>Leg.</th><th>Empleado</th><th class="c" title="Días de vacaciones gozadas">Vacac.<br>días</th><th class="c" title="Días de ausencia injustificada (descuentan y quitan presentismo)">Ausenc.<br>días</th>' +
      '<th class="c">Hs extra<br>50%</th><th class="c">Hs extra<br>100%</th><th class="c">Otras<br>novedades</th>' +
      '<th class="n">Bruto</th><th class="n">Descuentos</th><th class="n">Neto</th><th class="n">Costo laboral</th><th class="c">Mail</th><th></th></tr></thead><tbody>';
    res.forEach(({ e, r }, i) => {
      const nov = novedades(liq, e.id);
      const cant = ['sac_mr', 'otro_rem', 'otro_nr', 'adelanto', 'embargo', 'otro_desc'].filter((k) => C.num(nov[k])).length;
      const conv = convenio(e.convenioId);
      const inp = (k) => '<input type="text" class="num in-corto" inputmode="decimal" data-emp="' + e.id + '" data-k="' + k + '" data-t="num" value="' + (C.num(nov[k]) ? String(nov[k]).replace('.', ',') : '') + '">';
      html += '<tr data-fila="' + e.id + '"><td class="tenue">' + esc(e.legajo) + '</td><td class="emp">' + esc(e.nombre) + '<small>' + esc(conv ? conv.nombre : '¿convenio?') + ' · ' + esc(e.categoria) + (r.avisos.length ? ' <span class="chip naranja">revisar</span>' : '') + '</small></td>' +
        '<td class="c">' + inp('vac') + '</td><td class="c">' + inp('aus') + '</td><td class="c">' + inp('he50') + '</td><td class="c">' + inp('he100') + '</td>' +
        '<td class="c"><button class="btn chico" data-accion="mas-novedades" data-emp="' + e.id + '">' + (cant ? cant + ' cargada' + (cant > 1 ? 's' : '') : 'Agregar') + '</button></td>' +
        '<td class="n" data-v="bruto">' + fmt(r.bruto) + '</td><td class="n" data-v="descuentos">' + fmt(r.descuentos) + '</td><td class="n neto" data-v="neto">' + fmt(r.neto) + '</td><td class="n" data-v="costoTotal">' + fmt(r.costoTotal) + '</td>' +
        '<td class="c">' + estadoMailHTML(e, liq) + '</td>' +
        '<td><button class="btn icono" data-accion="ver-recibo" data-i="' + i + '" title="Ver recibo">' + ico('ver') + '</button></td></tr>';
    });
    html += '</tbody><tfoot><tr><td></td><td>Total (' + lista.length + ' empleados)</td><td colspan="5"></td>' +
      ['bruto', 'descuentos', 'neto', 'costoTotal'].map((k) => '<td class="n" data-t-total="' + k + '">' + fmt(res.reduce((s, x) => s + x.r[k], 0)) + '</td>').join('') + '<td colspan="2"></td></tr></tfoot></table></div></div>';

    // Paso 3
    const sinMail = lista.filter((e) => !E.emailValido(e.email)).length;
    html += '<div class="tarjeta destacada"><div class="cab"><div><h3>3 · Emitir y enviar</h3><div class="sub">' +
      (liq.emitidos ? 'PDF generados el ' + esc(new Date(liq.emitidos.fecha).toLocaleString('es-AR')) + '. ' : '') +
      (est.enviados ? est.enviados + ' de ' + lista.length + ' recibos ya salieron por mail (enviados o en Borradores). ' : '') +
      (sinMail ? sinMail + ' empleado' + (sinMail > 1 ? 's' : '') + ' sin mail cargado.' : '') + '</div></div>' +
      '<div class="acciones"><button class="btn" data-accion="ver-recibo" data-i="0">' + ico('ver') + 'Revisar recibos</button>' +
      '<button class="btn" data-accion="csv">' + ico('bajar') + 'Resumen CSV</button>' +
      '<button class="btn" data-accion="generar">' + ico('pdf') + 'Guardar PDF (' + lista.length + ')</button>' +
      '<button class="btn primario" data-accion="enviar-mails">' + ico('enviar') + 'Enviar por mail</button></div></div></div>';

    html += '<div id="resumen">' + resumenHTML(emp, res) + '</div>';
    return html;
  }

  /** Estado del mes de una empresa: cuántos recibos se enviaron, etc. */
  function estadoMes(emp, periodo) {
    const liq = (emp.liquidaciones || {})[periodo];
    const lista = empleadosDe(emp);
    const env = (liq && liq.envios) || {};
    const enviados = lista.filter((e) => env[e.id] && env[e.id].ok).length;
    return { existe: !!liq, emitidos: !!(liq && liq.emitidos), enviados, total: lista.length };
  }

  function estadoMailHTML(e, liq) {
    const env = (liq.envios || {})[e.id];
    if (env && env.ok) return '<span class="estado-mail ok" title="' + esc((env.modo === 'enviar' ? 'Enviado a ' : 'Borrador para ') + env.para + ' el ' + new Date(env.fecha).toLocaleString('es-AR')) + '">' + ico('ok') + (env.modo === 'enviar' ? 'Enviado' : 'Borrador') + '</span>';
    if (env && env.error) return '<span class="estado-mail error" title="' + esc(env.error) + '">' + ico('alerta') + 'Error</span>';
    if (!E.emailValido(e.email)) return '<span class="estado-mail falta" title="Cargar el mail en Empleados">Sin mail</span>';
    return '<span class="estado-mail pendiente" title="' + esc(e.email) + '">Pendiente</span>';
  }

  function resumenHTML(emp, res) {
    const sum = (f) => C.r2(res.reduce((s, x) => s + f(x.r), 0));
    const filas = [
      ['Remuneraciones', null], ['Total remunerativo', sum((r) => r.rem)], ['Total no remunerativo', sum((r) => r.noRem)],
      ['Aportes del trabajador', null], ['Jubilación', sum((r) => r.jub)], ['Ley 19.032', sum((r) => r.pami)], ['Obra social', sum((r) => r.os)],
      ['Sindicato', sum((r) => r.sind)], ['Aportes de convenio', sum((r) => r.ap1 + r.ap2)], ['Adelantos, embargos y otros', sum((r) => r.adelanto + r.embargo + r.otroDesc)],
      ['Contribuciones del empleador', null], ['Seguridad social', sum((r) => r.ss)], ['Obra social', sum((r) => r.contOS)], ['ART', sum((r) => r.art)],
      ['Seguro de vida obligatorio', sum((r) => r.scvo)], ['Contribuciones de convenio', sum((r) => r.contribs.filter((c) => c.convenio).reduce((s, c) => s + c.monto, 0))]
    ];
    const porConv = {};
    res.forEach(({ e, r }) => {
      const n = (convenio(e.convenioId) || {}).nombre || '¿?';
      const o = porConv[n] = porConv[n] || { n: 0, rem: 0, nr: 0, sind: 0, ap: 0, contr: 0, neto: 0, costo: 0 };
      o.n++; o.rem += r.rem; o.nr += r.noRem; o.sind += r.sind; o.ap += r.ap1 + r.ap2;
      o.contr += r.contribs.filter((c) => c.convenio).reduce((s, c) => s + c.monto, 0); o.neto += r.neto; o.costo += r.costoTotal;
    });
    return '<div class="kpis">' +
      [['Neto a pagar', sum((r) => r.neto)], ['Total bruto', sum((r) => r.bruto)], ['Contribuciones', sum((r) => r.totalContrib)], ['Costo laboral total', sum((r) => r.costoTotal)]]
        .map(([l, v]) => '<div class="kpi"><span>' + l + '</span><b>$ ' + fmt(v) + '</b></div>').join('') + '</div>' +
      '<div class="tarjeta"><div class="cab"><h3>Resumen del período</h3><span class="sub">Para el F.931, boletas sindicales y el asiento contable</span></div>' +
      '<div class="dos-col" style="grid-template-columns: minmax(260px, 380px) 1fr"><table class="tabla"><tbody>' +
      filas.map(([l, v]) => v === null ? '<tr><th colspan="2">' + l + '</th></tr>' : '<tr><td>' + l + '</td><td class="n">' + fmt(v) + '</td></tr>').join('') +
      '</tbody></table><div class="desplazable"><table class="tabla"><thead><tr><th>Convenio</th><th class="n">Empl.</th><th class="n">Remunerativo</th><th class="n">No rem.</th><th class="n">Sindicato</th><th class="n">Aportes conv.</th><th class="n">Contrib. conv.</th><th class="n">Neto</th><th class="n">Costo</th></tr></thead><tbody>' +
      Object.entries(porConv).map(([n, o]) => '<tr><td>' + esc(n) + '</td><td class="n">' + o.n + '</td>' + ['rem', 'nr', 'sind', 'ap', 'contr', 'neto', 'costo'].map((k) => '<td class="n">' + fmt(o[k]) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div></div></div>';
  }

  /** Recalcula una fila y los totales sin redibujar la tabla (para no perder el foco al tipear). */
  function actualizarFila(empId) {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo);
    const lista = empleadosDe(emp);
    const res = lista.map((e) => ({ e, r: calcular(emp, e, liq) }));
    const x = res.find((o) => o.e.id === empId);
    const tr = $('tr[data-fila="' + empId + '"]');
    if (x && tr) $$('[data-v]', tr).forEach((td) => (td.textContent = fmt(x.r[td.dataset.v])));
    $$('[data-t-total]').forEach((td) => (td.textContent = fmt(res.reduce((s, o) => s + o.r[td.dataset.tTotal], 0))));
    const resu = $('#resumen');
    if (resu) resu.innerHTML = resumenHTML(emp, res);
  }

  function modalNovedades(empId) {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), e = emp.empleados.find((x) => x.id === empId), nov = novedades(liq, empId);
    const specs = [
      { sec: 'Sueldo anual complementario (aguinaldo)' },
      { k: 'sac_mr', l: 'Mejor remuneración mensual del semestre', t: 'money' },
      { k: 'sac_dias', l: 'Días trabajados en el semestre (máx. 180)', t: 'int' },
      { sec: 'Otros conceptos' },
      { k: 'otro_rem_c', l: 'Otro remunerativo: concepto', t: 'txt', ph: 'Ej.: Bono por objetivos' }, { k: 'otro_rem', l: 'Importe', t: 'money' },
      { k: 'otro_nr_c', l: 'Otro no remunerativo: concepto', t: 'txt' }, { k: 'otro_nr', l: 'Importe', t: 'money' },
      { sec: 'Descuentos' },
      { k: 'adelanto', l: 'Adelanto de haberes', t: 'money' }, { k: 'embargo', l: 'Embargo judicial', t: 'money' },
      { k: 'otro_desc_c', l: 'Otro descuento: concepto', t: 'txt' }, { k: 'otro_desc', l: 'Importe', t: 'money' }
    ];
    modal('Novedades de ' + e.nombre + ' · ' + R.periodoTxt(UI.periodo), fieldsets(specs, nov),
      '<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" data-accion="guardar-novedades" data-emp="' + empId + '">Guardar</button>');
  }

  // ---------------------------------------------------------------- recibos
  function datosRecibo(emp, e, liq) {
    return { empresa: emp, emp: e, conv: convenio(e.convenioId), liq, periodo: UI.periodo, r: calcular(emp, e, liq) };
  }
  // Nombre compatible con el portal de recibos: {cuil}_{periodo} al principio,
  // para que el portal identifique al empleado y el mes sin intervención, y el
  // apellido y nombre al final para poder reconocer el archivo a simple vista.
  // Si el empleado todavía no tiene CUIL, se usa el formato anterior.
  const nombreArchivo = (e) => {
    const cuil = String(e.cuil || '').replace(/\D/g, '');
    return cuil.length === 11
      ? cuil + '_' + UI.periodo + ' - ' + e.nombre
      : e.legajo + ' - ' + e.nombre;
  };

  function verRecibo(i) {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), lista = empleadosDe(emp);
    if (!lista.length) return;
    i = (i + lista.length) % lista.length;
    const e = lista[i];
    const yaAbierto = !$('#modal').hidden && $('#modal-cuerpo canvas');
    const pie = '<div class="izq"><button class="btn" data-accion="ver-recibo" data-i="' + (i - 1) + '">◀ Anterior</button><span class="sub">' + (i + 1) + ' de ' + lista.length + '</span>' +
      '<button class="btn" data-accion="ver-recibo" data-i="' + (i + 1) + '">Siguiente ▶</button></div>' +
      '<button class="btn" data-accion="descargar-pdf" data-emp="' + e.id + '">⬇ Descargar PDF</button>' +
      (A.estado === 'carpeta' ? '<button class="btn primario" data-accion="guardar-pdf" data-emp="' + e.id + '">Guardar PDF en la carpeta</button>' : '');
    if (yaAbierto) { $('#modal-titulo').textContent = 'Recibo · ' + e.nombre; $('#modal-pie').innerHTML = pie; }
    else modal('Recibo · ' + e.nombre, '<canvas class="recibo"></canvas>', pie, { grande: true, sinFoco: true });
    // que la hoja entera (A4 apaisada) entre en la ventana, a lo ancho y a lo alto
    const ancho = Math.min(1140, $('#modal-cuerpo').clientWidth - 40, (window.innerHeight - 190) * 297 / 210);
    R.reciboCanvas($('#modal-cuerpo canvas'), datosRecibo(emp, e, liq), ancho);
  }

  async function pdfDe(empId, enCarpeta) {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), e = emp.empleados.find((x) => x.id === empId);
    const doc = R.reciboPDF(datosRecibo(emp, e, liq));
    if (enCarpeta) {
      const ruta = await A.guardarPDF(emp.razon, UI.periodo, nombreArchivo(e), doc.output('blob'));
      toast('Guardado: ' + ruta, 5000);
    } else {
      doc.save(A.limpiar(nombreArchivo(e)) + '.pdf');
    }
  }

  async function generarTodos() {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), lista = empleadosDe(emp);
    const conAvisos = lista.filter((e) => calcular(emp, e, liq).avisos.length).length;
    if (A.estado === 'permiso') { const d = await A.reconectar(); if (!d && A.estado !== 'carpeta') return; }
    const enCarpeta = A.estado === 'carpeta';
    let msg = 'Se van a generar ' + lista.length + ' recibos de ' + R.periodoTxt(UI.periodo) + '.';
    if (conAvisos) msg += '\n\nAtención: ' + conAvisos + ' empleado(s) tienen observaciones.';
    msg += enCarpeta ? '\n\nSe guardan en: ' + A.nombreCarpeta + '/Recibos/' + A.limpiar(emp.razon) + '/' + UI.periodo + '/' : '\n\nNo hay carpeta conectada: el navegador va a descargar un PDF por empleado.';
    if (!confirm(msg)) return;
    let n = 0;
    for (const e of lista) {
      toast('Generando recibo ' + (n + 1) + ' de ' + lista.length + '…', 0);
      await new Promise((ok) => setTimeout(ok, 10));
      await pdfDe(e.id, enCarpeta);
      n++;
    }
    liq.emitidos = { fecha: new Date().toISOString(), cantidad: n };
    guardar();
    render();
    toast('✓ ' + n + ' recibos generados' + (enCarpeta ? ' en Recibos/' + A.limpiar(emp.razon) + '/' + UI.periodo : ''), 7000);
  }

  function exportarCSV() {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo);
    const n = (x) => C.r2(x).toFixed(2).replace('.', ',');
    const cab = ['Legajo', 'Apellido y nombre', 'CUIL', 'Convenio', 'Categoría', 'Días', 'Remunerativo', 'No remunerativo', 'Jubilación', 'Ley 19.032', 'Obra social', 'Sindicato', 'Aportes convenio', 'Adelantos/embargos/otros', 'Total descuentos', 'Neto', 'Contrib. seg. social', 'Contrib. obra social', 'ART', 'SCVO', 'Contrib. convenio', 'Total contribuciones', 'Costo laboral'];
    const filas = empleadosDe(emp).map((e) => {
      const r = calcular(emp, e, liq);
      return [e.legajo, e.nombre, C.formatoCuit(e.cuil), (convenio(e.convenioId) || {}).nombre, e.categoria, r.dias, n(r.rem), n(r.noRem), n(r.jub), n(r.pami), n(r.os), n(r.sind), n(r.ap1 + r.ap2),
        n(r.adelanto + r.embargo + r.otroDesc), n(r.descuentos), n(r.neto), n(r.ss), n(r.contOS), n(r.art), n(r.scvo),
        n(r.contribs.filter((c) => c.convenio).reduce((s, c) => s + c.monto, 0)), n(r.totalContrib), n(r.costoTotal)];
    });
    const csv = '﻿' + [cab].concat(filas).map((f) => f.map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Resumen ' + A.limpiar(emp.razon) + ' ' + UI.periodo + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ================================================================ INICIO (tablero del mes)
  function vistaInicio() {
    if (!DB.empresas.length) return bienvenida();
    const filas = DB.empresas.map((emp) => {
      const liq = (emp.liquidaciones || {})[UI.periodo];
      const lista = empleadosDe(emp);
      const res = liq ? lista.map((e) => calcular(emp, e, liq)) : [];
      const est = estadoMes(emp, UI.periodo);
      const avisos = res.reduce((s, r) => s + r.avisos.length, 0) + (liq && (!liq.fecha_pago || !liq.dep_fecha) ? 1 : 0);
      return { emp, lista, liq, est, avisos, neto: res.reduce((s, r) => s + r.neto, 0), costo: res.reduce((s, r) => s + r.costoTotal, 0) };
    });
    const tot = (f) => filas.reduce((s, x) => s + f(x), 0);
    const empleadosTot = tot((x) => x.lista.length), enviadosTot = tot((x) => x.est.enviados);
    const terminadas = filas.filter((x) => x.lista.length && x.est.enviados >= x.lista.length).length;

    const kpi = (icono, l, v, extra) => '<div class="kpi">' + ico(icono) + '<div><span>' + l + '</span><b>' + v + '</b>' + (extra ? '<small>' + extra + '</small>' : '') + '</div></div>';
    let html = '<div class="encabezado"><div><div class="sub">Tablero del mes</div><h1>' + esc(R.periodoTxt(UI.periodo)) + '</h1></div></div>' +
      '<div class="kpis">' +
      kpi('empresas', 'Clientes terminados', terminadas + ' de ' + filas.length, 'recibos enviados a todos') +
      kpi('enviar', 'Recibos por mail', enviadosTot + ' de ' + empleadosTot, empleadosTot - enviadosTot ? (empleadosTot - enviadosTot) + ' pendientes' : 'nada pendiente') +
      kpi('plata', 'Neto a pagar', '$ ' + fmt(tot((x) => x.neto)), 'de las liquidaciones abiertas') +
      kpi('empleados', 'Costo laboral', '$ ' + fmt(tot((x) => x.costo)), 'bruto + contribuciones') + '</div>';

    html += '<div class="tarjeta"><div class="cab"><h3>Clientes</h3><span class="sub">Estado de ' + esc(R.periodoTxt(UI.periodo)) + '. Cambiá el período arriba para ver otro mes.</span>' +
      '<div class="acciones"><button class="btn" data-accion="nueva-empresa">' + ico('mas') + 'Nueva empresa</button></div></div>' +
      '<div class="desplazable"><table class="tabla"><thead><tr><th>Empresa</th><th class="n">Empleados</th><th>Estado</th><th class="n">Neto</th><th class="n">Costo laboral</th><th></th></tr></thead><tbody>';
    filas.forEach((x) => {
      let estado;
      if (!x.lista.length) estado = '<span class="chip">Sin empleados</span>';
      else if (x.est.enviados >= x.lista.length) estado = '<span class="chip verde">' + ico('ok') + 'Enviado</span>';
      else if (x.est.enviados) estado = '<span class="chip azul">Por mail ' + x.est.enviados + ' de ' + x.lista.length + '</span>';
      else if (x.est.emitidos) estado = '<span class="chip azul">PDF generados</span>';
      else if (x.liq) estado = '<span class="chip amarillo">En curso</span>';
      else estado = '<span class="chip">Sin empezar</span>';
      if (x.avisos) estado += ' <span class="chip naranja" title="Hay observaciones para revisar">' + x.avisos + ' a revisar</span>';
      html += '<tr><td><b>' + esc(x.emp.razon) + '</b><small class="sub bloque">CUIT ' + esc(C.formatoCuit(x.emp.cuit)) + '</small></td><td class="n">' + x.lista.length + '</td><td>' + estado + '</td>' +
        '<td class="n">' + (x.liq ? fmt(x.neto) : '<span class="tenue">—</span>') + '</td><td class="n">' + (x.liq ? fmt(x.costo) : '<span class="tenue">—</span>') + '</td>' +
        '<td class="n"><button class="btn chico' + (x.est.enviados >= x.lista.length && x.lista.length ? '' : ' primario') + '" data-accion="usar-empresa" data-id="' + x.emp.id + '">' + (x.liq ? 'Abrir' : 'Liquidar') + ico('flecha') + '</button></td></tr>';
    });
    html += '</tbody></table></div></div>';

    if (!DB.envio.url) {
      html += '<div class="aviso azul">' + ico('correo') + '<div><b>Configurá el envío por Gmail</b><br>Así los recibos salen por mail a cada empleado con un clic, sin descargar ni adjuntar a mano.</div>' +
        '<div class="acciones"><button class="btn primario" data-vista="correo">Configurar</button></div></div>';
    }
    return html;
  }

  // ================================================================ ENVÍO POR MAIL: configuración
  const specsEnvio = [
    { sec: 'Conexión con Gmail' },
    { k: 'url', l: 'URL de la aplicación web del script', t: 'txt', ph: 'https://script.google.com/macros/s/…/exec', ancho: true },
    { k: 'clave', l: 'Clave (la misma del script)', t: 'txt' },
    { k: 'modo', l: 'Al enviar', t: 'sel', op: [['borrador', 'Dejar en Borradores (para revisar)'], ['enviar', 'Enviar directamente']] },
    { sec: 'Mensaje' },
    { k: 'remitente', l: 'Nombre del remitente', t: 'txt', ph: "Ej.: Estudio D'Acunto & Asociados" },
    { k: 'asunto', l: 'Asunto', t: 'txt', ancho: true },
    { k: 'cuerpo', l: 'Texto del mail', t: 'area', ancho: true, ayuda: 'Podés usar: {nombre} {periodo} {empresa} {neto} {remitente}' }
  ];
  function vistaCorreo() {
    const cfg = DB.envio;
    const listo = cfg.url && cfg.clave;
    return '<div class="encabezado"><div><div class="sub">Configuración</div><h1>Envío de recibos por mail</h1></div></div>' +
      '<div class="dos-col ancha"><div>' +
      '<div class="tarjeta"><div class="cab"><h3>Datos del envío</h3>' + (listo ? '<span class="chip verde">' + ico('ok') + 'Configurado</span>' : '<span class="chip naranja">Falta configurar</span>') +
      '<div class="acciones"><button class="btn" data-accion="probar-envio"' + (listo ? '' : ' disabled') + '>Probar conexión</button></div></div>' +
      '<div data-form="envio">' + fieldsets(specsEnvio, cfg) + '</div><div id="prueba-envio"></div></div>' +
      '<div class="tarjeta"><div class="cab"><h3>Vista previa</h3><span class="sub">Con el primer empleado de la empresa seleccionada</span></div><div id="previa-mail">' + previaMail() + '</div></div>' +
      '</div><div>' +
      '<div class="tarjeta guia"><div class="cab"><h3>Cómo se configura (una sola vez)</h3></div><ol>' +
      '<li>Entrá a <b>script.google.com</b> con la cuenta de Gmail del estudio y creá un <b>Nuevo proyecto</b>.</li>' +
      '<li>Borrá lo que aparece y pegá el código del script. <button class="link" data-accion="copiar-script">Copiar el código</button> (también está en la carpeta <b>gmail/Codigo.gs</b>).</li>' +
      '<li>En el código, cambiá <code>CAMBIAR-ESTA-CLAVE</code> por una clave propia y guardá.</li>' +
      '<li><b>Implementar → Nueva implementación → Aplicación web</b>. Ejecutar como: <b>Yo</b>. Quién tiene acceso: <b>Cualquier usuario</b>.</li>' +
      '<li>Autorizá los permisos de Gmail que pide Google.</li>' +
      '<li>Copiá la <b>URL de la aplicación web</b> (termina en /exec), pegala acá junto con la clave y tocá <b>Probar conexión</b>.</li></ol>' +
      '<p class="sub">Los mails salen de esa cuenta de Gmail y quedan en Enviados (o en Borradores, según lo elegido). El liquidador nunca ve la contraseña. ' +
      'Cupo diario de Gmail: 100 destinatarios en cuentas gratuitas y 1.500 en Google Workspace.</p></div>' +
      '</div></div>';
  }

  function varsMail(emp, e, r) {
    return { nombre: nombrePila(e.nombre), apellido_nombre: e.nombre, periodo: R.periodoTxt(UI.periodo), empresa: emp.razon, neto: '$ ' + fmt(r.neto), remitente: DB.envio.remitente || '' };
  }
  // "Gómez, Juan Carlos" -> "Juan Carlos"; "JUAN GOMEZ" -> "Juan Gomez"
  function nombrePila(n) {
    let s = String(n || '').trim();
    if (s.includes(',')) s = s.split(',').slice(1).join(',').trim();
    return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  }
  function previaMail() {
    const emp = empresa(), e = emp && empleadosDe(emp)[0];
    if (!e) return '<p class="sub">Cargá una empresa con empleados para ver cómo queda el mail.</p>';
    const r = calcular(emp, e, liquidacion(emp, UI.periodo)), v = varsMail(emp, e, r);
    return '<div class="mail-previa"><div><span>Para</span>' + esc(e.email || '(sin mail cargado)') + '</div>' +
      '<div><span>Asunto</span>' + esc(E.plantilla(DB.envio.asunto, v)) + '</div>' +
      '<div><span>Adjunto</span>' + ico('pdf') + esc(A.limpiar(nombreArchivo(e))) + '.pdf</div>' +
      '<pre>' + esc(E.plantilla(DB.envio.cuerpo, v)) + '</pre></div>';
  }

  async function probarEnvio() {
    const out = $('#prueba-envio');
    out.innerHTML = '<div class="aviso azul">' + ico('reloj') + '<div>Probando la conexión con Google…</div></div>';
    try {
      const d = await E.llamar(DB.envio.url, { accion: 'probar', clave: DB.envio.clave });
      out.innerHTML = '<div class="aviso verde">' + ico('ok') + '<div><b>Conexión correcta.</b> Los mails van a salir de <b>' + esc(d.cuenta || 'la cuenta del script') + '</b>. ' +
        (d.cupo != null ? 'Cupo disponible hoy: ' + d.cupo + ' destinatarios.' : '') + '</div></div>';
    } catch (e) {
      out.innerHTML = '<div class="aviso rojo">' + ico('alerta') + '<div><b>No se pudo conectar.</b><br>' + esc(e.message) + '</div></div>';
    }
  }

  // ================================================================ ENVÍO POR MAIL: enviar los recibos del mes
  function modalEnvio() {
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), lista = empleadosDe(emp);
    if (!DB.envio.url || !DB.envio.clave) {
      return modal('Falta configurar el envío', '<p>Para mandar los recibos por mail hay que conectar la cuenta de Gmail del estudio una sola vez.</p>',
        '<button class="btn" data-cerrar>Cerrar</button><button class="btn primario" data-accion="ir-correo">Configurar ahora</button>');
    }
    liq.envios = liq.envios || {};
    const filas = lista.map((e) => {
      const env = liq.envios[e.id], valido = E.emailValido(e.email), yaOk = env && env.ok;
      return '<tr data-envio="' + e.id + '"><td class="c"><input type="checkbox" class="chk-envio" value="' + e.id + '"' + (valido ? '' : ' disabled') + (valido && !yaOk ? ' checked' : '') + '></td>' +
        '<td>' + esc(e.nombre) + '</td><td>' + (valido ? esc(e.email) : '<button class="link" data-accion="editar-empleado" data-emp="' + e.id + '">Cargar mail</button>') + '</td>' +
        '<td class="res">' + estadoMailHTML(e, liq) + '</td></tr>';
    }).join('');
    const borrador = DB.envio.modo !== 'enviar';
    modal('Enviar recibos de ' + R.periodoTxt(UI.periodo),
      '<div class="aviso ' + (borrador ? 'azul' : 'amarillo') + '">' + ico(borrador ? 'correo' : 'enviar') + '<div>' +
      (borrador ? 'Los mails van a quedar en <b>Borradores de Gmail</b>, con el PDF adjunto, para revisarlos y enviarlos desde ahí.'
        : 'Los mails se van a <b>enviar directamente</b> a cada empleado.') + ' <button class="link" data-accion="ir-correo">Cambiar</button></div></div>' +
      '<table class="tabla"><thead><tr><th class="c"><input type="checkbox" id="chk-todos" title="Todos"></th><th>Empleado</th><th>Mail</th><th>Estado</th></tr></thead><tbody>' + filas + '</tbody></table>' +
      '<p class="sub">Los ya enviados quedan destildados para no mandarlos dos veces.' + (A.estado === 'carpeta' ? ' Cada PDF también se guarda en la carpeta Recibos.' : '') + '</p>',
      '<span class="sub izq" id="progreso-envio"></span><button class="btn" data-cerrar>Cerrar</button><button class="btn primario" data-accion="confirmar-envio">' + ico('enviar') + (borrador ? 'Crear borradores' : 'Enviar') + '</button>',
      { sinFoco: true, alCerrar: () => render() });
  }

  async function ejecutarEnvio(btn) {
    const ids = $$('.chk-envio:checked').map((x) => x.value);
    if (!ids.length) { toast('No hay ningún empleado tildado.'); return; }
    const emp = empresa(), liq = liquidacion(emp, UI.periodo), cfg = DB.envio;
    if (cfg.modo === 'enviar' && !confirm('Se van a enviar ' + ids.length + ' mails a los empleados de ' + emp.razon + '. ¿Continuar?')) return;
    if (A.estado === 'permiso') { try { await A.reconectar(); } catch (e) { /* sigue sin carpeta */ } }
    btn.disabled = true;
    $$('.chk-envio, #chk-todos').forEach((x) => (x.disabled = true));
    let ok = 0, mal = 0;
    for (let i = 0; i < ids.length; i++) {
      const e = emp.empleados.find((x) => x.id === ids[i]);
      const celda = $('tr[data-envio="' + e.id + '"] .res');
      $('#progreso-envio').textContent = 'Enviando ' + (i + 1) + ' de ' + ids.length + '…';
      celda.innerHTML = '<span class="estado-mail pendiente">' + ico('reloj') + 'Enviando…</span>';
      try {
        const d = datosRecibo(emp, e, liq);
        const doc = R.reciboPDF(d);
        const archivo = A.limpiar(nombreArchivo(e)) + '.pdf';
        if (A.estado === 'carpeta') { try { await A.guardarPDF(emp.razon, UI.periodo, nombreArchivo(e), doc.output('blob')); } catch (err) { console.warn(err); } }
        const v = varsMail(emp, e, d.r);
        await E.llamar(cfg.url, {
          accion: 'enviar', clave: cfg.clave, modo: cfg.modo, para: e.email.trim(), cc: emp.email_cc || '',
          remitente: cfg.remitente, asunto: E.plantilla(cfg.asunto, v), texto: E.plantilla(cfg.cuerpo, v),
          archivo, pdf: doc.output('datauristring').split(',')[1]
        });
        liq.envios[e.id] = { ok: true, fecha: new Date().toISOString(), para: e.email.trim(), modo: cfg.modo };
        ok++;
      } catch (err) {
        liq.envios[e.id] = { ok: false, fecha: new Date().toISOString(), para: e.email, error: err.message };
        mal++;
        if (/clave|script|conexi|Google/i.test(err.message) && i === 0) { celda.innerHTML = estadoMailHTML(e, liq); break; }
      }
      celda.innerHTML = estadoMailHTML(e, liq);
      $('tr[data-envio="' + e.id + '"] .chk-envio').checked = false;
    }
    guardar();
    $('#progreso-envio').innerHTML = '<b>' + ok + ' ' + (cfg.modo === 'enviar' ? 'enviado' : 'borrador') + (ok === 1 ? '' : 's') + '</b>' + (mal ? ' · ' + mal + ' con error (pasá el mouse sobre "Error" para ver el motivo)' : '');
    btn.remove();
    if (ok) toast('✓ ' + ok + (cfg.modo === 'enviar' ? (ok === 1 ? ' recibo enviado por mail' : ' recibos enviados por mail') : (ok === 1 ? ' borrador creado en Gmail' : ' borradores creados en Gmail')), 6000);
  }

  // ================================================================ EMPLEADOS
  function vistaEmpleados() {
    const emp = empresa();
    if (!emp) return bienvenida();
    const lista = empleadosDe(emp, UI.bajas);
    let html = '<div class="tarjeta"><div class="cab"><div><h2>Empleados</h2><div class="sub">' + esc(emp.razon) + '</div></div><div class="acciones">' +
      '<label class="campo check"><input type="checkbox" data-accion="ver-bajas"' + (UI.bajas ? ' checked' : '') + '><span>Mostrar dados de baja</span></label>' +
      '<button class="btn primario" data-accion="nuevo-empleado">' + ico('mas') + 'Nuevo empleado</button></div></div>';
    if (!lista.length) return html + '<p class="sub">No hay empleados cargados.</p></div>';
    html += '<div class="desplazable"><table class="tabla"><thead><tr><th>Leg.</th><th>Apellido y nombre</th><th>Mail</th><th>CUIL</th><th>Ingreso</th><th>Convenio</th><th>Categoría</th><th class="n">Básico</th><th>Afiliado</th><th></th></tr></thead><tbody>';
    lista.forEach((e) => {
      const conv = convenio(e.convenioId);
      const esc0 = conv && (conv.escalas || []).find((s) => s.categoria === e.categoria);
      const basico = C.num(e.basico_pactado) ? fmt(e.basico_pactado) + ' <span class="chip">pactado</span>' : esc0 ? fmt(esc0.basico) : '<span class="chip naranja">sin escala</span>';
      html += '<tr class="' + (e.activo === false ? 'baja' : '') + '"><td>' + esc(e.legajo) + '</td><td>' + esc(e.nombre) + (e.activo === false ? ' <span class="chip">baja</span>' : '') + '</td><td>' + (E.emailValido(e.email) ? esc(e.email) : '<span class="chip naranja">sin mail</span>') + '</td><td>' + esc(C.formatoCuit(e.cuil)) +
        (C.cuitValido(e.cuil) ? '' : ' <span class="chip naranja" title="El dígito verificador no coincide">revisar</span>') + '</td><td>' + esc(R.fechaTxt(e.ingreso)) + '</td><td>' + esc(conv ? conv.nombre : '') + '</td><td>' + esc(e.categoria) +
        '</td><td class="n">' + basico + '</td><td>' + (e.afiliado === false ? 'No' : 'Sí') + '</td><td class="n"><button class="btn chico" data-accion="editar-empleado" data-emp="' + e.id + '">' + ico('editar') + 'Editar</button></td></tr>';
    });
    return html + '</tbody></table></div></div>';
  }

  function categoriasOpciones(convId) {
    const c = convenio(convId);
    return c ? (c.escalas || []).map((s) => s.categoria) : [];
  }

  function modalEmpleado(empId) {
    const emp = empresa();
    const nuevo = !empId;
    const maxLeg = Math.max(0, ...emp.empleados.map((x) => C.num(x.legajo)));
    const e = nuevo ? { legajo: maxLeg + 1, nombre: '', cuil: '', ingreso: '', convenioId: (DB.convenios[0] || {}).id, categoria: '', basico_pactado: 0, afiliado: true, activo: true }
      : Object.assign({}, emp.empleados.find((x) => x.id === empId));
    if (!e.categoria) e.categoria = categoriasOpciones(e.convenioId)[0] || '';
    const specs = [
      { sec: 'Datos personales' },
      { k: 'legajo', l: 'Legajo', t: 'int' }, { k: 'nombre', l: 'Apellido y nombre', t: 'txt', ph: 'Apellido, Nombre' },
      { k: 'cuil', l: 'CUIL', t: 'txt', ph: '20-12345678-9' }, { k: 'ingreso', l: 'Fecha de ingreso', t: 'date' },
      { k: 'email', l: 'Mail (para enviarle el recibo)', t: 'txt', ph: 'nombre@gmail.com' },
      { sec: 'Encuadre' },
      { k: 'convenioId', l: 'Convenio', t: 'sel', op: DB.convenios.map((c) => [c.id, c.nombre]) },
      { k: 'categoria', l: 'Categoría', t: 'sel', op: categoriasOpciones(e.convenioId) },
      { k: 'basico_pactado', l: 'Básico pactado', t: 'money', ayuda: 'Opcional. Si se completa, reemplaza al básico de la escala (fuera de convenio o sueldo por encima de la escala).' },
      { k: 'afiliado', l: 'Afiliado al sindicato (se le descuenta la cuota sindical)', t: 'bool', ancho: true },
      { k: 'activo', l: 'Activo (si se destilda, deja de liquidarse)', t: 'bool', ancho: true }
    ];
    modal(nuevo ? 'Nuevo empleado' : 'Editar empleado', '<div id="form-emp">' + fieldsets(specs, e) + '<div id="err-emp" class="error"></div></div>',
      (nuevo ? '' : '<div class="izq"><button class="btn peligro" data-accion="borrar-empleado" data-emp="' + empId + '">Eliminar</button></div>') +
      '<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" data-accion="guardar-empleado" data-emp="' + (empId || '') + '">Guardar</button>');
  }

  function guardarEmpleado(empId) {
    const emp = empresa();
    const e = leerModal(empId ? emp.empleados.find((x) => x.id === empId) ? Object.assign({}, emp.empleados.find((x) => x.id === empId)) : {} : {});
    const errores = [];
    if (!e.nombre) errores.push('Falta el apellido y nombre.');
    if (!e.legajo) errores.push('Falta el legajo.');
    if (emp.empleados.some((x) => x.id !== empId && String(x.legajo) === String(e.legajo))) errores.push('El legajo ' + e.legajo + ' ya está usado.');
    if (!e.ingreso) errores.push('Falta la fecha de ingreso.');
    if (e.email && !E.emailValido(e.email)) errores.push('El mail no parece válido.');
    if (errores.length) { $('#err-emp').innerHTML = errores.map(esc).join('<br>'); return; }
    if (e.cuil && !C.cuitValido(e.cuil) && !confirm('El CUIL ' + e.cuil + ' no parece válido (dígito verificador). ¿Guardar igualmente?')) return;
    e.cuil = C.formatoCuit(e.cuil);
    if (empId) Object.assign(emp.empleados.find((x) => x.id === empId), e);
    else emp.empleados.push(Object.assign(e, { id: nuevoId('e') }));
    cerrarModal(); guardar(); render();
  }

  // ================================================================ EMPRESAS
  const specsEmpresa = [
    { sec: 'Datos del empleador' },
    { k: 'razon', l: 'Razón social', t: 'txt' }, { k: 'cuit', l: 'CUIT', t: 'txt', ph: '30-12345678-9' },
    { k: 'domicilio', l: 'Domicilio', t: 'txt', ancho: true },
    { sec: 'Contribuciones' },
    { k: 'tipo', l: 'Tipo de empleador', t: 'sel', op: [['PyME', 'PyME (18%)'], ['Grande', 'Grande (20,4%)']] },
    { k: 'art_pct', l: 'ART: alícuota', t: 'pct' }, { k: 'art_fijo', l: 'ART: suma fija por trabajador', t: 'money', ayuda: 'Cuota fija + Fondo Fiduciario de Enfermedades Profesionales' },
    { k: 'art_base', l: 'ART: se calcula sobre', t: 'sel', op: [['rem_nr', 'Remunerativo + no remunerativo'], ['rem', 'Solo remunerativo']] },
    { sec: 'Valores por defecto para cada mes' },
    { k: 'lugar_pago', l: 'Lugar de pago', t: 'txt' }, { k: 'banco', l: 'Banco del depósito de aportes', t: 'txt' },
    { sec: 'Envío de recibos por mail' },
    { k: 'email_cc', l: 'Mandar copia de cada recibo a (opcional)', t: 'txt', ph: 'rrhh@cliente.com', ayuda: 'Por ejemplo, al dueño o a RR.HH. del cliente. Se pueden poner varios separados por coma.' }
  ];
  function vistaEmpresas() {
    let html = '<div class="tarjeta"><div class="cab"><h2>Empresas</h2><div class="acciones"><button class="btn primario" data-accion="nueva-empresa">' + ico('mas') + 'Nueva empresa</button></div></div>';
    if (!DB.empresas.length) return html + '<p class="sub">Todavía no hay empresas.</p></div>';
    html += '<table class="tabla"><thead><tr><th>Razón social</th><th>CUIT</th><th>Tipo</th><th class="n">Empleados activos</th><th class="n">ART</th><th></th></tr></thead><tbody>';
    DB.empresas.forEach((e) => {
      html += '<tr><td><b>' + esc(e.razon) + '</b>' + (e.id === UI.empresaId ? ' <span class="chip verde">seleccionada</span>' : '') + '<br><small class="sub">' + esc(e.domicilio) + '</small></td><td>' + esc(C.formatoCuit(e.cuit)) +
        '</td><td>' + esc(e.tipo) + '</td><td class="n">' + empleadosDe(e).length + '</td><td class="n">' + C.fmtPct(e.art_pct) + (C.num(e.art_fijo) ? ' + $' + fmt(e.art_fijo) : '') + '</td>' +
        '<td class="n"><button class="btn chico" data-accion="usar-empresa" data-id="' + e.id + '">Liquidar</button> <button class="btn chico" data-accion="editar-empresa" data-id="' + e.id + '">Editar</button></td></tr>';
    });
    return html + '</tbody></table></div>';
  }
  function modalEmpresa(id) {
    const e = id ? Object.assign({}, DB.empresas.find((x) => x.id === id)) : { razon: '', cuit: '', domicilio: '', tipo: 'PyME', art_pct: 0, art_fijo: 0, art_base: 'rem_nr', lugar_pago: '', banco: '' };
    modal(id ? 'Editar empresa' : 'Nueva empresa', fieldsets(specsEmpresa, e) + '<div id="err-empresa" class="error"></div>',
      (id ? '<div class="izq"><button class="btn peligro" data-accion="borrar-empresa" data-id="' + id + '">Eliminar empresa</button></div>' : '') +
      '<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" data-accion="guardar-empresa" data-id="' + (id || '') + '">Guardar</button>');
  }
  function guardarEmpresa(id) {
    const e = leerModal({});
    if (!e.razon) { $('#err-empresa').textContent = 'Falta la razón social.'; return; }
    if (e.cuit && !C.cuitValido(e.cuit) && !confirm('El CUIT ' + e.cuit + ' no parece válido. ¿Guardar igualmente?')) return;
    e.cuit = C.formatoCuit(e.cuit);
    if (id) Object.assign(DB.empresas.find((x) => x.id === id), e);
    else { const n = Object.assign(e, { id: nuevoId('emp'), empleados: [], liquidaciones: {} }); DB.empresas.push(n); UI.empresaId = n.id; guardarUI(); }
    cerrarModal(); guardar(); render();
  }

  // ================================================================ CONVENIOS
  const specsConvenio = [
    { sec: 'General' },
    { k: 'nombre', l: 'Nombre', t: 'txt' }, { k: 'referencia', l: 'Referencia (CCT)', t: 'txt' },
    { k: 'verificar', l: 'Valores a verificar (muestra un aviso al liquidar)', t: 'bool', ancho: true },
    { sec: 'Antigüedad y presentismo' },
    { k: 'antig_pct', l: 'Antigüedad por año (s/ básico)', t: 'pct' },
    { k: 'pres_nombre', l: 'Presentismo: nombre en el recibo', t: 'txt' }, { k: 'pres_pct', l: 'Presentismo', t: 'pct' },
    { k: 'pres_incluye_antig', l: 'El presentismo se calcula sobre básico + antigüedad', t: 'bool', ancho: true },
    { sec: 'Adicionales' },
    { k: 'adic_nombre', l: 'Adicional porcentual: nombre', t: 'txt' }, { k: 'adic_pct', l: 'Adicional porcentual (s/ básico)', t: 'pct' },
    { k: 'adic_fijo_nombre', l: 'Adicional fijo: nombre', t: 'txt', ayuda: 'El monto se carga por categoría en la escala' },
    { k: 'divisor_hora', l: 'Divisor para valor hora (horas extra)', t: 'int' },
    { sec: 'Suma no remunerativa (monto por categoría en la escala)' },
    { k: 'nr_nombre', l: 'Nombre en el recibo', t: 'txt' },
    { k: 'nr_antig_pres', l: 'Genera antigüedad y presentismo', t: 'bool' },
    { k: 'nr_os', l: 'Lleva aporte y contribución de obra social', t: 'bool' },
    { k: 'nr_sind', l: 'Lleva aportes sindicales', t: 'bool' },
    { sec: 'Aportes del trabajador' },
    { k: 'sind_nombre', l: 'Cuota sindical: nombre', t: 'txt' }, { k: 'sind_pct', l: 'Cuota sindical (solo afiliados)', t: 'pct' },
    { k: 'ap1_nombre', l: 'Aporte de convenio 1: nombre', t: 'txt' }, { k: 'ap1_pct', l: 'Aporte 1 (todos)', t: 'pct' },
    { k: 'ap2_nombre', l: 'Aporte de convenio 2: nombre', t: 'txt' }, { k: 'ap2_pct', l: 'Aporte 2 (todos)', t: 'pct' },
    { sec: 'Notas' },
    { k: 'notas', l: 'Notas', t: 'area', ancho: true }
  ];
  const RUBROS = ['Obra social', 'Sindical', 'Otros'];

  function vistaConvenios() {
    if (!convenio(UI.convId)) UI.convId = (DB.convenios[0] || {}).id;
    const c = convenio(UI.convId);
    let html = '<div class="dos-col"><div><div class="lista-sel">' +
      DB.convenios.map((x) => '<button data-accion="sel-convenio" data-id="' + x.id + '" class="' + (x.id === UI.convId ? 'activo' : '') + '">' + esc(x.nombre) +
        '<small>' + esc(x.referencia || '') + (x.verificar ? ' · <span class="chip naranja">a verificar</span>' : '') + '</small></button>').join('') +
      '</div><p><button class="btn" data-accion="nuevo-convenio" style="width:100%">+ Nuevo convenio</button></p></div>';
    if (!c) return html + '</div>';
    const usados = DB.empresas.reduce((s, e) => s + (e.empleados || []).filter((x) => x.convenioId === c.id).length, 0);
    html += '<div><div class="tarjeta"><div class="cab"><div><h2>' + esc(c.nombre) + '</h2><div class="sub">' + usados + ' empleado(s) en este convenio · los cambios se guardan al instante</div></div>' +
      '<div class="acciones"><button class="btn" data-accion="duplicar-convenio">Duplicar</button><button class="btn peligro" data-accion="borrar-convenio"' + (usados ? ' disabled title="Tiene empleados asignados"' : '') + '>Eliminar</button></div></div>' +
      (c.verificar ? '<div class="aviso amarillo">Los valores de este convenio son de ejemplo o no fueron revisados. Verificalos con el CCT y el último acuerdo, y destildá "Valores a verificar".</div>' : '') +
      '<div data-form="conv">' + fieldsets(specsConvenio, c) + '</div></div>';

    html += '<div class="tarjeta"><div class="cab"><h3>Escala salarial</h3><span class="sub">Montos mensuales por jornada completa</span><div class="acciones"><button class="btn" data-accion="fila-escala">+ Categoría</button></div></div>' +
      '<table class="tabla" data-form="escalas"><thead><tr><th>Categoría</th><th class="n">Básico</th><th class="n">' + esc(c.nr_nombre || 'Suma no remunerativa') + '</th><th class="n">' + esc(c.adic_fijo_nombre || 'Adicional fijo') + '</th><th></th></tr></thead><tbody>' +
      (c.escalas || []).map((s, i) => '<tr><td><input type="text" data-i="' + i + '" data-k="categoria" data-t="txt" value="' + esc(s.categoria) + '"></td>' +
        ['basico', 'nr', 'adic_fijo'].map((k) => '<td><input type="text" class="num" inputmode="decimal" data-i="' + i + '" data-k="' + k + '" data-t="money" value="' + (C.num(s[k]) ? fmt(s[k]) : '') + '"></td>').join('') +
        '<td><button class="btn chico peligro" data-accion="borrar-escala" data-i="' + i + '" title="Quitar">✕</button></td></tr>').join('') +
      '</tbody></table></div>';

    html += '<div class="tarjeta"><div class="cab"><h3>Contribuciones del empleador por convenio</h3><span class="sub">Se suman al costo laboral y aparecen en el recibo</span><div class="acciones"><button class="btn" data-accion="fila-contrib">+ Contribución</button></div></div>' +
      '<table class="tabla" data-form="contribs"><thead><tr><th>Nombre</th><th>Tipo</th><th class="n">Valor</th><th>Rubro (gráfico)</th><th></th></tr></thead><tbody>' +
      (c.contribs || []).map((x, i) => '<tr><td><input type="text" data-i="' + i + '" data-k="nombre" data-t="txt" value="' + esc(x.nombre) + '"></td>' +
        '<td><select data-i="' + i + '" data-k="tipo" data-t="txt"><option value="$"' + (x.tipo === '$' ? ' selected' : '') + '>Monto fijo $</option><option value="%"' + (x.tipo === '%' ? ' selected' : '') + '>% s/ remunerativo</option></select></td>' +
        '<td><input type="text" class="num" inputmode="decimal" data-i="' + i + '" data-k="valor" data-t="' + (x.tipo === '%' ? 'pct' : 'money') + '" value="' + (x.tipo === '%' ? pctTxt(x.valor) : C.num(x.valor) ? fmt(x.valor) : '') + '"></td>' +
        '<td><select data-i="' + i + '" data-k="rubro" data-t="txt">' + RUBROS.map((r) => '<option' + (x.rubro === r ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></td>' +
        '<td><button class="btn chico peligro" data-accion="borrar-contrib" data-i="' + i + '" title="Quitar">✕</button></td></tr>').join('') +
      '</tbody></table></div></div></div>';
    return html;
  }
  function prepararConvenios() { /* los cambios se manejan con el evento global "change" */ }

  // ================================================================ PARÁMETROS
  const specsParam = [
    { sec: 'Aportes del trabajador' },
    { k: 'ap_jub', l: 'Jubilación', t: 'pct' }, { k: 'ap_pami', l: 'Ley 19.032 (INSSJP)', t: 'pct' }, { k: 'ap_os', l: 'Obra social', t: 'pct' },
    { k: 'tope', l: 'Base imponible máxima', t: 'money', ayuda: 'Tope vigente para el mes. Dejar vacío para no aplicar tope.' },
    { sec: 'Contribuciones del empleador' },
    { k: 'ss_pyme', l: 'Seguridad social PyME', t: 'pct' }, { k: 'ss_grande', l: 'Seguridad social grandes empresas', t: 'pct' },
    { k: 'inssjp_pct', l: 'Parte destinada al INSSJP', t: 'pct', ayuda: 'Solo para el detalle del recibo (sale de la contribución de seguridad social)' },
    { k: 'cont_os', l: 'Obra social', t: 'pct' },
    { k: 'detraccion', l: 'Detracción por trabajador', t: 'money', ayuda: 'Se resta de la base de la contribución de seguridad social' },
    { k: 'scvo', l: 'Seguro colectivo de vida obligatorio', t: 'money' },
    { sec: 'Cálculos' },
    { k: 'dias_mes', l: 'Días base del mes', t: 'int' }, { k: 'div_vac', l: 'Divisor de vacaciones (LCT art. 155)', t: 'int' }
  ];
  function vistaParametros() {
    return '<div class="tarjeta"><div class="cab"><div><h2>Parámetros generales</h2><div class="sub">Valen para todas las empresas. Verificá los valores vigentes cada mes.</div></div></div>' +
      '<div data-form="param">' + fieldsets(specsParam, DB.parametros) + '</div></div>';
  }

  // ================================================================ DATOS
  function vistaDatos() {
    const est = A.estado === 'carpeta' ? '<span class="chip verde">Conectada</span> Carpeta <b>' + esc(A.nombreCarpeta) + '</b>'
      : A.estado === 'permiso' ? '<span class="chip naranja">Falta permiso</span> Carpeta <b>' + esc(A.nombreCarpeta) + '</b>'
        : '<span class="chip naranja">Sin carpeta</span> Los datos están solo en este navegador';
    return '<div class="tarjeta"><div class="cab"><h2>Datos y respaldo</h2></div>' +
      '<p>' + est + '</p>' +
      '<p class="sub">En la carpeta se guardan: <b>datos.json</b> (todo lo cargado), <b>respaldos/</b> (una copia por cada vez que se abre y se modifica, se conservan las últimas 40) y <b>Recibos/</b> (los PDF, por empresa y mes).</p>' +
      '<p>' + (A.soportaCarpeta() ? '<button class="btn primario" data-accion="elegir-carpeta">' + (A.dir ? 'Cambiar carpeta' : 'Elegir carpeta') + '</button> ' : '') +
      (A.estado === 'permiso' ? '<button class="btn" data-accion="reconectar">Permitir acceso</button> ' : '') + '</p></div>' +
      '<div class="tarjeta"><div class="cab"><h3>Exportar e importar</h3></div>' +
      '<p class="sub">Sirve para pasar los datos a otra computadora o guardar una copia manual.</p>' +
      '<p><button class="btn" data-accion="exportar">' + ico('bajar') + 'Exportar datos (.json)</button> <button class="btn" data-accion="importar">' + ico('carpeta') + 'Importar datos (.json)</button>' +
      '<input type="file" id="archivo-importar" accept=".json,application/json" hidden></p></div>' +
      '<div class="tarjeta"><div class="cab"><h3>Datos de ejemplo</h3></div><p class="sub">Carga dos empresas de prueba. Si ya hay datos, se agregan sin borrar nada.</p>' +
      '<p><button class="btn" data-accion="ejemplo">Cargar ejemplo</button></p></div>';
  }

  // ================================================================ datos de ejemplo
  function cuitCon(prefijo8) { // completa el dígito verificador
    for (let v = 0; v <= 9; v++) if (C.cuitValido(prefijo8 + v)) return C.formatoCuit(prefijo8 + v);
    return C.formatoCuit(prefijo8 + '0');
  }
  function cargarEjemplo() {
    const per = UI.periodo, [y, m] = per.split('-').map(Number);
    const pago = new Date(y, m, 4).toISOString().slice(0, 10), dep = new Date(y, m - 1, 9).toISOString().slice(0, 10);
    const liq = (nov) => ({ [per]: { fecha_pago: pago, lugar_pago: 'CABA', dep_banco: 'Banco Nación', dep_periodo: R.periodoTxt(periodoAnterior(per)), dep_fecha: dep, novedades: nov } });
    const e = (leg, nombre, cuil, ingreso, convenioId, categoria, extra) => Object.assign({ id: nuevoId('e'), legajo: leg, nombre, cuil: cuitCon(cuil), ingreso, convenioId, categoria, basico_pactado: 0, afiliado: true, activo: true }, extra || {});
    const a = [e(1, 'Gómez, Juan', '2012345678', '2020-03-01', 'comercio', 'Cajero "A"', { email: 'juan.gomez@ejemplo.com' }), e(2, 'López, María', '2723456789', '2023-07-15', 'comercio', 'Administrativo "B"', { afiliado: false, email: 'maria.lopez@ejemplo.com' }),
      e(3, 'Ruiz, Sofía', '2738765432', '2021-02-01', 'comercio', 'Vendedor "B"')];
    const b = [e(1, 'Fernández, Lucas', '2034567891', '2018-01-10', 'gastronomicos', 'Nivel 3'), e(2, 'Díaz, Ana', '2745678912', '2025-11-03', 'gastronomicos', 'Nivel 1'),
      e(3, 'Pérez, Carlos', '2056789123', '2019-05-20', 'fuera', 'Según contrato', { basico_pactado: 1800000, afiliado: false })];
    DB.empresas.push(
      { id: nuevoId('emp'), razon: 'Almacén Don Pedro S.R.L. (EJEMPLO)', cuit: cuitCon('3071234567'), domicilio: 'San Martín 1000, CABA', tipo: 'PyME', art_pct: 0.03, art_fijo: 800, art_base: 'rem_nr', lugar_pago: 'CABA', banco: 'Banco Nación',
        empleados: a, liquidaciones: liq({ [a[0].id]: { he50: 4 }, [a[1].id]: { vac: 7 } }) },
      { id: nuevoId('emp'), razon: 'Restaurante La Esquina S.A. (EJEMPLO)', cuit: cuitCon('3070987654'), domicilio: 'Av. Corrientes 2500, CABA', tipo: 'PyME', art_pct: 0.045, art_fijo: 800, art_base: 'rem_nr', lugar_pago: 'CABA', banco: 'Banco Galicia',
        empleados: b, liquidaciones: liq({ [b[0].id]: { aus: 1, he100: 6, adelanto: 50000 }, [b[2].id]: { otro_rem_c: 'Bono por objetivos', otro_rem: 150000, embargo: 30000 } }) });
    UI.empresaId = DB.empresas[DB.empresas.length - 2].id;
    UI.vista = 'liquidar'; guardarUI(); guardar(); render();
    toast('Se cargaron dos empresas de ejemplo.');
  }

  /** Explica por qué no se pudo usar la carpeta, con el error técnico para poder diagnosticarlo. */
  function errorCarpeta(e) {
    console.error('Carpeta de datos:', e);
    A.olvidarCarpeta();
    const n = e && e.name, msg = (e && e.message) || String(e);
    let causa;
    if (n === 'NotAllowedError' || n === 'SecurityError') causa = 'El navegador no dio permiso para <b>editar</b> la carpeta. Cuando aparezca el aviso, elegí <b>"Editar archivos"</b> o <b>"Permitir"</b> (no solo "Ver archivos"). Si usás una computadora del trabajo, puede estar bloqueado por políticas: probá con otro navegador (Edge o Chrome).';
    else if (n === 'AbortError') causa = 'El navegador no permite usar esa carpeta (por ejemplo Escritorio, Documentos, Descargas o la carpeta de usuario completa). <b>Creá una subcarpeta propia</b>, por ejemplo <b>OneDrive\\PRS\\Liquidador de Sueldos\\Datos</b>, y elegí esa.';
    else if (n === 'TypeError') causa = 'Este navegador no permite guardar en carpetas. Abrí el liquidador con <b>Microsoft Edge</b> o <b>Google Chrome</b>.';
    else causa = 'Probá elegir una subcarpeta nueva y vacía, por ejemplo <b>OneDrive\\PRS\\Liquidador de Sueldos\\Datos</b>.';
    render();
    estado('Guardado solo en este navegador', 'alerta');
    modal('No se pudo enlazar la carpeta', '<div class="aviso rojo">' + ico('alerta') + '<div>' + causa + '</div></div>' +
      '<p class="sub">Mientras tanto los datos siguen guardados en este navegador; no se perdió nada.</p>' +
      '<p class="sub">Detalle técnico (para pasárselo a quien te ayude): <code>' + esc(n + ': ' + msg) + '</code> · ' + esc((navigator.userAgent.match(/Edg\/[\d.]+/) || navigator.userAgent.match(/(Chrome|Firefox)\/[\d.]+/) || [navigator.userAgent])[0]) + ' · ' + esc(location.protocol) + '</p>',
      '<button class="btn" data-cerrar>Cerrar</button>' + (A.soportaCarpeta() ? '<button class="btn primario" data-accion="elegir-carpeta">Elegir otra carpeta</button>' : ''));
  }

  // ================================================================ eventos
  async function accion(btn) {
    const a = btn.dataset.accion, emp = empresa();
    switch (a) {
      case 'elegir-carpeta': {
        let datos;
        try {
          datos = await A.elegirCarpeta();
        } catch (e) {
          // Cancelar y elegir una carpeta protegida (Escritorio, Documentos…) dan el mismo error: se avisa sin alarmar.
          if (e.name === 'AbortError' && !/system|sistema|blocked|bloque/i.test(e.message || '')) { toast('No se eligió ninguna carpeta. Si el navegador dijo que la carpeta "tiene archivos del sistema", creá una subcarpeta propia (por ejemplo Liquidador de Sueldos\\Datos) y elegí esa.', 9000); return; }
          return errorCarpeta(e);
        }
        try {
          if (datos && datos.empresas) {
            // Si la copia de la carpeta es la más reciente (lo normal) se abre directamente;
            // solo se pregunta si este navegador tiene cambios posteriores.
            const masNuevoAca = DB.empresas.length && DB.guardado && datos.guardado && DB.guardado > datos.guardado;
            const f = (iso) => new Date(iso).toLocaleString('es-AR');
            const abrirCarpeta = !masNuevoAca || confirm('La carpeta "' + A.nombreCarpeta + '" tiene datos guardados el ' + f(datos.guardado) +
              ', pero este navegador tiene cambios más nuevos (' + f(DB.guardado) + ').\n\nAceptar: abrir los datos de la carpeta.\nCancelar: guardar en la carpeta los datos de este navegador.');
            if (abrirCarpeta) { DB = normalizar(datos); UI.empresaId = null; }
          }
          // Se guarda y se vuelve a leer en el momento, para confirmar que la carpeta quedó enlazada de verdad.
          clearTimeout(tGuardar);
          const donde = await A.guardar(DB);
          const leido = donde === 'carpeta' ? await A.leerDatos() : null;
          if (!leido) throw new Error('El archivo datos.json no se pudo volver a leer después de guardarlo.');
          estado('✓ Guardado en carpeta "' + A.nombreCarpeta + '"', 'ok');
          render();
          modal('Carpeta conectada', '<div class="aviso verde">' + ico('ok') + '<div>Los datos se guardan en la carpeta <b>' + esc(A.nombreCarpeta) + '</b>, en el archivo <b>datos.json</b>. ' +
            'Ahí también van a quedar los respaldos y los recibos en PDF.</div></div>' +
            '<p class="sub">Cada vez que abras el liquidador, el navegador te va a pedir que confirmes el acceso a esta carpeta con el botón <b>Permitir acceso</b>. Es una medida de seguridad del navegador.</p>',
            '<button class="btn primario" data-cerrar>Entendido</button>');
        } catch (e) { errorCarpeta(e); }
        break;
      }
      case 'reconectar': {
        try { const d = await A.reconectar(); if (d) { DB = normalizar(d); } render(); estado('✓ Carpeta "' + A.nombreCarpeta + '" conectada', 'ok'); } catch (e) { toast('No se pudo acceder: ' + e.message, 7000); }
        break;
      }
      case 'ejemplo': cargarEjemplo(); break;
      case 'nueva-empresa': modalEmpresa(); break;
      case 'editar-empresa': modalEmpresa(btn.dataset.id); break;
      case 'guardar-empresa': guardarEmpresa(btn.dataset.id); break;
      case 'usar-empresa': UI.empresaId = btn.dataset.id; ir('liquidar'); break;
      case 'borrar-empresa': {
        const e = DB.empresas.find((x) => x.id === btn.dataset.id);
        const txt = prompt('Se va a eliminar "' + e.razon + '" con todos sus empleados y liquidaciones.\nPara confirmar escribí ELIMINAR');
        if (txt !== 'ELIMINAR') return;
        DB.empresas = DB.empresas.filter((x) => x !== e); UI.empresaId = null; cerrarModal(); guardar(); render();
        break;
      }
      case 'nuevo-empleado': modalEmpleado(); break;
      case 'editar-empleado': modalEmpleado(btn.dataset.emp); break;
      case 'guardar-empleado': guardarEmpleado(btn.dataset.emp); break;
      case 'borrar-empleado': {
        if (!confirm('¿Eliminar el empleado? Si dejó de trabajar, conviene destildar "Activo" para conservar su historial.')) return;
        emp.empleados = emp.empleados.filter((x) => x.id !== btn.dataset.emp); cerrarModal(); guardar(); render();
        break;
      }
      case 'mas-novedades': modalNovedades(btn.dataset.emp); break;
      case 'guardar-novedades': {
        const liq = liquidacion(emp, UI.periodo);
        leerModal(novedades(liq, btn.dataset.emp)); cerrarModal(); guardar(); render();
        break;
      }
      case 'ver-recibo': verRecibo(Number(btn.dataset.i)); break;
      case 'descargar-pdf': await pdfDe(btn.dataset.emp, false); break;
      case 'guardar-pdf': try { await pdfDe(btn.dataset.emp, true); } catch (e) { toast('No se pudo guardar: ' + e.message, 7000); } break;
      case 'generar': try { await generarTodos(); } catch (e) { console.error(e); toast('Error al generar: ' + e.message, 8000); } break;
      case 'csv': exportarCSV(); break;
      case 'enviar-mails': modalEnvio(); break;
      case 'confirmar-envio': try { await ejecutarEnvio(btn); } catch (e) { console.error(e); toast('Error al enviar: ' + e.message, 8000); } break;
      case 'probar-envio': await probarEnvio(); break;
      case 'ir-correo': cerrarModal(); ir('correo'); break;
      case 'copiar-script': try { await navigator.clipboard.writeText(E.SCRIPT); toast('Código copiado. Pegalo en el proyecto de script.google.com.'); } catch (e) { toast('No se pudo copiar: abrí el archivo gmail/Codigo.gs.', 6000); } break;
      case 'sel-convenio': UI.convId = btn.dataset.id; guardarUI(); render(); break;
      case 'nuevo-convenio': { const c = C.convenioVacio(); DB.convenios.push(c); UI.convId = c.id; guardar(); render(); break; }
      case 'duplicar-convenio': {
        const c = JSON.parse(JSON.stringify(convenio(UI.convId)));
        c.id = nuevoId('c'); c.nombre += ' (copia)'; DB.convenios.push(c); UI.convId = c.id; guardar(); render();
        break;
      }
      case 'borrar-convenio': {
        if (!confirm('¿Eliminar el convenio "' + convenio(UI.convId).nombre + '"?')) return;
        DB.convenios = DB.convenios.filter((c) => c.id !== UI.convId); UI.convId = null; guardar(); render();
        break;
      }
      case 'fila-escala': convenio(UI.convId).escalas.push({ categoria: '', basico: 0, nr: 0, adic_fijo: 0 }); guardar(); render(); break;
      case 'borrar-escala': convenio(UI.convId).escalas.splice(Number(btn.dataset.i), 1); guardar(); render(); break;
      case 'fila-contrib': convenio(UI.convId).contribs.push({ nombre: '', tipo: '$', valor: 0, rubro: 'Sindical' }); guardar(); render(); break;
      case 'borrar-contrib': convenio(UI.convId).contribs.splice(Number(btn.dataset.i), 1); guardar(); render(); break;
      case 'exportar': {
        const a2 = document.createElement('a');
        a2.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' }));
        a2.download = 'liquidador-datos-' + new Date().toISOString().slice(0, 10) + '.json'; a2.click();
        break;
      }
      case 'importar': $('#archivo-importar').click(); break;
    }
  }

  function normalizar(d) {
    d.parametros = Object.assign(C.parametrosIniciales(), d.parametros || {});
    d.convenios = d.convenios || C.conveniosIniciales();
    d.convenios.forEach((c) => { c.escalas = c.escalas || []; c.contribs = c.contribs || []; });
    d.empresas = d.empresas || [];
    d.envio = Object.assign(E.envioInicial(), d.envio || {});
    d.empresas.forEach((e) => { e.empleados = e.empleados || []; e.liquidaciones = e.liquidaciones || {}; });
    return d;
  }

  function alCambiar(el) {
    if (el.id === 'sel-empresa') { UI.empresaId = el.value; guardarUI(); render(); return; }
    if (el.id === 'sel-periodo') { if (el.value) { UI.periodo = el.value; guardarUI(); render(); } return; }
    if (el.id === 'archivo-importar') { importar(el.files[0]); return; }
    if (el.id === 'chk-todos') { $$('.chk-envio:not(:disabled)').forEach((x) => (x.checked = el.checked)); return; }
    if (el.dataset.accion === 'ver-bajas') { UI.bajas = el.checked; guardarUI(); render(); return; }
    if (!el.dataset.k || el.closest('#modal')) {
      // en los modales se valida y formatea al guardar; acá solo se formatea
      if (el.dataset.k) formatearCampo(el);
      if (el.closest('#modal') && el.dataset.k === 'convenioId') {
        const cat = $('#modal [data-k="categoria"]');
        cat.innerHTML = categoriasOpciones(el.value).map((c) => '<option>' + esc(c) + '</option>').join('');
      }
      return;
    }
    const form = el.closest('[data-form]');
    if (!form) return;
    const v = leerCampo(el);
    const emp = empresa();
    switch (form.dataset.form) {
      case 'liq': liquidacion(emp, UI.periodo)[el.dataset.k] = v; break;
      case 'nov': novedades(liquidacion(emp, UI.periodo), el.dataset.emp)[el.dataset.k] = v; actualizarFila(el.dataset.emp); break;
      case 'conv': convenio(UI.convId)[el.dataset.k] = v; if (el.dataset.k === 'nombre' || el.dataset.k === 'verificar') { guardar(); render(); return; } break;
      case 'escalas': {
        const c = convenio(UI.convId), fila = c.escalas[Number(el.dataset.i)];
        if (el.dataset.k === 'categoria' && fila.categoria && fila.categoria !== v) {
          // renombrar la categoría también en los empleados que la usan
          DB.empresas.forEach((e) => e.empleados.forEach((x) => { if (x.convenioId === c.id && x.categoria === fila.categoria) x.categoria = v; }));
        }
        fila[el.dataset.k] = v;
        break;
      }
      case 'contribs': {
        const fila = convenio(UI.convId).contribs[Number(el.dataset.i)];
        fila[el.dataset.k] = v;
        if (el.dataset.k === 'tipo') { fila.valor = 0; guardar(); render(); return; }
        break;
      }
      case 'param': DB.parametros[el.dataset.k] = v; break;
      case 'envio': {
        DB.envio[el.dataset.k] = v;
        const pv = $('#previa-mail'); if (pv) pv.innerHTML = previaMail();
        const pb = $('[data-accion="probar-envio"]'); if (pb) pb.disabled = !(DB.envio.url && DB.envio.clave);
        break;
      }
    }
    formatearCampo(el);
    guardar();
  }

  async function importar(file) {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d.empresas || !d.convenios) throw new Error('el archivo no es de este liquidador');
      if (!confirm('Se van a reemplazar TODOS los datos actuales por los del archivo "' + file.name + '". ¿Continuar?')) return;
      DB = normalizar(d); UI.empresaId = null; guardar(); render(); toast('Datos importados.');
    } catch (e) { toast('No se pudo importar: ' + e.message, 7000); }
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-accion], [data-vista], [data-cerrar]');
    if (!b) { if (ev.target.id === 'modal') cerrarModal(); return; }
    if (b.dataset.vista) return ir(b.dataset.vista);
    if (b.hasAttribute('data-cerrar')) return cerrarModal();
    if (b.tagName === 'INPUT') return;
    accion(b);
  });
  document.addEventListener('change', (ev) => alCambiar(ev.target));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !$('#modal').hidden) cerrarModal();
    // Enter en la grilla de novedades: baja a la fila siguiente
    if (ev.key === 'Enter' && ev.target.matches('[data-form="nov"] input')) {
      ev.preventDefault();
      const k = ev.target.dataset.k, tr = ev.target.closest('tr').nextElementSibling;
      ev.target.blur();
      const sig = tr && $('input[data-k="' + k + '"]', tr);
      if (sig) { sig.focus(); sig.select(); }
    }
  });
  window.addEventListener('resize', () => { if (!$('#modal').hidden && $('#modal-cuerpo canvas')) { const i = $('#modal-pie .sub'); if (i) verRecibo(Number(i.textContent.split(' ')[0]) - 1); } });
  window.addEventListener('beforeunload', (ev) => { if (tGuardar && $('#estado').textContent.startsWith('Guardando')) { ev.preventDefault(); ev.returnValue = ''; } });

  // ================================================================ inicio
  (async function iniciar() {
    $$('#menu [data-ico]').forEach((i) => { i.outerHTML = ico(i.dataset.ico); });
    let datos = null;
    try { datos = await A.iniciar(); } catch (e) { console.error(e); toast('No se pudieron leer los datos guardados: ' + e.message, 8000); }
    DB = normalizar(datos || datosVacios());
    if (A.estado === 'carpeta') estado('✓ Carpeta "' + A.nombreCarpeta + '" conectada', 'ok');
    else if (A.estado === 'permiso') estado('Carpeta sin permiso', 'alerta');
    else estado(datos ? 'Datos de este navegador' : 'Sin datos', datos ? 'alerta' : '');
    render();
  })();
})();

/* Dibujo del recibo de sueldo (A4 apaisado: original + duplicado).
 * El mismo código dibuja en pantalla (canvas) y en PDF (jsPDF), a través de un "pintor" con unidades en mm. */
(function (global) {
  'use strict';
  const C = global.Calc;

  const AZUL = [31, 78, 121], CELESTE = [221, 235, 247], GRIS = [242, 242, 242], BORDE = [170, 170, 170],
    TEXTO = [30, 30, 30], TENUE = [110, 110, 110], BLANCO = [255, 255, 255];
  const PALETA = [[68, 114, 196], [237, 125, 49], [165, 165, 165], [255, 192, 0], [91, 155, 213], [112, 173, 71], [38, 68, 120], [158, 72, 14]];
  const PAGE_W = 297, PAGE_H = 210, MARGEN = 7, SEP = 7;
  const PT = 0.3528; // mm por punto tipográfico

  // ------------------------------------------------------------------ pintores
  function pintorPDF(doc) {
    return {
      rect(x, y, w, h, fill, stroke) {
        if (fill) doc.setFillColor(...fill);
        if (stroke) { doc.setDrawColor(...stroke); doc.setLineWidth(0.2); }
        doc.rect(x, y, w, h, fill && stroke ? 'FD' : fill ? 'F' : 'S');
      },
      line(x1, y1, x2, y2, color, width, dash) {
        doc.setDrawColor(...(color || BORDE)); doc.setLineWidth(width || 0.2);
        if (dash) doc.setLineDashPattern([1, 1], 0);
        doc.line(x1, y1, x2, y2);
        if (dash) doc.setLineDashPattern([], 0);
      },
      setFont(size, bold, italic) {
        doc.setFont('helvetica', bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal');
        doc.setFontSize(size);
      },
      text(s, x, y, o) {
        o = o || {};
        this.setFont(o.size || 7, o.bold, o.italic);
        doc.setTextColor(...(o.color || TEXTO));
        doc.text(String(s), x, y, { align: o.align || 'left', baseline: 'alphabetic' });
      },
      width(s, size, bold) { this.setFont(size, bold); return doc.getTextWidth(String(s)); },
      poly(pts, fill) {
        doc.setFillColor(...fill);
        const d = [];
        for (let i = 1; i < pts.length; i++) d.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
        doc.lines(d, pts[0][0], pts[0][1], [1, 1], 'F', true);
      }
    };
  }

  function pintorCanvas(ctx, s) {
    const rgb = (c) => 'rgb(' + c.join(',') + ')';
    const font = (size, bold, italic) => (italic ? 'italic ' : '') + (bold ? 'bold ' : '') + (size * PT * s) + 'px Helvetica, Arial, sans-serif';
    return {
      rect(x, y, w, h, fill, stroke) {
        if (fill) { ctx.fillStyle = rgb(fill); ctx.fillRect(x * s, y * s, w * s, h * s); }
        if (stroke) { ctx.strokeStyle = rgb(stroke); ctx.lineWidth = 0.2 * s; ctx.strokeRect(x * s, y * s, w * s, h * s); }
      },
      line(x1, y1, x2, y2, color, width, dash) {
        ctx.strokeStyle = rgb(color || BORDE); ctx.lineWidth = (width || 0.2) * s;
        ctx.setLineDash(dash ? [s, s] : []);
        ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s); ctx.stroke();
        ctx.setLineDash([]);
      },
      text(str, x, y, o) {
        o = o || {};
        ctx.font = font(o.size || 7, o.bold, o.italic);
        ctx.fillStyle = rgb(o.color || TEXTO);
        ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(String(str), x * s, y * s);
      },
      width(str, size, bold) { ctx.font = font(size, bold); return ctx.measureText(String(str)).width / s; },
      poly(pts, fill) {
        ctx.fillStyle = rgb(fill); ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * s, p[1] * s) : ctx.moveTo(p[0] * s, p[1] * s)));
        ctx.closePath(); ctx.fill();
      }
    };
  }

  // Recorta un texto para que entre en el ancho dado
  function ajustar(P, s, w, size, bold) {
    s = String(s == null ? '' : s);
    if (P.width(s, size, bold) <= w) return s;
    while (s.length > 1 && P.width(s + '...', size, bold) > w) s = s.slice(0, -1);
    return s + '...';
  }

  // Parte un texto en líneas que entren en el ancho dado
  function partir(P, s, w, size, bold) {
    const out = []; let linea = '';
    String(s).split(' ').forEach((pal) => {
      const prueba = linea ? linea + ' ' + pal : pal;
      if (P.width(prueba, size, bold) > w && linea) { out.push(linea); linea = pal; } else linea = prueba;
    });
    if (linea) out.push(linea);
    return out;
  }

  const fechaTxt = (iso) => { if (!iso) return ''; const [y, m, d] = String(iso).split('-'); return d ? d + '/' + m + '/' + y : iso; };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const periodoTxt = (p) => { if (!p) return ''; const [y, m] = p.split('-').map(Number); return MESES[m - 1] + ' ' + y; };
  const $ = (x) => C.fmt(x);

  // ------------------------------------------------------------------ una copia del recibo
  function dibujarCopia(P, x0, W, d, etiqueta, firma) {
    const r = d.r, emp = d.emp, empresa = d.empresa, liq = d.liq || {};
    const nRem = r.conceptos.length, nContrib = r.contribs.length;
    const comp = r.comp.filter((c) => c.total > 0);
    const nComp = comp.length + 1;
    // altura de fila según la cantidad de renglones, para que todo entre en la hoja
    const fijo = 6 + 9 + 3 * 7.2 + 4 + 4 + 4.4 + 4 + 4.4 + 22 + 4 + 2;
    const renglones = 1 + nContrib + 1 + 1 + nRem + 1 + 1 + nComp + 1;
    const rh = Math.max(2.7, Math.min(3.5, (PAGE_H - 2 * MARGEN - fijo) / renglones));
    const fs = rh >= 3.2 ? 7 : 6.3;
    let y = MARGEN;

    // Título
    P.rect(x0, y, W, 6, AZUL);
    P.text('RECIBO DE HABERES', x0 + 2, y + 4.3, { size: 10, bold: true, color: BLANCO });
    P.text(etiqueta, x0 + W - 2, y + 4.3, { size: 8, bold: true, color: BLANCO, align: 'right' });
    y += 6;

    // 1. Empleador
    P.text(ajustar(P, empresa.razon || '', W - 50, 9, true), x0 + 1, y + 4, { size: 9, bold: true });
    P.text('CUIT ' + C.formatoCuit(empresa.cuit), x0 + W - 1, y + 4, { size: 8, align: 'right' });
    P.text(ajustar(P, empresa.domicilio || '', W - 2, 7.5), x0 + 1, y + 7.8, { size: 7.5, color: TENUE });
    y += 9;

    // 1. Datos del trabajador
    const cols = [42, 22, 26, 24, 24];
    const grilla = [
      [['Apellido y nombre', emp.nombre], ['Legajo', emp.legajo], ['C.U.I.L.', C.formatoCuit(emp.cuil)], ['Fecha de ingreso', fechaTxt(emp.ingreso)], ['Antigüedad', r.anios + (r.anios === 1 ? ' año' : ' años')]],
      [['Convenio', d.conv ? d.conv.nombre : ''], ['Categoría', emp.categoria], ['Período', periodoTxt(d.periodo)], ['Fecha de pago', fechaTxt(liq.fecha_pago)], ['Lugar de pago', liq.lugar_pago || empresa.lugar_pago || '']],
      [['Último depósito: banco', liq.dep_banco], ['Período depositado', liq.dep_periodo], ['Fecha de depósito', fechaTxt(liq.dep_fecha)], ['Días trabajados', r.dias], ['Sueldo básico', '$ ' + $(r.basicoMes)]]
    ];
    grilla.forEach((fila) => {
      let x = x0;
      fila.forEach((c, i) => {
        P.rect(x, y, cols[i], 3.2, CELESTE, BORDE);
        P.text(c[0], x + cols[i] / 2, y + 2.4, { size: 5.8, bold: true, align: 'center', color: AZUL });
        P.rect(x, y + 3.2, cols[i], 4, null, BORDE);
        P.text(ajustar(P, c[1] == null ? '' : c[1], cols[i] - 1, 7), x + cols[i] / 2, y + 6.2, { size: 7, align: 'center' });
        x += cols[i];
      });
      y += 7.2;
    });

    // 2. Contribuciones a cargo del empleador
    const banda = (titulo, importe) => {
      P.rect(x0, y, W, 4, AZUL);
      P.text(titulo, x0 + 1.5, y + 2.9, { size: 7, bold: true, color: BLANCO });
      if (importe != null) P.text(importe, x0 + W - 1.5, y + 2.9, { size: 7.5, bold: true, color: BLANCO, align: 'right' });
      y += 4;
    };
    const encabezado = (titulos, anchos) => {
      let x = x0;
      P.rect(x0, y, W, rh, GRIS);
      titulos.forEach((t, i) => {
        P.text(t, i === 0 ? x + 1 : x + anchos[i] - 1, y + rh - 0.9, { size: fs - 0.5, bold: true, align: i === 0 ? 'left' : 'right', color: TENUE });
        x += anchos[i];
      });
      y += rh;
    };
    banda('CONTRIBUCIONES A CARGO DEL EMPLEADOR');
    const cc = [62, 22, 27, 27];
    encabezado(['Concepto', 'Alícuota', 'Base', 'Importe'], cc);
    r.contribs.forEach((c) => {
      P.text(ajustar(P, c.nombre, cc[0] - 2, fs), x0 + 1, y + rh - 0.9, { size: fs });
      P.text(c.unidad || '', x0 + cc[0] + cc[1] - 1, y + rh - 0.9, { size: fs, align: 'right' });
      P.text(c.base != null ? $(c.base) : '', x0 + cc[0] + cc[1] + cc[2] - 1, y + rh - 0.9, { size: fs, align: 'right', color: TENUE });
      P.text($(c.monto), x0 + W - 1, y + rh - 0.9, { size: fs, align: 'right' });
      y += rh;
      P.line(x0, y, x0 + W, y, [225, 225, 225], 0.1);
    });
    P.rect(x0, y, W, rh + 0.4, GRIS);
    P.text('Total contribuciones', x0 + 1, y + rh - 0.7, { size: fs, bold: true });
    P.text($(r.totalContrib), x0 + W - 1, y + rh - 0.7, { size: fs, bold: true, align: 'right' });
    y += rh + 0.4;
    P.rect(x0, y, W, 4.4, CELESTE, BORDE);
    P.text('COSTO LABORAL TOTAL (remuneración bruta + contribuciones)', x0 + 1.5, y + 3.1, { size: 7, bold: true, color: AZUL });
    P.text('$ ' + $(r.costoTotal), x0 + W - 1.5, y + 3.1, { size: 8, bold: true, color: AZUL, align: 'right' });
    y += 4.4 + 0.8;

    // 3. Remuneración bruta y deducciones
    banda('REMUNERACIÓN BRUTA Y DEDUCCIONES', 'Bruto $ ' + $(r.bruto));
    const cr = [47, 19, 24, 24, 24];
    encabezado(['Concepto', 'Unidad', 'Remunerativo', 'No remunerat.', 'Descuentos'], cr);
    const yIni = y;
    r.conceptos.forEach((c) => {
      P.text(ajustar(P, c.concepto, cr[0] - 2, fs), x0 + 1, y + rh - 0.9, { size: fs });
      P.text(ajustar(P, c.unidad || '', cr[1] - 1, fs), x0 + cr[0] + cr[1] - 1, y + rh - 0.9, { size: fs, align: 'right', color: TENUE });
      const col = c.tipo === 'rem' ? 2 : c.tipo === 'nr' ? 3 : 4;
      const xc = x0 + cr.slice(0, col + 1).reduce((a, b) => a + b, 0) - 1;
      P.text($(c.importe), xc, y + rh - 0.9, { size: fs, align: 'right' });
      y += rh;
    });
    // líneas verticales de la tabla
    let xv = x0;
    cr.slice(0, -1).forEach((w, i) => { xv += w; if (i >= 1) P.line(xv, yIni, xv, y, [215, 215, 215], 0.1); });
    P.rect(x0, y, W, rh + 0.4, GRIS);
    P.text('Subtotales', x0 + 1, y + rh - 0.7, { size: fs, bold: true });
    [[r.rem, 2], [r.noRem, 3], [r.descuentos, 4]].forEach(([v, col]) => {
      P.text($(v), x0 + cr.slice(0, col + 1).reduce((a, b) => a + b, 0) - 1, y + rh - 0.7, { size: fs, bold: true, align: 'right' });
    });
    y += rh + 0.4;

    // 4. Neto
    P.rect(x0, y, W, 5.2, AZUL);
    P.text('NETO A COBRAR', x0 + 1.5, y + 3.7, { size: 8.5, bold: true, color: BLANCO });
    P.text('$ ' + $(r.neto), x0 + W - 1.5, y + 3.8, { size: 10, bold: true, color: BLANCO, align: 'right' });
    y += 5.2;
    const son = partir(P, 'Son: ' + r.netoLetras, W - 2, 7);
    son.slice(0, 2).forEach((l, i) => P.text(l, x0 + 1, y + 3.4 + i * 3, { size: 7 }));
    y += 3 * Math.min(2, son.length) + 1;
    partir(P, 'Recibí el importe neto de esta liquidación en pago de mis haberes del período indicado y duplicado de este recibo, conforme a la legislación vigente.', W - 2, 5.8)
      .forEach((l, i) => P.text(l, x0 + 1, y + 2.4 + i * 2.4, { size: 5.8, italic: true, color: TENUE }));
    y += 5.6;
    P.text('Fecha de pago: ' + fechaTxt(liq.fecha_pago), x0 + 1, y + 5, { size: 7 });
    P.line(x0 + W - 55, y + 4.6, x0 + W - 3, y + 4.6, TEXTO, 0.2);
    P.text(firma, x0 + W - 29, y + 7.4, { size: 6.5, align: 'center' });
    y += 8.6;

    // Composición del costo laboral + gráfico
    banda('COMPOSICIÓN DEL COSTO LABORAL', 'Total $ ' + $(r.costoTotal));
    const ct = [36, 18, 18, 18, 10];
    const anchoTabla = ct.reduce((a, b) => a + b, 0);
    let x = x0;
    P.rect(x0, y, anchoTabla, rh, GRIS);
    ['Concepto', 'Empleador', 'Trabajador', 'Total', '%'].forEach((t, i) => {
      P.text(t, i === 0 ? x + 4 : x + ct[i] - 1, y + rh - 0.9, { size: fs - 0.7, bold: true, align: i === 0 ? 'left' : 'right', color: TENUE });
      x += ct[i];
    });
    y += rh;
    const filas = [{ nombre: 'Remuneración neta', empleador: 0, trabajador: r.netoTrabajador, total: r.netoTrabajador }].concat(comp);
    const yTabla = y;
    filas.forEach((f, i) => {
      P.rect(x0 + 0.8, y + rh / 2 - 1, 2, 2, PALETA[i % PALETA.length]);
      P.text(ajustar(P, f.nombre, ct[0] - 5, fs - 0.5), x0 + 4, y + rh - 0.9, { size: fs - 0.5 });
      let xx = x0 + ct[0];
      [f.empleador, f.trabajador, f.total].forEach((v, j) => {
        xx += ct[j + 1];
        P.text(v ? $(v) : '-', xx - 1, y + rh - 0.9, { size: fs - 0.5, align: 'right', color: v ? TEXTO : TENUE });
      });
      P.text(r.costoTotal ? (f.total / r.costoTotal * 100).toFixed(1).replace('.', ',') : '', x0 + anchoTabla - 1, y + rh - 0.9, { size: fs - 0.7, align: 'right', color: TENUE });
      y += rh;
    });
    P.line(x0, y, x0 + anchoTabla, y, BORDE, 0.2);
    const totEmp = C.r2(r.totalContrib), totTrab = C.r2(r.netoTrabajador + r.comp.reduce((s, c) => s + c.trabajador, 0));
    let xt = x0 + ct[0];
    P.text('Total', x0 + 4, y + rh - 0.9, { size: fs - 0.5, bold: true });
    [totEmp, totTrab, r.costoTotal].forEach((v, j) => { xt += ct[j + 1]; P.text($(v), xt - 1, y + rh - 0.9, { size: fs - 0.5, bold: true, align: 'right' }); });
    y += rh;

    // Gráfico de torta
    const libre = W - anchoTabla;
    const radio = Math.min(libre / 2 - 3, (y - yTabla + rh) / 2);
    const cx = x0 + anchoTabla + libre / 2, cy = yTabla - rh + (y - yTabla + rh) / 2;
    let a0 = -Math.PI / 2;
    const total = filas.reduce((s, f) => s + Math.max(0, f.total), 0);
    if (total > 0 && radio > 3) {
      filas.forEach((f, i) => {
        const ang = Math.max(0, f.total) / total * Math.PI * 2;
        if (ang <= 0) return;
        const pts = [[cx, cy]];
        const pasos = Math.max(2, Math.ceil(ang / 0.08));
        for (let k = 0; k <= pasos; k++) { const a = a0 + ang * k / pasos; pts.push([cx + radio * Math.cos(a), cy + radio * Math.sin(a)]); }
        P.poly(pts, PALETA[i % PALETA.length]);
        a0 += ang;
      });
    }
    return y;
  }

  function dibujarRecibo(P, d) {
    const W = (PAGE_W - 2 * MARGEN - SEP) / 2;
    P.rect(0, 0, PAGE_W, PAGE_H, BLANCO);
    dibujarCopia(P, MARGEN, W, d, 'ORIGINAL', 'Firma del empleado');
    dibujarCopia(P, MARGEN + W + SEP, W, d, 'DUPLICADO', 'Firma del empleador');
    P.line(PAGE_W / 2, 3, PAGE_W / 2, PAGE_H - 3, [150, 150, 150], 0.2, true);
  }

  // ------------------------------------------------------------------ salidas
  function reciboPDF(d) {
    const { jsPDF } = global.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    doc.setProperties({ title: 'Recibo ' + d.periodo + ' - ' + d.emp.nombre, creator: 'Liquidador de Sueldos' });
    dibujarRecibo(pintorPDF(doc), d);
    return doc;
  }

  function reciboCanvas(canvas, d, anchoPx) {
    const s = anchoPx / PAGE_W, dpr = global.devicePixelRatio || 1;
    canvas.width = Math.round(PAGE_W * s * dpr); canvas.height = Math.round(PAGE_H * s * dpr);
    canvas.style.width = Math.round(PAGE_W * s) + 'px'; canvas.style.height = Math.round(PAGE_H * s) + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dibujarRecibo(pintorCanvas(ctx, s), d);
  }

  global.Recibo = { reciboPDF, reciboCanvas, periodoTxt, fechaTxt };
})(this);

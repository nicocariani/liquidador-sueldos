/* Envío de recibos por Gmail.
 * El liquidador no guarda contraseñas: le pasa cada PDF a un Google Apps Script
 * del estudio (ver la carpeta gmail/), que manda el mail desde la cuenta de Gmail
 * que lo implementó. Este archivo solo arma los textos y hace la llamada. */
(function (global) {
  'use strict';

  function envioInicial() {
    return {
      url: '',                     // URL de la aplicación web del Apps Script (termina en /exec)
      clave: '',                   // la misma clave que figura en el script
      modo: 'borrador',            // 'borrador' = quedan en Borradores de Gmail para revisar | 'enviar' = salen directo
      remitente: '',               // nombre que ve el empleado como remitente
      asunto: 'Recibo de sueldo {periodo} - {empresa}',
      cuerpo: 'Hola {nombre}:\n\nTe enviamos adjunto tu recibo de sueldo de {periodo} de {empresa}.\n\nSaludos,\n{remitente}'
    };
  }

  /** Reemplaza {campo} por su valor. Los campos desconocidos quedan como están. */
  function plantilla(txt, vars) {
    return String(txt || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null && vars[k] !== '' ? String(vars[k]) : m));
  }

  const emailValido = (s) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(s || '').trim());

  /** Llama al Apps Script. Devuelve la respuesta ({ok:true,...}) o lanza un Error con un mensaje entendible. */
  async function llamar(url, cuerpo) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(String(url || '').trim())) {
      throw new Error('La dirección del script no es válida: tiene que empezar con https://script.google.com/ y terminar en /exec.');
    }
    let r;
    try {
      // text/plain evita el control previo de CORS; Apps Script igual recibe el JSON.
      r = await fetch(url.trim(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo), redirect: 'follow' });
    } catch (e) {
      throw new Error('No hay conexión con Google o el script no permite el acceso. Revisá que esté implementado con acceso "Cualquier usuario".');
    }
    const txt = await r.text();
    let d;
    try { d = JSON.parse(txt); } catch (e) {
      throw new Error(/<html/i.test(txt)
        ? 'Google devolvió una página en lugar de una respuesta del script. Revisá que la implementación sea "Aplicación web", ejecutada como vos y con acceso "Cualquier usuario".'
        : 'El script devolvió una respuesta que no se entiende.');
    }
    if (!d.ok) throw new Error(d.error || 'El script informó un error sin detalle.');
    return d;
  }

  const api = { envioInicial, plantilla, emailValido, llamar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Envio = api;
})(this);

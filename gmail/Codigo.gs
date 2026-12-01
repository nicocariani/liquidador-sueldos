/**
 * Liquidador de Sueldos — envío de recibos por Gmail.
 *
 * Este script recibe cada recibo en PDF desde el liquidador y lo manda (o lo deja
 * en Borradores) desde la cuenta de Gmail que lo implementa. No guarda nada.
 *
 * INSTALACIÓN (una sola vez, ~5 minutos):
 *  1. Entrá a https://script.google.com con la cuenta de Gmail del estudio → "Nuevo proyecto".
 *  2. Borrá lo que aparece y pegá TODO este archivo. Cambiá la CLAVE de abajo por una propia.
 *  3. Guardá (Ctrl+S). Ponele de nombre "Liquidador - envío de recibos".
 *  4. Botón "Implementar" → "Nueva implementación" → tipo "Aplicación web".
 *       Ejecutar como: Yo        Quién tiene acceso: Cualquier usuario
 *  5. "Implementar" → autorizá los permisos de Gmail que pide Google.
 *  6. Copiá la "URL de la aplicación web" (termina en /exec) y pegala, junto con la
 *     CLAVE, en el liquidador: menú "Envío por mail".
 *
 * Si más adelante cambiás este código: Implementar → Administrar implementaciones →
 * editar (lápiz) → Versión: "Nueva versión" → Implementar. La URL no cambia.
 */

// Cambiá esta clave por una propia (letras y números, larga). Es la que se carga en el liquidador.
const CLAVE = 'CAMBIAR-ESTA-CLAVE';

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (CLAVE === 'CAMBIAR-ESTA-CLAVE') return responder({ ok: false, error: 'Falta cambiar la CLAVE en el script.' });
    if (d.clave !== CLAVE) return responder({ ok: false, error: 'La clave no coincide con la del script.' });

    if (d.accion === 'probar') {
      return responder({ ok: true, cuenta: Session.getEffectiveUser().getEmail(), cupo: MailApp.getRemainingDailyQuota() });
    }

    if (d.accion === 'enviar') {
      if (!d.para) return responder({ ok: false, error: 'Falta el mail del destinatario.' });
      const pdf = Utilities.newBlob(Utilities.base64Decode(d.pdf), 'application/pdf', d.archivo || 'recibo.pdf');
      const opciones = { attachments: [pdf] };
      if (d.remitente) opciones.name = d.remitente;
      if (d.cc) opciones.cc = d.cc;
      if (d.modo === 'enviar') GmailApp.sendEmail(d.para, d.asunto, d.texto, opciones);
      else GmailApp.createDraft(d.para, d.asunto, d.texto, opciones);
      return responder({ ok: true, modo: d.modo === 'enviar' ? 'enviado' : 'borrador' });
    }

    return responder({ ok: false, error: 'Acción desconocida: ' + d.accion });
  } catch (err) {
    return responder({ ok: false, error: String(err && err.message || err) });
  }
}

// Para comprobar desde el navegador que la implementación responde.
function doGet() {
  return responder({ ok: true, mensaje: 'El script del liquidador está funcionando.' });
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

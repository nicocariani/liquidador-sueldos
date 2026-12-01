/* Guardado de datos.
 * Modo "carpeta": los datos se guardan en datos.json dentro de una carpeta elegida por el usuario
 *   (File System Access API de Edge/Chrome), con respaldos en respaldos/ y los PDF en Recibos/.
 * Modo "navegador": si no hay carpeta conectada, los datos quedan en el navegador (IndexedDB)
 *   y se pueden exportar/importar a mano. */
(function (global) {
  'use strict';

  const ARCHIVO = 'datos.json';
  const MAX_RESPALDOS = 40;

  // ------------------------------------------------------------- IndexedDB (clave/valor)
  function idb() {
    return new Promise((ok, mal) => {
      const req = indexedDB.open('liquidador-sueldos', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => mal(req.error);
    });
  }
  async function kvGet(k) {
    try {
      const db = await idb();
      return await new Promise((ok, mal) => {
        const r = db.transaction('kv').objectStore('kv').get(k);
        r.onsuccess = () => { ok(r.result); db.close(); };
        r.onerror = () => { mal(r.error); db.close(); };
      });
    } catch (e) { return undefined; }
  }
  async function kvSet(k, v) {
    try {
      const db = await idb();
      await new Promise((ok, mal) => {
        const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k);
        t.oncomplete = () => { ok(); db.close(); };
        t.onerror = () => { mal(t.error); db.close(); };
      });
    } catch (e) { /* sin IndexedDB: se sigue trabajando en memoria */ }
  }

  // ------------------------------------------------------------- archivos
  const soportaCarpeta = () => typeof global.showDirectoryPicker === 'function';

  async function leerJSON(dir, nombre) {
    try {
      const fh = await dir.getFileHandle(nombre);
      const txt = await (await fh.getFile()).text();
      return txt.trim() ? JSON.parse(txt) : null;
    } catch (e) {
      if (e.name === 'NotFoundError') return null;
      throw e;
    }
  }
  async function escribir(dir, nombre, contenido) {
    const fh = await dir.getFileHandle(nombre, { create: true });
    const w = await fh.createWritable();
    await w.write(contenido);
    await w.close();
  }
  async function subcarpeta(dir, partes) {
    let d = dir;
    for (const p of partes) d = await d.getDirectoryHandle(p, { create: true });
    return d;
  }
  const limpiar = (s) => String(s || '').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim() || 'sin nombre';
  const sello = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };

  const Almacen = {
    dir: null,           // carpeta conectada
    estado: 'navegador', // 'carpeta' | 'permiso' (hay carpeta pero falta autorizar) | 'navegador'
    respaldoHecho: false,

    get nombreCarpeta() { return this.dir ? this.dir.name : ''; },
    soportaCarpeta,

    /** Carga inicial: devuelve los datos guardados (o null si no hay nada). */
    async iniciar() {
      const h = await kvGet('carpeta');
      if (h && soportaCarpeta()) {
        this.dir = h;
        let perm = 'prompt';
        try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { /* handle inválido */ }
        if (perm === 'granted') {
          this.estado = 'carpeta';
          const datos = await leerJSON(h, ARCHIVO);
          if (datos) return datos;
        } else {
          this.estado = 'permiso';
        }
      }
      return (await kvGet('datos')) || null;
    },

    /** Pide permiso de nuevo sobre la carpeta guardada (requiere un clic del usuario). */
    async reconectar() {
      if (!this.dir) return null;
      const perm = await this.dir.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') return null;
      this.estado = 'carpeta';
      return await leerJSON(this.dir, ARCHIVO);
    },

    /** Elige una carpeta. Si ya tiene datos.json los devuelve; si no, devuelve null (y se guardan los actuales). */
    async elegirCarpeta() {
      const h = await global.showDirectoryPicker({ id: 'liquidador-sueldos', mode: 'readwrite' });
      this.dir = h;
      this.estado = 'carpeta';
      this.respaldoHecho = false;
      await kvSet('carpeta', h);
      return await leerJSON(h, ARCHIVO);
    },

    /** Lee datos.json de la carpeta conectada (para verificar que se guardó). */
    async leerDatos() { return this.dir ? await leerJSON(this.dir, ARCHIVO) : null; },

    /** Vuelve al modo navegador si la carpeta no se pudo usar. */
    olvidarCarpeta() { this.dir = null; this.estado = 'navegador'; this.respaldoHecho = false; kvSet('carpeta', null); },

    async guardar(datos) {
      datos.guardado = new Date().toISOString();
      const txt = JSON.stringify(datos, null, 1);
      await kvSet('datos', datos);
      if (this.estado !== 'carpeta') return 'navegador';
      if (!this.respaldoHecho) {
        // Una vez por sesión: copia del archivo anterior en respaldos/
        try {
          const previo = await leerJSON(this.dir, ARCHIVO);
          if (previo) {
            const r = await subcarpeta(this.dir, ['respaldos']);
            await escribir(r, 'datos_' + sello() + '.json', JSON.stringify(previo, null, 1));
            const nombres = [];
            for await (const [n] of r.entries()) if (/^datos_.*\.json$/.test(n)) nombres.push(n);
            nombres.sort();
            for (const n of nombres.slice(0, Math.max(0, nombres.length - MAX_RESPALDOS))) await r.removeEntry(n);
          }
        } catch (e) { console.warn('No se pudo hacer el respaldo', e); }
        this.respaldoHecho = true;
      }
      await escribir(this.dir, ARCHIVO, txt);
      return 'carpeta';
    },

    /** Guarda un PDF en Recibos/<empresa>/<AAAA-MM>/ . Devuelve la ruta relativa. */
    async guardarPDF(empresa, periodo, nombre, blob) {
      const d = await subcarpeta(this.dir, ['Recibos', limpiar(empresa), periodo]);
      await escribir(d, limpiar(nombre) + '.pdf', blob);
      return 'Recibos/' + limpiar(empresa) + '/' + periodo + '/' + limpiar(nombre) + '.pdf';
    },

    limpiar
  };

  global.Almacen = Almacen;
})(this);

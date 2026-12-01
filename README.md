# Liquidador de Sueldos

Liquidación mensual de sueldos con recibos según el art. 140 de la LCT y envío por Gmail.

**Usar la app:** https://nicocariani.github.io/liquidador-sueldos/ (abrir con Microsoft Edge o Google Chrome).

- Los datos (empresas, empleados, sueldos) **no se suben a ningún lado**: quedan en la computadora de cada usuario, en una carpeta que elige él mismo, o en su navegador.
- El envío de recibos por mail usa un Google Apps Script propio del estudio (`gmail/Codigo.gs`).
- Pruebas del motor de cálculo: `node pruebas/validar-calculo.js app/calc.js`

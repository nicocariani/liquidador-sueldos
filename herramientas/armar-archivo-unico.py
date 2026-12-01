"""Arma "Para compartir/Liquidador de Sueldos.html": la app entera en un solo archivo
(estilos y scripts adentro), para mandarla por mail o subirla a Netlify/GitHub Pages.
Uso (desde la carpeta del liquidador):  python herramientas/armar-archivo-unico.py"""
import os, re
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
leer = lambda p: open(os.path.join(raiz, p), encoding='utf-8').read()
h = leer('Liquidador.html')
h = h.replace('<link rel="stylesheet" href="app/estilos.css">', '<style>\n' + leer('app/estilos.css') + '\n</style>')
h = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + leer(m.group(1)).replace('</script', '<\\/script') + '\n</script>', h)
os.makedirs(os.path.join(raiz, 'Para compartir'), exist_ok=True)
salida = os.path.join(raiz, 'Para compartir', 'Liquidador de Sueldos.html')
open(salida, 'w', encoding='utf-8').write(h)
print('Listo:', salida, '(%d KB)' % (len(h) // 1024))

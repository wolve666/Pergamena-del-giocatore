#!/usr/bin/env python3
"""Copia nella Pergamena la grafica e il codice comune del Grimorio del Master.

La Pergamena usa la stessa impostazione grafica del Grimorio, identica, e le stesse
regole (classi, razze, incantesimi, equipaggiamento, scheda del personaggio).
Questo script prende l'index.html del Grimorio e ne ricava:
  css/grimorio.css  lo stile, così com'è
  js/grimorio.js    il codice, con poche modifiche elencate in MODIFICHE
Le parti solo del giocatore stanno in css/pergamena.css e js/pergamena.js e non
vengono toccate. Uso:
  python3 strumenti/aggiorna-base.py                 # scarica dal repository del Grimorio
  python3 strumenti/aggiorna-base.py percorso/index.html
"""
import json, re, sys, urllib.request
from pathlib import Path

URL = 'https://raw.githubusercontent.com/PalomitaGhGhGh/Grimorio-del-master/main/index.html'
QUI = Path(__file__).resolve().parent.parent

# (descrizione, cerca, sostituisci): ogni voce deve trovare esattamente un punto.
MODIFICHE = [
    ('archivio separato da quello del master',
     r"const KEY='grimorio-master-v1';", "const KEY='pergamena-giocatore-v1';"),
    ('versione della Pergamena',
     r"const APP_VERSION='([\d.]+)';", r"const APP_VERSION=PERGAMENA_VERSIONE,GRIMORIO_VERSIONE='\1';"),
    ('nessun dato di esempio del master',
     r"let S=\{round:1.*?\n(?=try\{const x=localStorage)",
     "let S={round:1,turn:0,th:'',cs:[],pcs:[],lib:[],notes:[],cur:null};\n"),
    ('immagini con indirizzo completo, perché lo stile sta in css/ e non dentro la pagina',
     r'"url\(\'"\+HOMEBG\+"\'\)"', '"url(\'"+new URL(HOMEBG,location.href).href+"\')"'),
    ('logo con indirizzo completo',
     r'"url\(\'img/logo\.webp\'\)"', '"url(\'"+new URL(\'img/logo.webp\',location.href).href+"\')"'),
    ('logo piccolo con indirizzo completo',
     r'"url\(\'img/logo-piccolo\.webp\'\)"', '"url(\'"+new URL(\'img/logo-piccolo.webp\',location.href).href+"\')"'),
    ('l\'avvio lo fa js/pergamena.js',
     r"\nsetVerLabels\(\);\napplyTheme\(\);r\(\);\s*$", "\n"),
]

def main():
    if len(sys.argv) > 1:
        html = Path(sys.argv[1]).read_text(encoding='utf-8')
        fonte = sys.argv[1]
    else:
        html = urllib.request.urlopen(URL).read().decode('utf-8')
        fonte = URL
    css = re.search(r'<style>\n?(.*?)</style>', html, re.S).group(1)
    js = re.search(r'three\.min\.js"></script>\s*<script>\n?(.*?)</script>', html, re.S).group(1)
    for nome, cerca, sost in MODIFICHE:
        js, n = re.subn(cerca, sost, js, flags=re.S)
        if n != 1:
            sys.exit(f'Modifica non applicata ({n} punti trovati): {nome}. Il Grimorio è cambiato, controlla MODIFICHE.')
    versione = re.search(r"GRIMORIO_VERSIONE='([\d.]+)'", js).group(1)
    testa = f'/* Copiato dal Grimorio del Master v{versione} con strumenti/aggiorna-base.py: non modificare a mano. */\n'
    (QUI / 'css/grimorio.css').write_text(testa + css, encoding='utf-8')
    (QUI / 'js/grimorio.js').write_text(testa + js, encoding='utf-8')
    (QUI / 'strumenti/base-grimorio.json').write_text(json.dumps({'fonte': fonte, 'versione': versione}, indent=2) + '\n')
    print(f'Base aggiornata al Grimorio v{versione}: css {len(css)//1024} KB, js {len(js)//1024} KB')

main()

// Genera js/demo-tavolo.js: il tavolo di prova della Pergamena, ricavato dalla scena di esempio dell'Atelier
// ("Il guado del mulino"), già ridotto a scheletro (griglia, terreni per tipo, muri, aperture, ostacoli, pedine).
// Uso: node strumenti/demo-tavolo.mjs <cartella dell'Atelier delle Mappe>  > js/demo-tavolo.js
import { pathToFileURL } from 'node:url';
const base = process.argv[2];
const { scenaEsempio } = await import(pathToFileURL(base + '/js/esempio.js'));
const { TERRENI, OGGETTI } = await import(pathToFileURL(base + '/ponte/scena.js'));
let n = 0; Math.random = () => ((n = (n * 16807 + 12345) % 2147483647) / 2147483647); // id stabili
const sc = scenaEsempio();
const T = Object.fromEntries(TERRENI.map(t => [t.id, t])), O = Object.fromEntries(OGGETTI.map(o => [o.tipo, o]));
// tipo di casella: 0 erba/libero, 1 acqua, 2 difficile, 3 roccia (blocca), 4 costruito (pavimento)
const tipo = id => { const t = T[id] || {}; return t.blocca ? 3 : /acqua/.test(t.chiave) ? 1 : t.difficile ? 2 : t.netto || /pavimento|legno|ciottol|pietra/.test(t.chiave) ? 4 : 0; };
const r2 = v => Math.round(v * 100) / 100;
const PG = [['Thorin Pietrascura', 3, 15], ['Lyra Ventolesto', 4, 16], ['Borg il Tonante', 2, 16], ['Mira Fiammafatua', 4, 14]];
const MOSTRI = [['Goblin arciere 1', 16, 5, 1], ['Goblin arciere 2', 13, 3, 1], ['Orco brutale', 9, 3, 2], ['Lupo feroce', 6, 9, 1]];
const out = {
  formato: 'tavolo', versione: 1, nome: sc.nome, demo: true,
  w: sc.griglia.w, h: sc.griglia.h, metri: sc.griglia.metri,
  caselle: sc.terreno.map(tipo).join(''),
  muri: sc.muri.map(m => ({ id: m.id, punti: m.punti, chiuso: !!m.chiuso })),
  aperture: sc.aperture.map(a => ({ id: a.id, muro: a.muro, seg: a.seg, t: r2(a.t), larghezza: a.larghezza || 1, tipo: a.tipo, aperta: !!a.aperta })),
  ostacoli: sc.oggetti.filter(o => O[o.tipo]?.blocca).map(o => ({ nome: O[o.tipo].nome, x: r2(o.x), y: r2(o.y), r: r2((O[o.tipo].dim || 1) * (o.scala || 1) / 2 * (o.tipo === 'albero' ? .5 : .8)) })),
  pedine: [
    ...PG.map(([nome, x, y], i) => ({ id: 'pg' + i, nome, tipo: 'giocatore', x, y, taglia: 1 })),
    ...MOSTRI.map(([nome, x, y, t], i) => ({ id: 'mo' + i, nome: nome.replace(/ \d$/, ''), tipo: 'creatura', x, y, taglia: t })),
  ],
};
console.log(`// Generato da strumenti/demo-tavolo.mjs: non modificare a mano.\nconst TAVOLO_DEMO = ${JSON.stringify(out)};`);

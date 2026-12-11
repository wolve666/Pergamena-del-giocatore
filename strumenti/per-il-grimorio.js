/* Da aggiungere al Grimorio del Master (index.html, nello script principale)
   per scambiare i personaggi con la Pergamena senza file.

   Il personaggio viaggia dentro un link: #pg1=<scheda compressa>.
   - "Invia alla Pergamena": apre il menu Condividi del telefono (WhatsApp, Telegram, Quick Share…)
     con un link alla Pergamena; il giocatore lo tocca e la scheda entra nel suo telefono.
   - Quando il giocatore usa "Invia al master", il link apre il Grimorio con #pg1=…:
     daPergamena() lo legge, chiede conferma e aggiunge o aggiorna il personaggio nel party.

   Collegamento con il resto del Grimorio:
   1. incolla questo file nello script, prima di `applyTheme();r();` finale;
   2. aggiungi dopo `applyTheme();r();` la riga:  daPergamena();
   3. nella scheda del party (vPcs), accanto a "Elimina personaggio", aggiungi:
        <button onclick="inviaPergamena('${p.id}')">Invia alla Pergamena</button>
   Usa uid, esc, fix, save, r, openDlg, closeDlg e S.pcs, che il Grimorio ha già. */

const PERGAMENA_URL = 'https://wolve666.github.io/Pergamena-del-giocatore/';

const pgB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const pgDeB64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pgComprimi(t) { return pgB64(new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); }
async function pgDecomprimi(c) { return new Response(new Blob([pgDeB64(c)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }

async function inviaPergamena(id) {
  const p = S.pcs.find(x => x.id === id); if (!p) return;
  const c = JSON.parse(JSON.stringify(p)); delete c.demo;
  const link = PERGAMENA_URL + '#pg1=' + await pgComprimi(JSON.stringify(Object.assign({ formato: 'personaggio', versione: 1, aggiornato: new Date().toISOString() }, c)));
  const testo = `${p.n}: la tua scheda per la Pergamena. Tocca il link per importarla.\n${link}`;
  if (navigator.share) { try { await navigator.share({ title: 'Scheda di ' + p.n, text: testo }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link); openDlg('Link copiato', `<p>Incollalo in un messaggio per ${esc(p.n)}.</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>`); }
  catch (e) { openDlg('Copia il link', `<textarea readonly style="width:100%;min-height:120px">${esc(link)}</textarea><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>`); }
}

let PG_IN = null;
async function daPergamena() {
  const m = location.hash.match(/pg1=([A-Za-z0-9_-]+)/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let o; try { o = JSON.parse(await pgDecomprimi(m[1])); } catch (e) { openDlg('Scheda non riconosciuta', '<p>Il link non contiene una scheda valida: forse non è stato copiato tutto.</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>'); return; }
  if (!o || !o.n || !o.st) return;
  PG_IN = o;
  const c = S.pcs.some(x => x.id === o.id);
  openDlg(c ? 'Aggiornare il personaggio?' : 'Aggiungere al party?', `<p><b>${esc(o.n)}</b> ${esc(o.cl || '')} lv ${+o.lv || 1}, dalla Pergamena.${c ? ' La scheda che hai nel party viene sostituita da questa.' : ''}</p><div class="row"><button class="pri" onclick="pgAccetta()">${c ? 'Aggiorna' : 'Aggiungi'}</button><button onclick="PG_IN=null;closeDlg()">Annulla</button></div>`);
}
function pgAccetta() {
  const o = PG_IN; PG_IN = null; if (!o) return;
  const p = JSON.parse(JSON.stringify(o));
  ['formato', 'versione', 'aggiornato'].forEach(k => delete p[k]);
  if (!p.id) p.id = uid();
  const i = S.pcs.findIndex(x => x.id === p.id);
  if (i >= 0) S.pcs[i] = p; else S.pcs.push(p);
  fix(p); save(); closeDlg(); tab = 'pcs'; r();
}

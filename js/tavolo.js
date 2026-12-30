/* Pergamena · Tavolo: la mappa scheletrica del gioco sul telefono del giocatore.
   Niente pittura né illustrazioni: griglia, terreni per tipo, muri, porte, ostacoli e pedine.
   Per ora mostra il tavolo di prova (js/demo-tavolo.js, la scena di esempio dell'Atelier);
   quando ci sarà la stanza di gioco lo stesso disegno riceverà il tavolo vero dal master.
   Fuori dal combattimento il movimento è libero: tocchi la tua pedina, poi la casella. */

const CHIAVE_TAV = 'pergamena.tavolo';
let TAV = null, TZOOM = 1, TSEL = null, TINFO = '';
// "Mappe del capitolo" (FEDERICO 18/12): le altre mappe già visitate del capitolo in corso, mandate dal master come ricordo
// (solo lo scoperto, senza creature). TRIC = quale ricordo si sta guardando (null = la mappa dove sei).
let RICORDI = (() => { try { return JSON.parse(localStorage.getItem('pergamena.ricordi')) || []; } catch (e) { return []; } })(), TRIC = null;
const ricordo = () => TRIC != null && RICORDI[TRIC] ? RICORDI[TRIC] : null;
const tavVista = () => (ricordo() || {}).mappa || TAV;
function guardaRicordo(i) { TRIC = i; TSEL = null; TINFO = ricordo() ? 'È un ricordo: vedi solo quello che avete scoperto, senza creature.' : ''; r(); }

function caricaTavolo() {
  if (TAV) return TAV;
  try { const t = JSON.parse(localStorage.getItem(CHIAVE_TAV)); if (t && t.formato === 'tavolo') TAV = t; } catch (e) {}
  if (!TAV) TAV = JSON.parse(JSON.stringify(TAVOLO_DEMO));
  return TAV;
}
function salvaTavolo() { try { localStorage.setItem(CHIAVE_TAV, JSON.stringify(TAV)); } catch (e) {} }
function resetTavolo() { TAV = JSON.parse(JSON.stringify(TAVOLO_DEMO)); TSEL = null; TINFO = 'Tavolo di prova rimesso come all’inizio.'; salvaTavolo(); r(); }

// La pedina del giocatore: quella con il nome del personaggio corrente.
const normN = s => String(s || '').toLowerCase().trim();
function miaPedina() {
  if (TAV.tua) { const d = TAV.pedine.find(x => x.id === TAV.tua); if (d) return d; }
  const p = curPg(); return p ? TAV.pedine.find(d => d.tipo === 'giocatore' && normN(d.nome) === normN(p.n)) : null;
}

// ---------- Stanza di gioco (js/stanza.js): il tavolo vero arriva dall'Atelier del master ----------
const CHIAVE_STANZA = 'pergamena.stanza';
let STANZA = null;
const STATI_ST = { collegamento: 'Collegamento…', dentro: 'Collegato', rete: 'Linea persa: riprovo…', assente: 'Il master non ha aperto questa stanza: riprovo…', diretto: 'Il master c’è, ma la rete non lascia passare il collegamento: riprovo…', fuori: 'Fuori dalla stanza' };
function idTelefono() { let i = localStorage.getItem('pergamena.idTelefono'); if (!i) { i = Math.random().toString(36).slice(2, 10); localStorage.setItem('pergamena.idTelefono', i); } return i; }
function entraStanza(codice) {
  codice = Stanza.pulisci(codice);
  if (codice.length !== 4) { TINFO = 'Il codice della stanza ha 4 lettere: lo vedi sullo schermo del master.'; r(); return; }
  if (window.Stanza && Stanza.log) Stanza.log(`Pergamena ${typeof PERGAMENA_VERSIONE !== 'undefined' ? PERGAMENA_VERSIONE : '?'}`);
  if (STANZA) STANZA.esci();
  localStorage.setItem(CHIAVE_STANZA, codice);
  STANZA = Stanza.entra(codice, () => { const p = curPg(); return { id: idTelefono(), nome: p ? p.n : 'Giocatore', pg: p ? p.n : '', versione: PERGAMENA_VERSIONE }; }, {
    stato: (s, st) => { const prima = STANZA && STANZA._vistoDiretto; const e = $('stst'); if (e) e.textContent = STATI_ST[s] || s; if (s === 'dentro') mandaScheda(true); if (STANZA) STANZA._vistoDiretto = s === 'diretto'; if (!!prima !== (s === 'diretto')) r(); },
    messaggio: m => {
      if (m.tipo === 'tavolo' && m.dati && m.dati.formato === 'tavolo') {
        const eraMappa = TAV && TAV.mappa, eraDemo = TAV && TAV.demo, eraScontro = TAV && !!TAV.combattimento, eraTurno = TAV && TAV.turno, eraMio = TAV && JSON.stringify(TAV.mio || null);
        TAV = m.dati; if (TSEL) TSEL = TAV.pedine.find(d => d.id === TSEL.id) || null; salvaTavolo();
        if (!eraScontro && TAV.combattimento) avvisoBreve('Inizia lo scontro!');
        // passo 5: il personaggio è passato su un'altra mappa (scala, porta, portale)
        if (eraMappa && TAV.mappa && eraMappa !== TAV.mappa) { TSEL = null; avvisoBreve('Sei in ' + TAV.mappa); }
        if (tab === 'tavolo') {
          // cambia il pannello sotto la mappa (inizio o fine scontro, cambio di turno): ridisegno tutto
          if (eraDemo || eraMappa !== TAV.mappa || eraScontro !== !!TAV.combattimento || eraTurno !== TAV.turno || (TAV.combattimento && eraMio !== JSON.stringify(TAV.mio || null))) ridisegnaSeLibero();
          else { const i = $('tavinfo'); if (i) i.innerHTML = infoTav(); disegnaTav(); }
        }
      }
      if (m.tipo === 'ricordi' && m.dati && Array.isArray(m.dati.lista)) {
        const nomeVisto = ricordo() && ricordo().nome; RICORDI = m.dati.lista;
        try { localStorage.setItem('pergamena.ricordi', JSON.stringify(RICORDI)); } catch (e) {}
        const i = RICORDI.findIndex(x => x.nome === nomeVisto); TRIC = i >= 0 ? i : null;
        if (tab === 'tavolo') ridisegnaSeLibero();
      }
      if (m.tipo === 'aggiunta' && m.dati && m.dati.testo) riceviAggiunta(m.dati);
      if (m.tipo === 'scontro' && m.dati && m.dati.id) riceviScontro(m.dati);
    },
  });
  TINFO = ''; r();
}
// Il master può solo AGGIUNGERE: un oggetto (in fondo a Equipaggiamento e note) o una nota (negli Appunti).
// Il giocatore può cancellare tutto. Ogni aggiunta arriva una volta sola (id).
function riceviAggiunta(d) {
  const p = curPg(); if (!p) return;
  const fatte = JSON.parse(localStorage.getItem('pergamena.aggiunte') || '[]'); if (d.id && fatte.includes(d.id)) return;
  const testo = String(d.testo).slice(0, 500);
  if (d.tipo === 'oggetto') p.inv = (p.inv ? p.inv.replace(/\s+$/, '') + '\n' : '') + '• ' + testo + ' (dal master)';
  else { if (!Array.isArray(S.notes)) S.notes = []; S.notes.unshift({ id: uid(), t: 'Nota del master', b: testo }); }
  if (d.id) { fatte.push(d.id); localStorage.setItem('pergamena.aggiunte', JSON.stringify(fatte.slice(-200))); }
  save(); avvisoBreve(d.tipo === 'oggetto' ? 'Il master ti ha dato: ' + testo : 'Nuova nota del master negli Appunti');
  ridisegnaSeLibero();
}
// ridisegna solo se il giocatore non sta scrivendo, e senza far saltare la pagina in cima
function ridisegnaSeLibero() {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.addEventListener('blur', () => setTimeout(ridisegnaSeLibero, 300), { once: true }); return; }
  const y = scrollY; r(); scrollTo(0, y);
}
function avvisoBreve(t) {
  let e = $('avviso-stanza'); if (!e) { e = document.createElement('div'); e.id = 'avviso-stanza'; document.body.appendChild(e); }
  e.textContent = t; e.className = 'on'; clearTimeout(e._t); e._t = setTimeout(() => { e.className = ''; }, 4000);
}
// Scontro: danni, cure e condizioni che il master segna nel Grimorio arrivano qui e cambiano la scheda.
// Ogni messaggio vale una volta sola (id). La scheda torna subito al master con "_visto" = l'ultimo
// messaggio applicato, così il Grimorio sa che i PF che riceve sono già quelli nuovi.
let VISTO = localStorage.getItem('pergamena.scontroVisto') || '';
function riceviScontro(d) {
  const p = curPg(); if (!p) return;
  const fatti = JSON.parse(localStorage.getItem('pergamena.scontri') || '[]');
  if (!fatti.includes(d.id)) {
    let t = '';
    const v = Math.abs(Math.floor(+d.pf || 0));
    if (v) t = applicaPf(p, d.pf < 0 ? -1 : 1, v).replace(/^Subiti/, 'Il master: subiti').replace(/^Curati/, 'Il master: curati');
    if (d.cond) {
      const c = p.stato.cond, i = c.indexOf(d.cond);
      if (d.on && i < 0) c.push(d.cond); else if (!d.on && i >= 0) c.splice(i, 1);
      t = (t ? t + ' ' : '') + (d.on ? 'Ora sei ' : 'Non sei più ') + String(d.cond).toLowerCase() + '.';
    }
    fatti.push(d.id); localStorage.setItem('pergamena.scontri', JSON.stringify(fatti.slice(-300)));
    save(); if (t) { GMSG = t; avvisoBreve(t); }
    ridisegnaSeLibero();
  }
  VISTO = d.id; localStorage.setItem('pergamena.scontroVisto', VISTO);
  mandaScheda(true);
}
// la scheda torna al master quando il giocatore la cambia (controllo ogni secondo e mezzo, solo se è cambiata)
let ultimaScheda = '';
function mandaScheda(sempre) {
  if (!STANZA || STANZA.stato !== 'dentro') return;
  const p = curPg(); if (!p) return; const j = JSON.stringify(p) + VISTO;
  if ((sempre || j !== ultimaScheda) && STANZA.invia('scheda', Object.assign({}, p, { _visto: VISTO }))) ultimaScheda = j;
}
setInterval(() => mandaScheda(false), 1500);
function esciStanza() { if (STANZA) STANZA.esci(); STANZA = null; localStorage.removeItem(CHIAVE_STANZA); RICORDI = []; TRIC = null; localStorage.removeItem('pergamena.ricordi'); TAV = JSON.parse(JSON.stringify(TAVOLO_DEMO)); salvaTavolo(); TINFO = 'Sei uscito dalla stanza: torna il tavolo di prova.'; r(); }
function boxStanza() {
  if (STANZA) return `<div class="stbox on"><span>Stanza <b>${esc(STANZA.codice)}</b> · <i id="stst">${esc(STATI_ST[STANZA.stato] || '')}</i></span><button onclick="esciStanza()">Esci</button><button onclick="apriRegistro()">Registro</button></div>`
    + (STANZA.stato === 'diretto' ? `<div class="sub">Il telefono trova la stanza ma non riesce a parlare col master: succede con alcune reti Wi-Fi che isolano i dispositivi. Prova con i dati mobili su tutti e due i telefoni, o con l'hotspot di uno dei due. <small>(${esc(STANZA.diagnosi || '')})</small></div>` : '');
  return `<div class="stbox"><label>Codice della stanza<input id="stcod" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="LUPO" value="${esc(localStorage.getItem(CHIAVE_STANZA) || '')}"></label><button class="pri" onclick="entraStanza($('stcod').value)">Entra</button></div>`;
}
// Rientro automatico all'apertura dell'app, se si era in una stanza.
addEventListener('load', () => { const c = localStorage.getItem(CHIAVE_STANZA); if (c && window.Stanza && window.Peer) entraStanza(c); });

function vTavolo() {
  caricaTavolo();
  const mia = miaPedina(), p = curPg();
  const aiuto = mia ? 'Tocca la tua pedina, poi la casella dove vuoi andare. Tocca il resto per sapere cos’è.'
    : p ? `Sul tavolo non c’è una pedina di ${esc(p.n)}: scegli uno dei personaggi di prova per muoverti.` : 'Scegli un personaggio per muoverti sul tavolo.';
  return `<div class="bar2"><h2 style="margin:0;margin-right:auto">Tavolo</h2><span class="sub">un dito scorre · due dita zoom</span></div>
  ${boxStanza()}
  ${RICORDI.length && !TAV.demo ? `<div class="ricordi"><span>Mappe del capitolo</span><button class="mini${TRIC == null ? ' on' : ''}" onclick="guardaRicordo(null)">Dove sei</button>${RICORDI.map((x, i) => `<button class="mini${TRIC === i ? ' on' : ''}" onclick="guardaRicordo(${i})">${esc(x.nome)}</button>`).join('')}</div>` : ''}
  <div class="tavinfo" id="tavinfo">${infoTav()}</div>
  <div class="tavscroll" id="tavscroll"><canvas id="tavola"></canvas></div>
  <div class="dmsg i" id="tavmsg">${esc(TINFO || aiuto)}</div>
  <div class="tavleg"><span><i class="lg pg"></i>Eroi</span><span><i class="lg mo"></i>Creature</span><span><i class="lg po"></i>Porta chiusa</span><span><i class="lg pa"></i>Porta aperta</span><span><i class="lg ac"></i>Acqua</span><span><i class="lg ro"></i>Ostacolo</span>${(TAV.passaggi || []).length ? '<span><i class="lg px"></i>Passaggio</span>' : ''}${TAV.nebbia ? '<span><i class="lg de"></i>Da esplorare</span><span><i class="lg bu"></i>Buio</span>' : ''}</div>
  ${TAV.demo ? '<div class="row"><button onclick="resetTavolo()">Rimetti il tavolo di prova come all’inizio</button></div>' : ''}
  ${TAV.combattimento && p ? pannelloScontro(p) : ''}`;
}

// In combattimento, sotto la mappa: la STESSA scheda Scontro del Grimorio (cardC, da js/grimorio.js), solo quella
// del proprio personaggio. Funziona come nel Grimorio: danni e cure, condizioni, attacchi (bonus e incantamento),
// altri danni, slot e risorse, abilità. PF e condizioni sono quelli della scheda del giocatore, che torna al master;
// iniziativa, effetti e concentrazione li manda il master (TAV.mio).
const ID_MIO = 'tel-mio';
function mioCombattente(p) {
  const M = TAV.mio || {}, E = eqc(p);
  let c = (S.cs || []).find(x => x.id === ID_MIO);
  if (!c) c = { id: ID_MIO, k: 'pc', c: [], fx: [] };
  S.cs = [c];
  Object.assign(c, { pid: p.id, n: p.n, k: 'pc', i: M.i == null ? null : M.i, ac: E.hasAc ? E.ac : (+p.ac || 10), hp: p.stato.pf, max: +p.hp || 1, c: p.stato.cond.slice(), fx: M.fx || [], conc: M.conc || null, cq: M.cq || null, msg: GMSG, mk: 'i' });
  return c;
}
function pannelloScontro(p) {
  const mio = TAV.turno && TAV.turno === TAV.tua, c = mioCombattente(p);
  S.turn = mio ? 0 : -1; S.round = TAV.round || 1;
  let card = c.i == null ? '' : cardC(c, 0);
  // il giocatore non toglie sé stesso dallo scontro e non cambia l'iniziativa: la tiene il master
  card = card.replace(/<button class="x" onclick="delC\([^)]*\)"[^>]*>✕<\/button>/, '').replace('<input class="init"', '<input class="init" readonly tabindex="-1"');
  return `<section class="scontro">
  <div class="dmsg ${mio ? 'r' : 'i'} sctu">${mio ? '⚡ Tocca a te: muoviti sulla mappa e agisci.' : 'Aspetta il tuo turno. Danni e condizioni che il master ti segna arrivano qui da soli.'}</div>
  ${card || `<div class="dmsg i">${GMSG ? esc(GMSG) + ' · ' : ''}Il master non ha ancora segnato la tua iniziativa.</div>${partiGioco(p).pf}`}
  ${typeof castPanel === 'function' ? castPanel() : ''}</section>`;
}
// i comandi della scheda Scontro sul proprio personaggio cambiano la scheda del giocatore (PF temporanei compresi)
(function () {
  const hp0 = hp, cond0 = cond;
  hp = function (id, s) {
    if (id !== ID_MIO) return hp0.apply(this, arguments);
    const p = curPg(), e = $('a-' + id), v = Math.abs(Math.floor(+(e && e.value) || 0)); if (!p || !v) return;
    GMSG = applicaPf(p, s < 0 ? -1 : 1, v); save(); mandaScheda(true); ridisegnaSeLibero();
  };
  cond = function (id, k) {
    if (id !== ID_MIO) return cond0.apply(this, arguments);
    const p = curPg(); if (!p) return; const c = p.stato.cond, i = c.indexOf(k); if (i < 0) c.push(k); else c.splice(i, 1);
    save(); mandaScheda(true); ridisegnaSeLibero();
  };
})();

// Azione su un'altra pedina (un compagno da curare, una creatura colpita): passa dal master, che la applica;
// se il compagno gioca da un'altra Pergamena, la cura gli arriva da sola.
let TBERS = null;
function pannelloBersaglio(d) {
  return `<b>${esc(d.nome)}</b>${d.tipo === 'giocatore' ? ' (compagno)' : d.tipo === 'png' ? ' (personaggio non giocante)' : ''}
  <div class="row tbers"><input id="tbq" type="number" inputmode="numeric" min="1" placeholder="0" aria-label="Quantità"><button class="dmg" onclick="azioneSu(-1)">Danno</button><button class="heal" onclick="azioneSu(1)">Cura</button></div>`;
}
function azioneSu(segno) {
  const e = $('tbq'), v = Math.abs(Math.floor(+(e && e.value) || 0)), m = $('tavmsg'); if (!TBERS || !v) { if (e) e.focus(); return; }
  const ok = STANZA && STANZA.invia('azione', { id: TBERS.id, pf: segno * v });
  TINFO = ok ? `${segno < 0 ? v + ' danni a ' : v + ' PF di cura a '}${TBERS.nome}: mandati al master.` : 'Non sei collegato al master: aspetta che torni la linea.';
  TBERS = null; if (m) m.textContent = TINFO;
}

// riga sopra la mappa: tavolo di prova o partita, e se si è in combattimento (dal Grimorio: turno = chi sta agendo)
function infoTav() {
  if (ricordo()) return `<b>Ricordo</b> · ${esc(ricordo().nome)} · solo quello che avete scoperto`;
  // gruppo diviso "a giro": fuori combattimento si muove un gruppo alla volta
  if (TAV.giro === 'attesa') return `<b>Partita</b> · ${esc(TAV.nome)} · <b>il gruppo è diviso: tocca all’altro gruppo</b>`;
  if (TAV.giro === 'tuo' && !TAV.fermi) return `<b>Partita</b> · ${esc(TAV.nome)} · <b>tocca al tuo gruppo</b> <button class="mini" onclick="passaGruppo()">Passa al gruppo dopo</button>`;
  const c = TAV.fermi ? '<b>movimenti fermati dal master</b>' : !TAV.combattimento ? 'fuori combattimento: movimento libero' : TAV.turno && TAV.turno === TAV.tua ? '<b>combattimento: è il tuo turno</b>' : 'combattimento: aspetta il tuo turno';
  return `${TAV.demo ? '<b>Tavolo di prova</b> · ' : '<b>Partita</b> · '}${esc(TAV.nome)} · ${c}`;
}
function passaGruppo() { if (STANZA && STANZA.invia('passa-gruppo', {})) { TINFO = 'Hai passato la mano all’altro gruppo.'; } else TINFO = 'Non sei collegato al master.'; const m = $('tavmsg'); if (m) m.textContent = TINFO; }
const fuoriTurno = () => TAV.combattimento && TAV.turno && TAV.turno !== TAV.tua;
function zoomTav(k) { TZOOM = Math.max(.5, Math.min(4, TZOOM * k)); disegnaTav(); }

// ---------- Gesti sulla mappa, come una mappa del telefono ----------
// un dito trascina e scorre la mappa, due dita avvicinano e allontanano (solo la mappa, non l'app),
// un tocco breve è l'azione del caso (pedina, casella, porta). Sul computer: rotella con Ctrl per lo zoom.
function gestiTav(box, tela) {
  if (box._gesti) return; box._gesti = 1;
  const P = new Map(); let tocco = null, pinza = null, ridis = 0;
  const zoomA = (k, cx, cy) => {
    const r0 = box.getBoundingClientRect(), x = cx - r0.left, y = cy - r0.top, fx = (box.scrollLeft + x) / (TZOOM), fy = (box.scrollTop + y) / (TZOOM);
    const z = Math.max(.5, Math.min(4, TZOOM * k)); if (z === TZOOM) return; TZOOM = z;
    if (!ridis) ridis = requestAnimationFrame(() => { ridis = 0; disegnaTav(); box.scrollLeft = fx * TZOOM - x; box.scrollTop = fy * TZOOM - y; });
  };
  box.addEventListener('pointerdown', e => {
    try { box.setPointerCapture(e.pointerId); } catch (x) {} P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 1) tocco = { x: e.clientX, y: e.clientY, t: Date.now(), sl: box.scrollLeft, st: box.scrollTop, mosso: false };
    else { tocco = null; const [a, b] = [...P.values()]; pinza = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; }
  });
  box.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size >= 2 && pinza) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1; zoomA(d / pinza.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinza.d = d; return; }
    if (tocco) { const dx = e.clientX - tocco.x, dy = e.clientY - tocco.y; if (Math.abs(dx) + Math.abs(dy) > 8) tocco.mosso = true; if (tocco.mosso) { box.scrollLeft = tocco.sl - dx; box.scrollTop = tocco.st - dy; } }
  });
  const fine = e => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (tocco && !tocco.mosso && e.type === 'pointerup' && Date.now() - tocco.t < 600) toccaTav(e, $('tavola') || tela);
    if (P.size < 2) pinza = null; if (!P.size) tocco = null;
  };
  box.addEventListener('pointerup', fine); box.addEventListener('pointercancel', fine);
  box.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomA(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
}

// ---------- Geometria: muri e aperture ----------
const segmentiMuro = m => { const s = []; for (let i = 0; i < m.punti.length - 1; i++) s.push([m.punti[i], m.punti[i + 1]]); if (m.chiuso && m.punti.length > 2) s.push([m.punti[m.punti.length - 1], m.punti[0]]); return s; };
// le porte segrete chiuse, per il giocatore, sono muro
const apVisibile = a => a.tipo !== 'segreta' || a.aperta;

function disegnaTav() {
  const tela = $('tavola'), box = $('tavscroll'); if (!tela || !box) return;
  const T = tavVista(), dpr = Math.min(devicePixelRatio || 1, 2);
  const C = Math.max(18, Math.floor((box.clientWidth - 2) / T.w)) * TZOOM, W = T.w * C, H = T.h * C;
  tela.style.width = W + 'px'; tela.style.height = H + 'px'; tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
  const g = tela.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); tela._c = C;
  // caselle
  const COL = ['#efe3c2', '#9cc3d8', '#e3d6a6', '#8d8478', '#e2d1ad'];
  // 9 = nero (fuori mappa o dove non si va), 8 = da esplorare (la mappa continua), vede[i] = '0': esplorato ma non visto adesso
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
    const i = y * T.w + x, k = +T.caselle[i] || 0;
    if (k === 9) { g.fillStyle = '#120e0b'; g.fillRect(x * C, y * C, C, C); continue; }
    if (k === 8) {
      g.fillStyle = '#4a4036'; g.fillRect(x * C, y * C, C, C);
      g.strokeStyle = 'rgba(239,227,194,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x * C, y * C + C / 2); g.lineTo(x * C + C / 2, y * C); g.moveTo(x * C + C / 2, y * C + C); g.lineTo(x * C + C, y * C + C / 2); g.stroke();
      continue;
    }
    g.fillStyle = COL[k] || COL[0]; g.fillRect(x * C, y * C, C, C);
    if (k === 2) { g.strokeStyle = '#b9a874'; g.lineWidth = 1; g.beginPath(); for (let q = -1; q < 2; q++) { g.moveTo(x * C + q * C / 2, y * C + C); g.lineTo(x * C + q * C / 2 + C, y * C); } g.stroke(); }
  }
  // griglia
  g.strokeStyle = 'rgba(60,45,30,.22)'; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x <= T.w; x++) { g.moveTo(x * C + .5, 0); g.lineTo(x * C + .5, H); }
  for (let y = 0; y <= T.h; y++) { g.moveTo(0, y * C + .5); g.lineTo(W, y * C + .5); }
  g.stroke();
  // esplorato ma non visto adesso: un ricordo, più spento
  if (T.vede) for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) { const i = y * T.w + x, k = +T.caselle[i] || 0; if (k < 8 && T.vede[i] === '0') { g.fillStyle = 'rgba(30,22,15,.38)'; g.fillRect(x * C, y * C, C, C); } }
  // ostacoli (alberi, massi, colonne…)
  for (const o of T.ostacoli) { g.fillStyle = 'rgba(90,82,72,.55)'; g.beginPath(); g.arc(o.x * C, o.y * C, Math.max(.25, o.r) * C, 0, 7); g.fill(); }
  // passaggi verso altri luoghi (scale, botole, portali, porte collegate)
  for (const q of T.passaggi || []) {
    const x = q.x * C, y = q.y * C, R = Math.max(7, C * .34);
    g.fillStyle = q.chiuso ? 'rgba(90,70,50,.85)' : 'rgba(31,110,128,.88)'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    g.strokeStyle = '#fbf3de'; g.lineWidth = Math.max(1.5, C * .06); g.setLineDash([3, 2]); g.beginPath(); g.arc(x, y, R - 2, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fbf3de'; g.font = `700 ${Math.round(R * 1.1)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.chiuso ? '×' : '⇅', x, y + 1);
  }
  // muri, con i buchi delle aperture visibili
  g.lineCap = 'round';
  for (const m of T.muri) segmentiMuro(m).forEach(([a, b], i) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, buchi = T.aperture.filter(ap => ap.muro === m.id && ap.seg === i && apVisibile(ap)).map(ap => [ap.t - ap.larghezza / 2 / L, ap.t + ap.larghezza / 2 / L]).sort((p, q) => p[0] - q[0]);
    const tratto = (s, e) => { if (e - s < 1e-4) return; g.beginPath(); g.moveTo((a[0] + (b[0] - a[0]) * s) * C, (a[1] + (b[1] - a[1]) * s) * C); g.lineTo((a[0] + (b[0] - a[0]) * e) * C, (a[1] + (b[1] - a[1]) * e) * C); g.stroke(); };
    g.strokeStyle = '#2a2320'; g.lineWidth = Math.max(3, C * .16); let t0 = 0;
    for (const [s, e] of buchi) { tratto(t0, Math.max(t0, s)); t0 = Math.max(t0, e); } tratto(t0, 1);
    // aperture: porte colorate, finestre azzurre, archi vuoti
    for (const ap of T.aperture.filter(ap => ap.muro === m.id && ap.seg === i && apVisibile(ap))) {
      const s = ap.t - ap.larghezza / 2 / L, e = ap.t + ap.larghezza / 2 / L;
      if (ap.tipo === 'arco') continue;
      g.strokeStyle = ap.tipo === 'finestra' ? '#5aa9d6' : ap.aperta ? '#5f9a3a' : '#8a4b1c';
      g.lineWidth = Math.max(3, C * (ap.tipo === 'finestra' ? .1 : .2)); if (ap.aperta) g.setLineDash([C * .18, C * .12]);
      tratto(s, e); g.setLineDash([]);
    }
  });
  // pedine
  const mia = miaPedina();
  for (const d of T.pedine) {
    if (d.x == null || d.nascosta) continue;
    const t = d.taglia || 1, cx = (d.x + t / 2) * C, cy = (d.y + t / 2) * C, R = t * C * .42, col = d.tipo === 'giocatore' ? '#2b6fb8' : d.tipo === 'png' ? '#c9a227' : '#b23a2c';
    g.fillStyle = '#fbf3de'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = Math.max(2, C * .1); g.stroke();
    if (d === mia) { g.strokeStyle = '#d9a944'; g.lineWidth = Math.max(2, C * .07); g.beginPath(); g.arc(cx, cy, R + C * .1, 0, 7); g.stroke(); }
    if (TSEL === d) { g.setLineDash([4, 3]); g.strokeStyle = '#d9a944'; g.lineWidth = 2; g.strokeRect(d.x * C + 2, d.y * C + 2, t * C - 4, t * C - 4); g.setLineDash([]); }
    g.fillStyle = '#2a2320'; g.font = `700 ${Math.round(R * .9)}px Almendra, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(d.nome.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase(), cx, cy + 1);
  }
  gestiTav(box, tela);
}

function toccaTav(e, tela) {
  const rc = tela.getBoundingClientRect(), C = tela._c, px = (e.clientX - rc.left) / C, py = (e.clientY - rc.top) / C, cx = Math.floor(px), cy = Math.floor(py);
  const T = tavVista(), mia = ricordo() ? null : miaPedina(), msg = t => { TINFO = t; const m = $('tavmsg'); if (m) m.textContent = t; };
  const ped = [...T.pedine].reverse().find(d => d.x != null && !d.nascosta && px >= d.x && py >= d.y && px < d.x + (d.taglia || 1) && py < d.y + (d.taglia || 1));
  if (ped && ped === mia && T.giro === 'attesa') { msg('Il gruppo è diviso: ora tocca all’altro gruppo. Aspetta che passino la mano.'); return; }
  if (ped && ped === mia && T.fermi) { msg('Il master ha fermato i movimenti: aspetta il suo via.'); return; }
  if (ped && ped === mia && fuoriTurno()) { msg('Siete in combattimento: puoi muoverti solo nel tuo turno.'); return; }
  if (ped && ped === mia) { TSEL = TSEL === mia ? null : mia; msg(TSEL ? 'Ora tocca la casella dove vuoi andare.' : 'Pedina lasciata.'); disegnaTav(); return; }
  if (ped && STANZA && !T.demo) { TBERS = ped; const m = $('tavmsg'); if (m) m.innerHTML = pannelloBersaglio(ped); return; }
  if (ped) { msg(`${ped.nome}${ped.tipo === 'giocatore' ? ' (compagno)' : ped.tipo === 'png' ? ' (personaggio non giocante)' : ''}`); return; }
  if (TSEL) {
    const k = +T.caselle[cy * T.w + cx] || 0;
    if (cx < 0 || cy < 0 || cx >= T.w || cy >= T.h) return;
    if (k === 9) { msg('Lì non si può andare.'); return; }
    if (k === 8) { msg('Lì non siete ancora stati: avvicinati al bordo per scoprire cosa c’è.'); return; }
    if (k === 3) { msg('Lì c’è la roccia: non ci puoi andare.'); return; }
    const pr = { x: TSEL.x, y: TSEL.y }; TSEL.x = cx; TSEL.y = cy;
    const passi = Math.max(Math.abs(cx - pr.x), Math.abs(cy - pr.y));
    msg(`Ti sei spostato di ${passi} ${passi === 1 ? 'casella' : 'caselle'} (${(passi * T.metri).toLocaleString('it-IT')} m).`);
    if (STANZA && !STANZA.invia('muovi', { id: TSEL.id, x: cx + (T.ox || 0), y: cy + (T.oy || 0) })) { TSEL.x = pr.x; TSEL.y = pr.y; msg('Non sei collegato al master: aspetta che torni la linea.'); TSEL = null; disegnaTav(); return; }
    TSEL = null; salvaTavolo(); disegnaTav(); return;
  }
  // porta, ostacolo o casella
  for (const m of T.muri) for (const [i, [a, b]] of segmentiMuro(m).entries())
    for (const ap of T.aperture.filter(ap => ap.muro === m.id && ap.seg === i && apVisibile(ap))) {
      const x = a[0] + (b[0] - a[0]) * ap.t, y = a[1] + (b[1] - a[1]) * ap.t;
      if (Math.hypot(px - x, py - y) < Math.max(.6, ap.larghezza / 2)) { msg(ap.tipo === 'finestra' ? 'Una finestra.' : ap.tipo === 'arco' ? 'Un passaggio ad arco.' : ap.aperta ? 'Una porta aperta.' : 'Una porta chiusa: per aprirla chiedi al master.'); return; }
    }
  const pz = (T.passaggi || []).find(q => Math.hypot(px - q.x, py - q.y) < .6);
  if (pz) { msg(`${pz.nome}: porta in un altro luogo${pz.chiuso ? ', ma per ora è chiuso' : '. Portaci la tua pedina per passare'}.`); return; }
  const o = T.ostacoli.find(o => Math.hypot(px - o.x, py - o.y) < Math.max(.4, o.r)); if (o) { msg(o.nome + '.'); return; }
  if (T.caselle[cy * T.w + cx] === '9') { msg(T.nebbia ? 'Buio: lì non si va.' : 'Qui non siete ancora stati.'); return; }
  if (T.caselle[cy * T.w + cx] === '8') { msg('Da esplorare: la mappa continua.'); return; }
  if (T.vede && T.vede[cy * T.w + cx] === '0') { msg('Ci siete già stati, ma ora non la vedete: le creature lì non si vedono.'); return; }
  msg(['Terreno libero.', 'Acqua: terreno difficile.', 'Terreno difficile.', 'Roccia: non si passa.', 'Pavimento.'][+T.caselle[cy * T.w + cx] || 0]);
}

// Registro del collegamento (js/stanza.js): da copiare o condividere quando la stanza non si collega
function apriRegistro() {
  const t = Stanza.registro ? Stanza.registro() : '';
  openDlg('Registro del collegamento', `<p class="sub">Solo eventi tecnici, niente schede. Mandalo a chi ti aiuta a capire dove si ferma il collegamento.</p>
  <textarea readonly style="width:100%;min-height:260px;font-size:12px">${esc(t)}</textarea>
  <div id="dmsg"></div><div class="row"><button class="pri" onclick="condividiRegistro()">Condividi</button><button onclick="copia(Stanza.registro(), 'Registro copiato.')">Copia</button><button onclick="Stanza.svuotaRegistro(); closeDlg()">Svuota</button><button onclick="closeDlg()">Chiudi</button></div>`);
}
async function condividiRegistro() {
  const t = Stanza.registro();
  if (IN_APP && window.PergamenaAndroid.condividi) { window.PergamenaAndroid.condividi('Registro stanza Pergamena', t); return; }
  if (navigator.share) { try { await navigator.share({ title: 'Registro stanza Pergamena', text: t }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copia(t, 'Registro copiato.');
}

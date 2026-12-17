/* Pergamena del giocatore: le parti solo del giocatore.
   Tutto il resto (grafica, scheda 5e, regole, incantesimi, equipaggiamento, dadi, appunti)
   arriva dal Grimorio del Master in js/grimorio.js, identico. Qui si ridefiniscono le
   schermate che nel Grimorio sono del master. */

const IN_APP = typeof window.PergamenaAndroid === 'object';
S.cur = S.cur || null;
let GMSG = '', GROLL = {};

/* Personaggio corrente e stato in gioco */
function curPg() {
  let p = S.pcs.find(x => x.id === S.cur);
  if (!p && S.pcs.length) { p = S.pcs[0]; S.cur = p.id; }
  if (p) fixPg(p);
  return p || null;
}
function fixPg(p) {
  fix(p);
  p.stato = Object.assign({ pf: +p.hp || 0, cond: [], conc: '' }, p.stato || {});
  if (!Array.isArray(p.stato.cond)) p.stato.cond = [];
  p.segreti = Array.isArray(p.segreti) ? p.segreti : [];
}
function scegliPg(id) { S.cur = id; OPEN = id; save(); closeDlg(); r(); }
function nuovoPg() {
  const id = uid();
  S.pcs.unshift({ id, n: 'Nuovo personaggio', cl: '', lv: 1, hp: 10, ac: 10, sp: 9, ib: 0, pp: 10,
    st: { FOR: 10, DES: 10, COS: 10, INT: 10, SAG: 10, CAR: 10 }, ab: [], inv: '' });
  S.cur = id; OPEN = id; save(); closeDlg(); tab = 'pcs'; r(); scrollTo(0, 0);
}
function delPc(id) {
  const p = P_(id);
  openDlg('Eliminare il personaggio?', `<p>La scheda di <b>${esc(p ? p.n : '')}</b> verrà cancellata da questo telefono. Se vuoi tenerla, esportala prima in un file.</p>
  <div class="row"><button class="dmg" onclick="confermaElimina('${id}')">Elimina</button><button onclick="invia('${id}')">Invia prima</button><button class="pri" onclick="closeDlg()">Annulla</button></div><div id="dmsg"></div>`);
}
function confermaElimina(id) {
  S.pcs = S.pcs.filter(x => x.id !== id);
  if (S.cur === id) S.cur = S.pcs[0] ? S.pcs[0].id : null;
  save(); closeDlg(); r();
}

/* Personaggi di prova: gli stessi quattro eroi della demo del Grimorio (DEMO in js/grimorio.js),
   con le pedine già sul tavolo di prova. Servono per provare scheda, tavolo e (poi) la stanza di gioco. */
function caricaDemo() {
  DEMO.forEach((d, i) => {
    const id = 'demo-' + i; if (S.pcs.some(p => p.id === id)) return;
    const p = Object.assign(JSON.parse(JSON.stringify(d)), { id, demo: 1 }); p.ab = p.ab.map(a => Object.assign({ id: uid() }, a));
    S.pcs.push(p); fixPg(p);
  });
  if (!S.pcs.some(p => p.id === S.cur && !p.demo)) S.cur = 'demo-0';
  save(); closeDlg(); scaffale();
}
function togliDemo() { S.pcs = S.pcs.filter(p => !p.demo); if (!S.pcs.some(p => p.id === S.cur)) S.cur = S.pcs[0] ? S.pcs[0].id : null; save(); closeDlg(); r(); }

/* Navigazione: le schermate del giocatore al posto di quelle del master */
function setTab(t) { tab = t; GMSG = ''; r(); scrollTo(0, 0); }
function r() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  document.body.classList.toggle('home-on', tab === 'home');
  const p = curPg(), h = $('hpg');
  if (h) h.textContent = p ? `${p.n}${p.cl ? ', ' + p.cl : ''} lv ${p.lv}` : 'La scheda del tuo eroe';
  $('main').innerHTML = ({ home: vHome, gioco: vGioco, tavolo: vTavolo, pcs: vScheda, lib: vRicerca, notes: vNotes, dice: vDice })[tab]();
  if (tab === 'dice') { mount3d(); paintRes(); }
  if (tab === 'tavolo') disegnaTav();
}

/* Menu iniziale: cartelli di legno come nel Grimorio */
function vHome() {
  const p = curPg();
  const sg = (t, ic, l, s, lato) => `<div class="sw ${lato}"><button class="sign" onclick="setTab('${t}')"><span>${ic}</span><b>${l}</b><small>${s}</small></button></div>`;
  return `<section class="home pghome" style="--hb:url('${new URL(HOMEBG, location.href).href}')"><div class="hbl"></div>
  <div class="hlogo" role="img" aria-label="Pergamena del giocatore"></div>
  <h1 class="ht">Pergamena del giocatore</h1>
  <button class="ver verh" onclick="checkVersion()" aria-label="Versione dell’app: tocca per controllare gli aggiornamenti">v${APP_VERSION}</button>
  <button class="pgcur" onclick="scaffale()">${p ? `<b>${esc(p.n)}</b><small>${esc(p.cl || 'Senza classe')} · livello ${p.lv} · cambia personaggio</small>` : '<b>Crea il tuo personaggio</b><small>o importa la scheda che ti hanno mandato</small>'}</button>
  <div class="post">
  ${sg('gioco', '⚔', 'Gioco', 'Punti ferita, attacchi, incantesimi', 'r')}
  ${sg('tavolo', '🗺', 'Tavolo', 'La mappa di gioco', 'l')}
  ${sg('pcs', '🛡', 'Scheda', 'Il personaggio completo', 'l')}
  ${sg('lib', '🔎', 'Ricerca', 'Incantesimi e oggetti', 'r')}
  ${sg('dice', '🎲', 'Dadi', 'Tira i dadi', 'l')}
  ${sg('notes', '📜', 'Appunti', 'Note di sessione', 'r')}
  </div>
  <button class="hset" onclick="openSettings()">⚙ Impostazioni</button></section>`;
}

/* Scaffale: i personaggi salvati sul telefono */
function scaffale() {
  const L = S.pcs.map(p => `<button class="pgrow ${p.id === S.cur ? 'on' : ''}" onclick="scegliPg('${p.id}')"><b>${esc(p.n)}${p.demo ? ' <small>· di prova</small>' : ''}</b><small>${esc(p.cl || 'Senza classe')} · lv ${p.lv} · PF ${p.hp} · CA ${p.ac}</small></button>`).join('');
  openDlg('I tuoi personaggi', `${L ? `<div class="pglist">${L}</div>` : '<p class="sub">Nessun personaggio su questo telefono.</p>'}
  <div class="row"><button class="pri" onclick="nuovoPg()">Nuovo personaggio</button><button onclick="incolla()">Incolla</button><button onclick="$('impf').click()">Da file</button></div>
  <div class="row">${S.pcs.some(p => p.demo) ? '<button onclick="togliDemo()">Togli i personaggi di prova</button>' : '<button onclick="caricaDemo()">Personaggi di prova</button>'}</div>
  ${S.cur ? `<div class="row"><button onclick="invia(S.cur)">Invia</button><button onclick="esportaPg(S.cur)">Esporta in file</button></div>` : ''}
  <input id="impf" type="file" accept=".json,application/json" hidden onchange="importData(this)">
  <div id="dmsg"></div><div class="row"><button onclick="closeDlg()">Chiudi</button></div>`);
}
const nessunPg = () => `<div class="empty">Non hai ancora un personaggio.<div class="row" style="justify-content:center;margin-top:12px"><button class="pri" onclick="nuovoPg()">Crea il personaggio</button><button onclick="incolla()">Incolla una scheda</button></div></div>`;

/* Scheda: la scheda del Grimorio, per il solo personaggio corrente */
function vScheda() {
  const p = curPg();
  if (!p) return `<h2>Scheda</h2>${nessunPg()}`;
  if (OPEN !== p.id) OPEN = p.id;
  const tutti = S.pcs;
  let h;
  try { S.pcs = [p]; h = vPcs(); } finally { S.pcs = tutti; }
  h = h.replace(/^<div class="bar2">[\s\S]*?<\/div>\n?/, '');
  return `<div class="bar2"><h2 style="margin:0;margin-right:auto">Scheda</h2><button onclick="scaffale()">Personaggi</button><button onclick="invia('${p.id}')">Invia</button></div>${h}`;
}

/* Ricerca: incantesimi e oggetti (mostri ed eventi restano al master) */
function vRicerca() {
  if (LT === 'm' || LT === 'e') LT = 's';
  const p = curPg(); if (p) LP = p.id;
  return vLib().replace(/<button class="[^"]*" onclick="LT='[me]';LMSG='';r\(\)">[^<]*<\/button>/g, '');
}

/* Gioco: quello che serve al tavolo, senza scorrere la scheda */
const sgn = n => (n >= 0 ? '+' : '') + n;
const pbOf = p => 2 + Math.floor(((+p.lv || 1) - 1) / 4);
function tira(expr) {
  const s = String(expr).replace(/\s+/g, '').replace(/[−–]/g, '-');
  let tot = 0, parti = [];
  for (const t of s.match(/[+-]?[^+-]+/g) || []) {
    const neg = t[0] === '-', b = t.replace(/^[+-]/, ''), m = b.match(/^(\d*)d(\d+)$/i);
    if (m) {
      const a = Array.from({ length: Math.min(+m[1] || 1, 50) }, () => d(+m[2])), v = a.reduce((x, y) => x + y, 0);
      tot += neg ? -v : v; parti.push((neg ? '−' : '') + '[' + a.join('+') + ']');
    } else if (/^\d+$/.test(b)) { tot += neg ? -b : +b; parti.push((neg ? '−' : '+') + b); }
  }
  return { tot, testo: parti.join(' ').replace(/^\+/, '') };
}
function d20(bonus) {
  const a = d(20), b = d(20), m = MODE;
  const v = m === 'v' ? Math.max(a, b) : m === 's' ? Math.min(a, b) : a;
  const dadi = m === 'n' ? `[${a}]` : `[${a}, ${b}] ${m === 'v' ? 'vantaggio' : 'svantaggio'}`;
  return { tot: v + bonus, nat: v, testo: `${dadi} ${sgn(bonus)}` };
}
function mostra(k, html) { GROLL[k] = html; const e = $('gr-' + k); if (e) e.innerHTML = html; }
const esito = (t, r, nat) => `<b class="pgtot ${nat === 20 ? 'crit' : nat === 1 ? 'fum' : ''}">${r}</b> <span>${esc(t)}</span>${nat === 20 ? ' <em>Critico!</em>' : nat === 1 ? ' <em>Fallimento</em>' : ''}`;
function tiro20(k, bonus, nome) { const x = d20(bonus); mostra(k, `${esc(nome)}: ${esito(x.testo, x.tot, x.nat)}`); logTiro(nome, x.tot); }
function tiroDadi(k, expr, nome) { const x = tira(expr); mostra(k, `${esc(nome)}: ${esito(x.testo, x.tot)}`); logTiro(nome, x.tot); }
function logTiro(n, v) { try { LOG.unshift({ t: n + ': ' + v }); LOG.length = Math.min(LOG.length, 20); } catch (e) {} }
function modoD(m) { MODE = m; r(); }

function pfMod(segno) {
  const p = curPg(), e = $('pfq'), v = Math.max(0, Math.floor(+(e && e.value) || 0));
  if (!p || !v) { if (e) e.focus(); return; }
  const st = p.stato, x = p.x;
  if (segno < 0) {
    let resto = v;
    if (x.th > 0) { const t = Math.min(x.th, resto); x.th -= t; resto -= t; }
    const prima = st.pf; st.pf = Math.max(0, st.pf - resto);
    GMSG = `Subiti ${v} danni.` + (st.conc ? ` Concentrazione su ${st.conc}: TS COS CD ${Math.max(10, Math.floor(v / 2))}.` : '') + (st.pf === 0 && prima > 0 ? ' Sei a 0 PF: tiri contro morte.' : '');
  } else {
    if (st.pf === 0) { x.ok = 0; x.ko = 0; }
    st.pf = Math.min(+p.hp || 0, st.pf + v); GMSG = `Curati ${v} PF.`;
  }
  save(); r();
}
function pfTemp(v) { const p = curPg(); p.x.th = Math.max(0, Math.floor(+v || 0)); save(); r(); }
function condT(k) { const p = curPg(), c = p.stato.cond, i = c.indexOf(k); if (i < 0) c.push(k); else c.splice(i, 1); save(); r(); }
function concFine() { const p = curPg(); GMSG = `Concentrazione su ${p.stato.conc} terminata.`; p.stato.conc = ''; save(); r(); }
function morte(k, i) { const p = curPg(); p.x[k] = p.x[k] > i ? i : i + 1; save(); r(); }
function tiroMorte() {
  const p = curPg(), n = d(20), x = p.x;
  if (n === 20) { p.stato.pf = 1; x.ok = 0; x.ko = 0; GMSG = 'Tiro contro morte: 20 naturale! Torni a 1 PF.'; }
  else if (n === 1) { x.ko = Math.min(3, x.ko + 2); GMSG = 'Tiro contro morte: 1 naturale, due fallimenti.'; }
  else if (n >= 10) { x.ok = Math.min(3, x.ok + 1); GMSG = `Tiro contro morte: ${n}, successo.`; }
  else { x.ko = Math.min(3, x.ko + 1); GMSG = `Tiro contro morte: ${n}, fallimento.`; }
  if (x.ok >= 3 && p.stato.pf === 0) GMSG += ' Tre successi: sei stabile.';
  if (x.ko >= 3) GMSG += ' Tre fallimenti: il personaggio muore.';
  save(); r();
}
function lancia(sid) {
  const p = curPg(), s = sps(p).find(z => z.id === sid); if (!s) return;
  if (s.l > 0) {
    let l = s.l - 1; while (l < 9 && (p.sl[l] || 0) - (p.su[l] || 0) <= 0) l++;
    if (l >= 9) { GMSG = `Nessuno slot libero di livello ${s.l} o superiore per ${s.n}.`; r(); return; }
    p.su[l] = (p.su[l] || 0) + 1;
    GMSG = `Lanciato ${s.n} con uno slot di livello ${l + 1}.`;
  } else GMSG = `Lanciato ${s.n} (trucchetto).`;
  if (s.k) { if (p.stato.conc && p.stato.conc !== s.n) GMSG += ` Finisce la concentrazione su ${p.stato.conc}.`; p.stato.conc = s.n; }
  save(); r();
}
function riposo(lungo) {
  const p = curPg(); fixPg(p); const x = p.x;
  if (lungo) {
    p.stato.pf = +p.hp || 0; x.th = 0; x.ok = 0; x.ko = 0; p.stato.conc = '';
    x.hdu = Math.max(0, x.hdu - Math.max(1, Math.floor((+p.lv || 1) / 2)));
    p.su = p.su.map(() => 0); p.rs.forEach(z => z.u = 0);
    GMSG = 'Riposo lungo: PF, slot incantesimo e risorse ripristinati, recuperata metà dei dadi vita.';
  } else {
    p.rs.forEach(z => { if (z.r === 's') z.u = 0; }); if (p.wl) p.su = p.su.map(() => 0);
    GMSG = 'Riposo breve: risorse a riposo breve ripristinate' + (p.wl ? ' (slot del warlock inclusi)' : '') + '. Tira i dadi vita qui sotto per curarti.';
  }
  save(); r();
}
function dadoVita() {
  const p = curPg(), x = p.x;
  if (x.hdu >= (+p.lv || 1)) { GMSG = 'Hai già usato tutti i dadi vita.'; r(); return; }
  const E = eqc(p), m = Math.floor(((+E.st.COS || 10) - 10) / 2), f = +String(x.hd || 'd8').slice(1), v = Math.max(1, d(f) + m);
  x.hdu++; p.stato.pf = Math.min(+p.hp || 0, p.stato.pf + v);
  GMSG = `Dado vita ${x.hd} ${sgn(m)}: curati ${v} PF.`; save(); r();
}
function abTiri(a) {
  const t = a.x || '', hit = t.match(/([+-−]\s?\d+)\s*(?:per colpire|al tiro per colpire|a colpire)/i), dmg = t.match(/\b\d*d\d+(?:\s*[+-]\s*\d+)?/i), b = [];
  if (hit) b.push(`<button onclick="tiro20('a${a.id}',${parseInt(hit[1].replace(/\s/g, '').replace('−', '-'), 10)},'${esc(a.n).replace(/'/g, '')} colpire')">Colpire ${esc(hit[1].replace(/\s/g, ''))}</button>`);
  if (dmg) b.push(`<button onclick="tiroDadi('a${a.id}','${dmg[0].replace(/\s/g, '')}','${esc(a.n).replace(/'/g, '')}')">${esc(dmg[0].replace(/\s/g, ''))}</button>`);
  return b.join('');
}
function vGioco() {
  const p = curPg();
  if (!p) return `<h2>Gioco</h2>${nessunPg()}`;
  const st = p.stato, x = p.x, E = eqc(p), pb = pbOf(p), M = k => Math.floor(((+E.st[k] || 10) - 10) / 2);
  const hp = +p.hp || 1, perc = Math.max(0, Math.min(100, st.pf / hp * 100));
  const fascia = st.pf === 0 ? 'ko' : perc <= 25 ? 'grave' : perc <= 50 ? 'ferito' : '';
  const ck = (k, n) => Array.from({ length: 3 }, (_, i) => `<button class="pip ${x[k] > i ? '' : 'off'} ${k}" onclick="morte('${k}',${i})" aria-label="${n} ${i + 1}"></button>`).join('');
  const conds = CONDS.concat(['Afferrato', 'Trattenuto', 'Incapacitato', 'Assordato', 'Esaurimento', 'Privo di sensi']).filter((k, i, a) => a.indexOf(k) === i && k !== 'Concentrato');
  const attivi = st.cond.map(k => `<div class="sub"><b>${esc(k)}</b> ${esc(CONDFX[k] || '')}</div>`).join('');
  const spl = sps(p).filter(s => s.n).slice().sort((a, b) => a.l - b.l);
  const tipi = TIPI.map(t => { const L = p.ab.filter(a => a.t === t && (a.n || a.x)); return L.length ? `<h3 class="mh">${t}</h3>${L.map(a => `<div class="abl"><div class="row"><b style="flex:1;min-width:0">${esc(a.n)}</b>${abTiri(a)}</div>${a.x ? `<div class="sub">${esc(a.x)}</div>` : ''}<div class="sub" id="gr-a${a.id}">${GROLL['a' + a.id] || ''}</div></div>`).join('')}` : ''; }).join('');
  return `<div class="bar2"><h2 style="margin:0;margin-right:auto">${esc(p.n)}</h2><button onclick="scaffale()">Personaggi</button></div>
  ${GMSG ? `<div class="dmsg i">${esc(GMSG)}</div>` : ''}
  <article class="card pc pgpf ${fascia}">
    <div class="pfrow"><div class="pfbig"><small>Punti ferita</small><b>${st.pf}</b><span>/ ${hp}${x.th ? ` <i>+${x.th} temp.</i>` : ''}</span></div>
    <div class="pfstat"><span>CA <b>${E.hasAc ? E.ac : p.ac}</b></span><span>Velocità <b>${p.sp} m</b></span><span>Perc. passiva <b>${p.pp}</b></span></div></div>
    <div class="pfbar"><i style="width:${perc}%"></i></div>
    <div class="row pfmod"><button class="dmg" onclick="pfMod(-1)">− Danno</button><input id="pfq" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="Quantità di PF"><button class="pri" onclick="pfMod(1)">+ Cura</button></div>
    <div class="row pfmod2"><label>PF temporanei<input type="number" min="0" value="${x.th || 0}" onchange="pfTemp(this.value)"></label><label class="chk"><input type="checkbox" ${x.insp ? 'checked' : ''} onchange="px('${p.id}','insp',this.checked?1:0)">Ispirazione</label></div>
    ${st.pf === 0 ? `<div class="pfmorte"><div class="pr"><span>Successi</span>${ck('ok', 'Successo')}</div><div class="pr"><span>Fallimenti</span>${ck('ko', 'Fallimento')}</div><button class="pri" onclick="tiroMorte()">Tiro contro morte</button></div>` : ''}
  </article>
  <article class="card"><div class="row"><b style="flex:1">Tiri</b>${[['n', 'Normale'], ['v', 'Vantaggio'], ['s', 'Svantaggio']].map(([k, l]) => `<button class="chip ${MODE === k ? 'on' : ''}" onclick="modoD('${k}')">${l}</button>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button onclick="tiro20('ini',${+p.ib || 0},'Iniziativa')">Iniziativa ${sgn(+p.ib || 0)}</button></div>
    <div class="sub" style="margin-top:6px">Tiri salvezza</div><div class="pgts">${AB.map(k => { const b = M(k) + (x.sv[k] ? pb : 0) + E.svb; return `<button onclick="tiro20('ini',${b},'TS ${k}')">${k} <b>${sgn(b)}</b></button>`; }).join('')}</div>
    <div class="sub" id="gr-ini">${GROLL.ini || ''}</div>
    <details><summary>Prove di abilità</summary><div class="pgts">${SK.map(([n, k]) => { const b = M(k) + (x.sk[n] || 0) * pb + E.skb; return `<button onclick="tiro20('ini',${b},'${n}')">${n} <b>${sgn(b)}</b></button>`; }).join('')}</div></details>
  </article>
  <article class="card"><b>Condizioni</b>${st.conc ? `<div class="dmsg r">Concentrazione: ${esc(st.conc)} <button onclick="concFine()">Termina</button></div>` : ''}
    <div class="conds">${conds.map(k => `<button class="chip ${st.cond.includes(k) ? 'on' : ''}" onclick="condT('${k}')">${esc(k)}</button>`).join('')}</div>${attivi}</article>
  ${E.atk.length ? `<h2>Attacchi</h2>${eqAtk(p)}` : ''}
  ${pips({ pid: p.id }) ? `<h2>Slot e risorse</h2><article class="card">${pips({ pid: p.id })}</article>` : ''}
  ${spl.length ? `<h2>Incantesimi</h2><div id="cd-${p.id}">${cdl(p)}</div>${spl.map(s => `<div class="abl"><div class="row"><b style="flex:1;min-width:0">${esc(s.n)}</b><small class="sub">${s.l ? s.l + '° liv.' : 'Trucchetto'}${s.k ? ' ◎' : ''}</small>${s.dm && /\d*d\d+/.test(s.dm) ? `<button onclick="tiroDadi('s${s.id}','${(s.dm.match(/\d*d\d+(?:\s*[+-]\s*\d+)?/) || [''])[0].replace(/\s/g, '')}','${esc(s.n).replace(/'/g, '')}')">${esc((s.dm.match(/\d*d\d+(?:\s*[+-]\s*\d+)?/) || [''])[0])}</button>` : ''}<button class="pri" onclick="lancia('${s.id}')">Lancia</button></div>${s.a || s.r ? `<div class="sub">${esc([s.a, s.r, s.du].filter(Boolean).join(' · '))}</div>` : ''}<div class="sub" id="gr-s${s.id}">${GROLL['s' + s.id] || ''}</div></div>`).join('')}` : ''}
  ${tipi ? `<h2>Abilità e azioni</h2>${tipi}` : ''}
  <h2>Riposo</h2><div class="row"><button onclick="riposo(0)">Riposo breve</button><button onclick="riposo(1)">Riposo lungo</button><button onclick="dadoVita()">Dado vita (${Math.max(0, (+p.lv || 1) - x.hdu)} rimasti)</button></div>`;
}

/* File: un personaggio, oppure tutto l'archivio */
function scaricaFile(nome, testo) {
  if (IN_APP) { const dove = window.PergamenaAndroid.salva(nome, testo); dmsgSet(dove ? 'Salvato in ' + dove : 'Salvataggio non riuscito.', dove ? 'i' : 'v'); return; }
  const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  dmsgSet('Esportato: ' + nome);
}
const nomeFile = s => String(s || 'personaggio').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'personaggio';
function esportaPg(id) {
  const p = P_(id); if (!p) return;
  if (!$('dmsg')) openDlg('Esporta personaggio', `<p>Il file contiene tutta la scheda di <b>${esc(p.n)}</b>. Puoi aprirlo con la Pergamena su un altro telefono o darlo al master per il Grimorio.</p><div id="dmsg"></div><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>`);
  scaricaFile(nomeFile(p.n) + '.json', JSON.stringify(Object.assign({ formato: 'personaggio', versione: 1, aggiornato: new Date().toISOString() }, p), null, 1));
}
function exportData() {
  const g = new Date(), q = n => String(n).padStart(2, '0');
  scaricaFile(`pergamena-backup-${g.getFullYear()}-${q(g.getMonth() + 1)}-${q(g.getDate())}.json`, JSON.stringify(S));
}
function openSettings() {
  const inst = !appInstallata() && !IN_APP;
  openDlg('Impostazioni', `<div class="sub">Versione v${esc(APP_VERSION)} · grafica e regole del Grimorio v${esc(GRIMORIO_VERSIONE)}</div>
  <h3 class="dh">Personaggi</h3><p class="sub">Importa la scheda di un personaggio, o tutti i personaggi da un backup del Grimorio o della Pergamena.</p>
  <div class="row"><button onclick="incolla()">Incolla</button><button onclick="$('impf').click()">Importa da file</button>${S.cur ? '<button onclick="esportaPg(S.cur)">Esporta il personaggio</button>' : ''}</div>
  <h3 class="dh">Dati</h3><p class="sub">Salva una copia di personaggi e appunti in un file.</p>
  <div class="row"><button onclick="exportData()">Esporta tutto</button></div>
  <input id="impf" type="file" accept=".json,application/json" hidden onchange="importData(this)">
  <div id="dmsg"></div>
  ${inst ? `<h3 class="dh">App</h3><div class="row"><button id="instb" onclick="doInstall()">Installa app</button></div><div id="insth"></div>` : ''}
  <div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>`);
}
function importData(inp) {
  const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
  const fr = new FileReader();
  fr.onerror = () => dmsgSet('Non riesco a leggere il file.', 'v');
  fr.onload = () => {
    let o; try { o = JSON.parse(fr.result); } catch (e) { dmsgSet('Il file non è un JSON valido.', 'v'); return; }
    proponiImport(o, '«' + f.name + '»');
  };
  fr.readAsText(f);
}
// Accetta una scheda della Pergamena, una voce di S.pcs o un backup intero del Grimorio.
function personaggiDa(o) {
  let L = [];
  if (o && o.formato === 'personaggio') L = [o];
  else if (o && Array.isArray(o.pcs)) L = o.pcs;
  else if (o && o.st && o.n) L = [o];
  return L.filter(p => p && typeof p === 'object' && p.n && p.st);
}
function proponiImport(o, origine) {
  const L = personaggiDa(o);
  if (!L.length) { if ($('dmsg')) dmsgSet('Qui non ci sono personaggi: serve una scheda della Pergamena o un backup del Grimorio.', 'v'); else openDlg('Nessun personaggio', '<p>Quello che hai aperto non contiene una scheda.</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>'); return; }
  PENDING = L;
  const c = p => S.pcs.some(x => x.id === p.id);
  openDlg(L.length > 1 ? 'Importare i personaggi?' : 'Importare il personaggio?', `<p>Da ${esc(origine)}:</p><div class="pglist">${L.map((p, i) => `<label class="chk"><input type="checkbox" checked data-i="${i}">${esc(p.n)} <small class="sub">${esc(p.cl || '')} lv ${+p.lv || 1}${c(p) ? ' · aggiorna quella che hai' : ''}</small></label>`).join('')}</div>
  ${L.some(c) ? '<p class="sub">Se un personaggio c’è già sul telefono, la sua scheda viene sostituita da questa.</p>' : ''}
  <div class="row"><button class="pri" onclick="confirmImport()">Importa</button><button onclick="PENDING=null;closeDlg()">Annulla</button></div>`);
}
function confirmImport() {
  if (!Array.isArray(PENDING)) return;
  const sel = [...document.querySelectorAll('#dlg input[data-i]')].filter(c => c.checked).map(c => PENDING[+c.dataset.i]);
  let ult = null;
  sel.forEach(src => {
    const p = JSON.parse(JSON.stringify(src)); delete p.formato; delete p.versione; delete p.aggiornato; delete p.demo;
    if (!p.id) p.id = uid();
    const i = S.pcs.findIndex(x => x.id === p.id);
    if (i >= 0) S.pcs[i] = p; else S.pcs.push(p);
    fixPg(p); ult = p.id;
  });
  PENDING = null;
  if (ult) S.cur = ult;
  save(); closeDlg(); r();
}

/* Invio senza file: la scheda viaggia dentro un link (#pg1=…), compressa.
   Il link si manda con WhatsApp, Telegram, Quick Share, email… e chi lo apre importa la scheda.
   - link alla Pergamena: per un altro telefono o un compagno;
   - link al Grimorio: per il master (il Grimorio deve saperlo leggere, vedi strumenti/per-il-grimorio.js). */
const PAGINA_GRIMORIO = 'https://palomitaghghgh.github.io/Grimorio-del-master/';
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deb64u = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function comprimi(testo) {
  const flusso = new Blob([testo]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64u(new Uint8Array(await new Response(flusso).arrayBuffer()));
}
async function decomprimi(codice) {
  const flusso = new Blob([deb64u(codice)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(flusso).text();
}
async function codicePg(p) {
  const c = JSON.parse(JSON.stringify(p)); delete c.demo;
  return comprimi(JSON.stringify(Object.assign({ formato: 'personaggio', versione: 1, aggiornato: new Date().toISOString() }, c)));
}
// Trova una scheda in un testo qualsiasi: link con #pg1=, codice nudo, oppure JSON.
async function leggiTesto(t) {
  t = String(t || '').trim();
  const m = t.match(/pg1[=/]([A-Za-z0-9_-]{20,})/) || (/^[A-Za-z0-9_-]{40,}$/.test(t) ? [0, t] : null);
  if (m) return JSON.parse(await decomprimi(m[1]));
  const j = t.indexOf('{'); if (j >= 0) return JSON.parse(t.slice(j));
  throw new Error('vuoto');
}
async function riceviTesto(t, origine) {
  try { proponiImport(await leggiTesto(t), origine); }
  catch (e) { openDlg('Scheda non riconosciuta', '<p>Il testo non contiene una scheda della Pergamena o del Grimorio. Controlla di aver copiato tutto il link.</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>'); }
}
window.riceviDaAndroid = t => riceviTesto(t, 'un messaggio condiviso');

function invia(id) {
  const p = P_(id); if (!p) return;
  openDlg('Invia ' + p.n, `<p>La scheda parte dentro un link: mandalo con WhatsApp, Telegram, Quick Share o email. Chi lo tocca la importa, senza file.</p>
  <div class="pglist"><button class="pgrow" onclick="inviaA('${id}','g')"><b>Al master</b><small>Si apre nel Grimorio del Master</small></button>
  <button class="pgrow" onclick="inviaA('${id}','p')"><b>A un altro telefono</b><small>Si apre nella Pergamena: un compagno, o il tuo nuovo telefono</small></button></div>
  <div id="dmsg"></div><div class="row"><button onclick="closeDlg()">Chiudi</button></div>`);
}
async function inviaA(id, dove) {
  const p = P_(id), link = (dove === 'g' ? PAGINA_GRIMORIO : PAGINA_WEB) + '#pg1=' + await codicePg(p);
  const testo = `${p.n}${p.cl ? ', ' + p.cl : ''} livello ${p.lv}: ${dove === 'g' ? 'la scheda per il Grimorio' : 'la scheda per la Pergamena'}. Tocca il link per importarla.\n${link}`;
  if (IN_APP && window.PergamenaAndroid.condividi) { window.PergamenaAndroid.condividi('Scheda di ' + p.n, testo); return; }
  if (navigator.share) { try { await navigator.share({ title: 'Scheda di ' + p.n, text: testo }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copia(link, 'Link copiato: incollalo in un messaggio.');
}
async function copia(t, msg) {
  try { await navigator.clipboard.writeText(t); dmsgSet(msg); }
  catch (e) { dmsgSet('Non riesco a copiare da qui: tieni premuto il testo qui sotto e copialo.', 'v'); const d = $('dmsg'); if (d) d.insertAdjacentHTML('beforeend', `<textarea readonly style="width:100%;min-height:90px">${esc(t)}</textarea>`); }
}
function incolla() {
  openDlg('Incolla una scheda', `<p>Hai ricevuto il link di una scheda? Copialo e incollalo qui.</p>
  <textarea id="pasta" placeholder="Incolla qui il link o il codice" style="width:100%;min-height:110px"></textarea>
  <div class="row"><button class="pri" onclick="riceviTesto($('pasta').value,'il testo incollato')">Importa</button><button onclick="closeDlg()">Annulla</button></div>`);
  const a = IN_APP && window.PergamenaAndroid.appunti ? window.PergamenaAndroid.appunti() : '';
  if (a && /pg1[=/]|"formato"/.test(a)) $('pasta').value = a;
}
// Aperta da un link con la scheda: la importa (nell'APK il link arriva da riceviDaAndroid).
async function daIndirizzo() {
  const h = location.hash; if (!/pg1=/.test(h)) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const o = await leggiTesto(h);
    proponiImport(o, 'un link condiviso');
    // Sul telefono Android con l'app installata: si può aprire direttamente nell'app.
    if (/Android/i.test(navigator.userAgent) && !IN_APP) {
      const b = $('dlg') && $('dlg').querySelector('.row');
      if (b) b.insertAdjacentHTML('afterend', `<p class="sub" style="margin-top:10px">Usi l’app Pergamena? <a href="intent://importa/${h.match(/pg1=([A-Za-z0-9_-]+)/)[1]}#Intent;scheme=pergamena;package=it.wolve666.pergamena;end" style="color:var(--gold)">Importala nell’app</a></p>`);
    }
  } catch (e) { riceviTesto('', 'un link'); }
}

/* Aggiornamenti dell'APK: confronta con la versione pubblicata su GitHub Pages */
const PAGINA_WEB = 'https://wolve666.github.io/Pergamena-del-giocatore/';
const PAGINA_APK = 'https://github.com/wolve666/Pergamena-del-giocatore/releases/latest';
// link diretto al file APK della versione nuova (non la pagina delle release): un tocco e parte il download
const apkDi = v => /^\d+\.\d+\.\d+$/.test(v) ? `https://github.com/wolve666/Pergamena-del-giocatore/releases/download/v${v}/Pergamena-${v}.apk` : PAGINA_APK;
if (IN_APP) checkVersion = async function () {
  let nv = '';
  try { const res = await fetch(PAGINA_WEB + 'version.json', { cache: 'no-store' }); nv = String(((await res.json()) || {}).version || ''); } catch (e) {}
  // riserva: l'ultima release su GitHub (se la pagina web non risponde)
  if (!/^\d+\.\d+\.\d+$/.test(nv)) try { const res = await fetch('https://api.github.com/repos/wolve666/Pergamena-del-giocatore/releases/latest', { cache: 'no-store' }); nv = String(((await res.json()) || {}).tag_name || '').replace(/^v/, ''); } catch (e) {}
  if (!/^\d+\.\d+\.\d+$/.test(nv)) { openDlg('Controllo non riuscito', '<p>Non riesco a sapere se c’è una versione nuova. Controlla la connessione e riprova.</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>'); return; }
  if (vNewer(APP_VERSION, nv)) openDlg('Nuova versione disponibile', `<p>È disponibile la versione <b>v${esc(nv)}</b> (tu hai la v${esc(APP_VERSION)}). Scarica il nuovo APK e installalo sopra questo: le schede restano.</p><div class="row"><button class="pri" onclick="PergamenaAndroid.apri(apkDi('${esc(nv)}'))">Scarica</button><button onclick="closeDlg()">Più tardi</button></div>`);
  else openDlg('App aggiornata', `<p>Hai già l’ultima versione (v${esc(APP_VERSION)}).</p><div class="row"><button class="pri" onclick="closeDlg()">Chiudi</button></div>`);
};

/* Installazione come app web (PWA); nell'APK non serve */
let installPrompt = null;
addEventListener('resize', () => { if (tab === 'tavolo') disegnaTav(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
function installaApp() { if (installPrompt) { installPrompt.prompt(); installPrompt = null; return true; } return false; }
function appInstallata() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
if ('serviceWorker' in navigator && location.protocol === 'https:' && !IN_APP) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

setVerLabels();
applyTheme(); r(); daIndirizzo();

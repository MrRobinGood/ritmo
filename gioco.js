{
const $ = id => document.getElementById(id);
const TOLLERANZA = { perfetto: .100, buono: .200 }; // livelli 1-3
const PUNTI = { perfetto: 3, buono: 2 }, VALORE = { 70: 1, 80: 1.5, 90: 2, 100: 2.5, 110: 3, 120: 3.5 };
const NOMI = { 70: 'Piano', 80: 'Medio', 90: 'Andante', 100: 'Veloce', 110: 'Rapido', 120: 'Turbo' };
const TASTIERA = { f: [0, 0], j: [1, 0], v: [0, 1], n: [1, 1] };

// ---------- dati salvati sul telefono ----------
// Livello 1: si dicono le sillabe (VOCE). Livello 2: si suonano (DITA). Livello 3: le due cose insieme.
let LIVELLO = 2, VOCE = false, DITA = true, INSIEME = false, CHIAVE = '', dati = {};
function carica() {
  CHIAVE = 'ritmo-nel-corpo-l' + LIVELLO;
  dati = { regole: 2, risultati: {}, mancino: false, tutto: false, prove: false, base: 'musica', ritardo: 0, volumeVoce: 1, giro: null };
  try { dati = { ...dati, ...JSON.parse(localStorage.getItem(CHIAVE) || '{}') }; } catch (e) {}
}
const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch (e) {} };
const ris = (i, v) => dati.risultati[SEQUENZE[i].id + '-' + v];
const aperta = i => dati.tutto || i === 0 || VELOCITA.some(v => ris(i - 1, v)?.stelle >= 1);
const apertaV = (i, v) => aperta(i) && (dati.tutto || v === 70 || !!ris(i, v - 10)?.pulita);
// Nome e punti del bambino. Per ora restano sul telefono: qui si aggancera' il profilo personale.
const letto = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
const risultatiDi = n => (n === LIVELLO ? dati : letto('ritmo-nel-corpo-l' + n)).risultati || {};
const totale = () => [1, 2, 3].reduce((a, n) => a + Object.values(risultatiDi(n)).reduce((b, r) => b + r.punti, 0), 0);
// Il livello piu' alto in cui ha gia' conquistato almeno una stella.
const livelloMio = () => [3, 2, 1].find(n => Object.values(risultatiDi(n)).some(r => r.stelle)) || 1;
// Fino alla 0.07 le stelle avevano altre regole: si ricalcolano una volta dai risultati salvati.
for (const n of [1, 2, 3]) {
  const k = 'ritmo-nel-corpo-l' + n, d = letto(k); if (!d.risultati || d.regole === 2) continue;
  for (const [id, r] of Object.entries(d.risultati)) {
    const [seq, v] = id.split('-'), tutti = 3 * RIPETIZIONI * SEQUENZE.find(q => q.id === seq).sillabe.length * VALORE[v];
    r.stelle = r.punti >= tutti ? 3 : r.pulita ? 2 : r.stelle >= 2 ? 1 : 0;
  }
  d.regole = 2; try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {}
}
let nome = letto('ritmo-nel-corpo-io').nome || '';
function chiSono() {
  for (const e of document.querySelectorAll('.mioNome')) e.textContent = nome || (e.dataset.vuoto ?? '');
  for (const e of document.querySelectorAll('.mieiPunti')) e.textContent = totale();
  $('mioLivello').textContent = 'Livello ' + livelloMio(); $('livelloScelta').textContent = 'Livello ' + LIVELLO;
}

// ---------- disegni ----------
const MANO = '<path d="M30 92V60L14 46q-7-8 0-13 6-4 13 3l9 9V17q0-7 6-7t6 7v20h3V10q0-7 6.500-7T64 10v27h3V15q0-7 6-7t6 7v25h3V25q0-6 5.500-6T93 25v40q0 16-11 27z"/>';
const SCARPA = '<path d="M14 22q14 8 28 0l10 20q12 10 32 12 11 2 11 15v7H8V44q8-8 6-22z"/><path class="suola" d="M5 74h92v5q0 7-7 7H12q-7 0-7-7z"/><path class="lacci" d="M45 34l-11 6M50 43l-11 7M59 50l-9 8"/>';
const disegno = (s, col) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g${col === 0 ? ' transform="matrix(-1 0 0 1 100 0)"' : ''}>${SILLABE[s].riga ? SCARPA : MANO}</g></svg>`;
const stella = piena => `<svg viewBox="0 0 24 24" class="${piena ? 'piena' : ''}" aria-hidden="true"><path d="M12 1.800l3.100 6.700 7.300.8-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.8z"/></svg>`;
const stelle = n => [0, 1, 2].map(i => stella(i < n)).join('');

// ---------- schermate ----------
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
let schermo = 'inizio', scelta = 0, bpm = 70, gara = null, raf = 0;
function mostra(nome) {
  schermo = nome; if (nome === 'home') chiSono();
  for (const s of document.querySelectorAll('main')) s.hidden = s.id !== nome;
  document.body.dataset.schermo = nome;
}
function disponi() {
  // Mani in alto, piedi in basso. Per i mancini le due colonne si scambiano.
  const html = ['TA', 'CI', 'ZA', 'PUM'].map(s => {
    const col = dati.mancino ? 1 - SILLABE[s].lato : SILLABE[s].lato;
    return `<button class="tasto ${s}" data-s="${s}" style="grid-area:${SILLABE[s].riga + 1}/${col + 1}" aria-label="${s}"><i class="cerchio"></i>${disegno(s, col)}<b>${s}</b></button>`;
  }).join('');
  $('tasti').innerHTML = html;
  $('poster').innerHTML = html;
}
// ---------- la galassia ----------
// I ritmi sono pianeti, dal basso verso l'alto. Misure su una mappa larga 390: si allarga con lo schermo.
const LARGA = 390, RAGGIO = 58, PASSO = 94, GRUPPI = [2, 3, 4];
const ALTA = 150 + PASSO * SEQUENZE.length + 74 * 2 + 120;
const POSTI = SEQUENZE.map((q, i) => ({ x: (i % 2 ? 282 : 108) + [0, 8, -10, -6, 6, 10][i % 6], y: ALTA - 215 - i * PASSO - 74 * GRUPPI.indexOf(q.sillabe.length) }));
const CIELI = [['#3b1c52', '#1b0f33', 'var(--ta)'], ['#17356e', '#0c1536', 'var(--ci)'], ['#432a86', '#150f38', 'var(--za)']]; // ogni livello la sua galassia
const RAZZO = '<svg viewBox="-30 -46 60 104" aria-hidden="true"><path class="fuoco" d="M-13 26L0 56 13 26z" fill="#ff8a1f"/><path d="M-16 12L-28 34-14 28zM16 12l12 22-14-6z" fill="#ec3b3b"/><path d="M0-44C20-24 18 10 14 28h-28C-18 10-20-24 0-44z" fill="#fff"/><path d="M0-44C9-35 13-25 15-16h-30C-13-25-9-35 0-44z" fill="#ec3b3b"/><circle r="9" fill="#29a9ea" stroke="#1d1a26" stroke-width="3"/></svg>';
const giro = (r, g) => `${(r * Math.cos(g)).toFixed(1)} ${(r * Math.sin(g)).toFixed(1)}`;
// Uno spicchio per sillaba. Si legge da sinistra a destra, dall'alto in basso.
function pianeta(q, prese, classe = '') {
  const n = q.sillabe.length, P = Math.PI, r = RAGGIO, spicchi = { 2: [[P / 2, P * 1.5], [-P / 2, P / 2]], 3: [[P * 5 / 6, P * 1.5], [-P / 2, P / 6], [P / 6, P * 5 / 6]], 4: [[P, P * 1.5], [-P / 2, 0], [P / 2, P], [0, P / 2]] }[n];
  const lune = prese === null ? '' : `<circle class="orbita" r="${r + 9}"/>` + [0, 1, 2].map(i => { const [x, y] = giro(r + 9, P * (.68 - .18 * i)).split(' '); return `<path class="luna${i < prese ? ' presa' : ''}" transform="translate(${x} ${y}) scale(${i < prese ? 1 : .8}) translate(-12 -12)" d="M12 1.800l3.100 6.700 7.300.8-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.8z"/>`; }).join('');
  return `<svg viewBox="-80 -80 160 160" aria-hidden="true">${q.sillabe.map((s, i) => {
    const [a, b] = spicchi[i], m = (a + b) / 2, k = n === 2 ? .5 : .57;
    return `<g class="spicchio ${s} ${classe}" data-s="${s}"><path d="M0 0L${giro(r, a)}A${r} ${r} 0 0 1 ${giro(r, b)}z"/><text x="${(r * k * Math.cos(m)).toFixed(1)}" y="${(r * k * Math.sin(m) + 7).toFixed(1)}" font-size="${n === 2 ? 23 : 19}">${s}</text></g>`;
  }).join('')}<path class="ombra" d="M${giro(r, -1.35)}A${r} ${r} 0 0 1 ${giro(r, 1.35)}A${r * 1.35} ${r * 1.35} 0 0 0 ${giro(r, -1.35)}z"/>${lune}</svg>`;
}
const cielo = (() => { // stelle sempre uguali, sparse senza un disegno
  let k = 7; const c = () => (k = k * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => `<circle cx="${(c() * LARGA).toFixed()}" cy="${(c() * ALTA).toFixed()}" r="${(.7 + c() * 1.4).toFixed(1)}" opacity="${(.3 + c() * .6).toFixed(1)}"/>`).join('');
})();
const migliore = i => Math.max(0, ...VELOCITA.map(v => ris(i, v)?.stelle || 0));
// verso: il pianeta dove va il razzo. apri: all'arrivo si entra nel ritmo.
let volo = 0;
function elenco(verso, apri) {
  const mio = ++volo;
  // Il prossimo ritmo da conquistare: il primo aperto senza stelle, poi il primo a cui ne manca una.
  const cerca = x => SEQUENZE.findIndex((q, i) => aperta(i) && migliore(i) < x), prossimo = cerca(1) >= 0 ? cerca(1) : cerca(3), presi = SEQUENZE.filter((q, i) => migliore(i)).length;
  const meta = verso ?? (prossimo >= 0 ? prossimo : SEQUENZE.length - 1), da = Math.min(dati.razzo ?? (presi ? meta : -1), SEQUENZE.length - 1); // -1: la partenza dalla Terra
  chiSono(); 
  const [alto, basso, terra] = CIELI[LIVELLO - 1], st = document.documentElement.style; st.setProperty('--alto', alto); st.setProperty('--basso', basso); st.setProperty('--terra', terra);
  const via = lista => lista.map(p => `L${p.x} ${p.y}`).join(''), partenza = `M195 ${ALTA - 90}`, ultimo = SEQUENZE.reduce((a, q, i) => aperta(i) ? i : a, 0);
  const mancano = SEQUENZE.length - presi;
  $('lista').innerHTML = `<svg class="fondo" viewBox="0 0 ${LARGA} ${ALTA}" aria-hidden="true"><g fill="#fff">${cielo}</g><circle cx="195" cy="${ALTA + 270}" r="395" fill="var(--terra)" opacity=".22"/><circle cx="195" cy="${ALTA + 270}" r="360" fill="var(--terra)"/><path class="via" d="${partenza}${via(POSTI)}"/><path class="via fatta" d="${partenza}${via(POSTI.slice(0, ultimo + 1))}"/></svg>`
    + SEQUENZE.map((q, i) => `<button class="seq${i === prossimo ? ' prossimo' : ''}" data-i="${i}" ${aperta(i) ? '' : 'disabled'} style="left:${POSTI[i].x / LARGA * 100}%;top:${POSTI[i].y / ALTA * 100}%" aria-label="${q.nome}${aperta(i) ? `, ${migliore(i)} stelle su 3` : ', da aprire'}">${pianeta(q, aperta(i) ? migliore(i) : null)}</button>`).join('')
    + GRUPPI.map((n, k) => { const g = SEQUENZE.map((q, i) => i).filter(i => SEQUENZE[i].sillabe.length === n), y = k ? POSTI[g[0]].y + 112 : ALTA - 62; return `<h2 style="top:${y / ALTA * 100}%"${k ? '' : ' class="base"'}>${n} sillabe<span class="stelle">${g.reduce((a, i) => a + migliore(i), 0)}/${g.length * 3}${stella(true)}</span></h2>`; }).join('')
    + `<h2 class="traguardo${mancano ? '' : ' preso'}">${mancano > 1 ? `Mancano ${mancano} pianeti` : mancano ? 'Manca 1 pianeta' : 'Galassia conquistata!'}</h2>` + `<div id="razzo">${RAZZO}</div>`;
  mostra('scelta');
  const scala = $('lista').clientWidth / LARGA, punto = i => POSTI[i] || { x: 195, y: ALTA - 60 }, sopra = i => ({ x: punto(i).x * scala, y: (punto(i).y - RAGGIO - 27) * scala });
  const guarda = (i, behavior) => scrollTo({ top: $('lista').offsetTop + punto(i).y * scala - innerHeight * .5, behavior });
  const posa = i => { const p = sopra(i); $('razzo').style.transform = `translate(${p.x}px,${p.y}px)`; };
  const arrivo = () => { if (apri && mio === volo && schermo === 'scelta') prepara(meta); };
  dati.razzo = meta; salva(); posa(meta);
  if (da === meta || calmo.matches || !$('razzo').animate) { guarda(meta, 'instant'); return arrivo(); }
  // Il volo: una curva dal vecchio pianeta al nuovo, con la punta nella direzione del viaggio.
  guarda(da, 'instant'); const A = sopra(da), B = sopra(meta), C = { x: (A.x + B.x) / 2 + (B.x > A.x ? -70 : 70) * scala, y: Math.min(A.y, B.y) - 70 * scala };
  const passi = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, u = 1 - t, dx = 2 * u * (C.x - A.x) + 2 * t * (B.x - C.x), dy = 2 * u * (C.y - A.y) + 2 * t * (B.y - C.y), g = Math.atan2(dx, -dy) * 180 / Math.PI * Math.sin(Math.PI * Math.min(1, t * 1.02));
    return { transform: `translate(${u * u * A.x + 2 * u * t * C.x + t * t * B.x}px,${u * u * A.y + 2 * u * t * C.y + t * t * B.y}px) rotate(${g}deg)` };
  });
  $('razzo').classList.add('vola'); setTimeout(() => mio === volo && schermo === 'scelta' && guarda(meta, 'smooth'), 350);
  $('razzo').animate(passi, { duration: 1300, delay: 300, fill: 'backwards', easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = () => {
    if (mio !== volo || schermo !== 'scelta') return;
    $('razzo').classList.remove('vola'); nota('campanella', .75, .6); salto($('lista').querySelector(`[data-i="${meta}"] svg`), .85); if (apri) setTimeout(arrivo, 550);
  };
}
function prepara(i) {
  if (schermo !== 'pronti') scrollTo(0, 0);
  scelta = i; if (!apertaV(i, bpm)) bpm = 70;
  const q = SEQUENZE[i];
  $('titoloSeq').innerHTML = q.sillabe.map(s => `<em class="${s}">${s}</em>`).join('');
  $('velocita').innerHTML = VELOCITA.map(v => {
    const ok = apertaV(i, v), r = ris(i, v);
    return `<button data-v="${v}" ${ok ? '' : 'disabled'} aria-pressed="${v === bpm}"><b>${v}</b><span>${NOMI[v]}</span>${ok ? `<span class="stelle">${stelle(r?.stelle || 0)}</span>` : ''}</button>`;
  }).join('');
  $('gioca').style.setProperty('--b', 60 / bpm + 's'); // l'anello pulsa alla velocita' scelta
  const prossima = VELOCITA.find(v => !apertaV(i, v));
  $('aiutoV').textContent = prossima ? `Esegui un ritmo senza errori a ${prossima - 10} bpm per accedere alle velocità più alte.` : 'Tutte le velocità sono aperte.';
  $('aiutoV').className = '';
  mostra('pronti');
}

// ---------- partita ----------
let pressioni = [];
let avvio = 0, corsa = 0; // avvio: numero della partenza in corso, 0 se nessuna. Chi esce la annulla e puo' ripartire subito.
async function gioca() {
  if (avvio) return; const io = avvio = ++corsa;
  try { await Motore.avvia(VOCE ? 'play-and-record' : 'playback'); if (VOCE && !await preparaVoce(() => avvio === io && schermo === 'silenzio')) return; if (avvio !== io) return; } catch (e) { if (e.message === 'uscita' || avvio !== io) return; prepara(scelta); if (VOCE) { $('aiutoV').textContent = erroreVoce(e); return; } $('aiutoV').textContent = 'L\'audio non parte. Tocca di nuovo Gioca.'; return; } finally { if (avvio === io) avvio = 0; }
  chiudi();
  gara = Motore.programma(SEQUENZE[scelta], bpm, VOCE ? { base: 'voce', volume: dati.volumeVoce, ascolto: 2 } : { base: dati.base, ascolto: 2, melodia: 1.6 });
  if (VOCE) { Orecchio.campioni = []; Orecchio.ascolta(sentiVoce, INSIEME ? .055 : 0); }
  for (const el of $('tasti').children) { el.classList.remove('acceso', 'attesa'); el.classList.toggle('fuori', !gara.seq.sillabe.includes(el.dataset.s)); }
  gara.extra = 0; gara.serie = 0;
  // Una battuta sola, sempre ferma: le ripetizioni la ripercorrono da capo.
  $('celle').innerHTML = Array.from({ length: gara.battuta }, (_, i) => { const s = gara.seq.sillabe[i % gara.seq.sillabe.length]; return `<em class="${s}">${s}</em>`; }).join('');
  gara.el = [...$('celle').children]; gara.centri = null;
  $('parola').textContent = ''; $('avanti').style.transform = 'scaleX(0)';
  mostra('gioco'); cancelAnimationFrame(raf); raf = requestAnimationFrame(fotogramma);
}
// ---------- livello 1: la voce ----------
async function preparaVoce(continua) {
  if (Orecchio.tara && Orecchio.tara.volume === dati.volumeVoce && Orecchio.nodo?.context === Motore.ctx && !Orecchio.chiuso() && !Orecchio.flusso.getAudioTracks()[0].muted) return true;
  mostra('silenzio'); $('silenzioTitolo').textContent = 'Microfono'; $('silenzioTesto').textContent = 'Se il telefono lo chiede, tocca Consenti.'; $('silenzioBarra').className = '';
  await Orecchio.accendi(); if (!continua()) return false;
  $('silenzioTitolo').textContent = 'Shhh!'; $('silenzioTesto').textContent = 'Resta in silenzio finché la riga si riempie. Ascolto la tua stanza.'; $('silenzioBarra').className = 'va';
  const t = await Orecchio.taratura(dati.volumeVoce, dati.giro, continua, () => {
    $('silenzioTitolo').textContent = 'Ops!'; $('silenzioTesto').textContent = 'Ho sentito una voce o un rumore. Ricomincio: silenzio per 8 secondi.'; $('silenzioBarra').className = '';
    setTimeout(() => { if (continua()) { $('silenzioTitolo').textContent = 'Shhh!'; $('silenzioBarra').className = 'va'; } }, 1600);
  });
  if (t.misurato) { dati.giro = t.misurato; salva(); }
  return true;
}
// Microfono chiuso a meta' partita: ci si ferma senza punteggio. Riaprirlo richiede un tocco.
function microfonoChiuso() {
  chiudi(); Orecchio.spegni(); Motore.daRifare = true; prepara(scelta);
  $('aiutoV').textContent = 'Il microfono si è chiuso, quindi questa partita non conta. Tocca Gioca: lo riapro e si ricomincia.'; $('aiutoV').className = 'avviso';
}
function erroreVoce(e) {
  return e.name === 'NotAllowedError' ? 'Il microfono è spento per questa pagina. Chiedi a un grande di consentirlo nelle impostazioni del browser.'
    : e.name === 'NotFoundError' ? 'Non trovo un microfono su questo dispositivo.' : 'Il microfono si era fermato. Tocca di nuovo Gioca.';
}
// Conta il tempo, non quale sillaba. Un suono fuori tempo resta in sospeso: puo' essere un rumore,
// e la sillaba giusta puo' ancora arrivare.
function sentiVoce(t) {
  if (!gara || schermo !== 'gioco' || t < gara.inizio - gara.b / 2) return;
  if (INSIEME) return parte('voce', t);
  let n = null;
  for (const x of gara.note) if (!x.esito && (!n || Math.abs(x.t - t) < Math.abs(n.t - t))) n = x;
  if (!n || Math.abs(n.t - t) > gara.b / 2) return;
  const d = t - n.t, a = Math.abs(d), el = $('tasti').querySelector('.' + n.s);
  el.classList.add('giu'); setTimeout(() => el.classList.remove('giu'), 110);
  if (a <= TOLLERANZA.perfetto) { chiudiNota(n, 'perfetto', d); di(gara.serie >= 8 ? 'Perfetto! ' + gara.serie + ' di fila' : 'Perfetto!', 'si'); }
  else if (a <= TOLLERANZA.buono) { chiudiNota(n, 'buono', d); di(d < 0 ? 'Buono, un filo prima' : 'Buono, un filo dopo', 'si'); }
  else if (n.sospeso === undefined || a < Math.abs(n.sospeso)) n.sospeso = d;
}
// ---------- livello 3: voce e dita insieme ----------
// Ogni sillaba ha due parti, ognuna misurata per conto suo. Il giudizio arriva quando ci sono tutte e due.
function parte(chi, t, s) {
  let n = null;
  for (const x of gara.note) if (!x.esito && !x[chi] && (!n || Math.abs(x.t - t) < Math.abs(n.t - t))) n = x;
  if (!n || Math.abs(n.t - t) > gara.b / 2) { if (chi === 'dita' && t > gara.inizio) { gara.extra++; gara.serie = 0; } return null; }
  const d = t - n.t, a = Math.abs(d), sospesa = chi + 'Sospesa';
  if (s && s !== n.s) n[chi] = { esito: 'sbagliato', d };
  else if (a <= TOLLERANZA.buono) n[chi] = { esito: a <= TOLLERANZA.perfetto ? 'perfetto' : 'buono', d };
  else if (s) n[chi] = { esito: d < 0 ? 'presto' : 'tardi', d };
  else if (n[sospesa] === undefined || a < Math.abs(n[sospesa])) n[sospesa] = d;
  if (n.voce && n.dita) unisci(n);
  return n;
}
const buona = p => p.esito === 'perfetto' || p.esito === 'buono';
function unisci(n) {
  const v = n.voce, d = n.dita, scarto = d.d ?? v.d;
  if (buona(v) && buona(d)) {
    const tutto = v.esito === 'perfetto' && d.esito === 'perfetto';
    chiudiNota(n, tutto ? 'perfetto' : 'buono', scarto); di(tutto ? (gara.serie >= 8 ? 'Perfetto! ' + gara.serie + ' di fila' : 'Perfetto!') : 'Buono', 'si');
  } else if (buona(d)) { chiudiNota(n, 'soloDita', scarto); di(v.esito === 'saltato' ? 'Dillo anche!' : 'Voce fuori tempo', 'no'); }
  else if (buona(v)) { chiudiNota(n, 'soloVoce', scarto); di(d.esito === 'saltato' ? 'Suona anche!' : d.esito === 'sbagliato' ? 'Era ' + n.s : 'Dita fuori tempo', 'no'); }
  else { chiudiNota(n, 'saltato', scarto); di('Saltato', 'no'); }
}
function scaduta(n) {
  if (INSIEME) {
    const x = n.voceSospesa;
    n.voce ??= x === undefined ? { esito: 'saltato', d: null } : { esito: x < 0 ? 'presto' : 'tardi', d: x };
    n.dita ??= { esito: 'saltato', d: null };
    return unisci(n);
  }
  if (n.sospeso === undefined) { chiudiNota(n, 'saltato', null); di(VOCE ? 'Non ti ho sentito' : 'Saltato', 'no'); }
  else { chiudiNota(n, n.sospeso < 0 ? 'presto' : 'tardi', n.sospeso); di(n.sospeso < 0 ? 'Troppo presto' : 'Troppo tardi', 'no'); }
}

function chiudi() {
  Orecchio.suVoce = null; cancelAnimationFrame(raf);
  if (gara) { gara.canale.disconnect(); gara = null; }
}
function di(testo, tipo) {
  const p = $('parola'); p.textContent = testo; p.className = tipo;
  p.getAnimations?.().forEach(a => a.cancel());
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) p.animate?.([{ transform: 'scale(.7)' }, { transform: 'scale(1.080)' }, { transform: 'scale(1)' }], 180);
}
function chiudiNota(n, esito, scarto) {
  n.esito = esito; n.scarto = scarto; if (Math.floor(n.i / gara.battuta) === Math.floor((gara.pulita || 0) / gara.battuta)) gara.el[n.i % gara.battuta].dataset.esito = esito;
  if (PUNTI[esito]) festa(n.s, esito === 'perfetto');
  if (PUNTI[esito]) gara.serie++; else gara.serie = 0;
}
// Ritmo giusto: un anello si apre dal tasto. Se e' perfetto, partono anche le stelle.
const STELLA = '<path d="M12 1.800l3.100 6.700 7.300.8-5.400 5 1.500 7.200L12 17.900l-6.500 3.600L7 14.300l-5.400-5 7.300-.8z"/>';
function festa(s, piena) {
  const el = $('tasti').querySelector('.' + s); if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const vola = (nodo, passi, ms) => { el.append(nodo); nodo.animate(passi, { duration: ms, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => nodo.remove(); };
  const a = document.createElement('i'); a.className = 'anello';
  vola(a, [{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${piena ? 4.5 : 3})`, opacity: 0 }], piena ? 480 : 380);
  if (!piena) return;
  const R = Math.min(el.clientWidth, el.clientHeight) * .55;
  for (let i = 0; i < 8; i++) {
    const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), g = i / 8 * 2 * Math.PI + .4;
    v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('class', 'scintilla'); v.innerHTML = STELLA;
    vola(v, [{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(g) * R}px,${Math.sin(g) * R}px) scale(1) rotate(80deg)`, opacity: 1, offset: .7 }, { transform: `translate(${Math.cos(g) * R * 1.15}px,${Math.sin(g) * R * 1.15}px) scale(.2) rotate(120deg)`, opacity: 0 }], 620);
  }
}
// La pallina tocca il centro di una sillaba esattamente sul battito, poi salta alla prossima.
function pallina(g, t) {
  if (!g.centri || g.largo !== $('pista').clientWidth) {
    const p = $('pista').getBoundingClientRect(); g.largo = $('pista').clientWidth;
    g.centri = g.el.map(e => { const r = e.getBoundingClientRect(); return r.left - p.left + r.width / 2; }); g.tetto = g.el[0].getBoundingClientRect().top - p.top - 13;
  }
  const conto = t >= g.inizioConto && t < g.inizio, u = (t - (t < g.inizioConto ? g.t0 : t < g.inizio ? g.inizioConto : g.inizio)) / g.b;
  const k = Math.floor(u), f = u - k, m = g.battuta, N = g.note.length;
  if (u < 0) { $('palla').style.transform = `translate(${g.centri[0]}px,${g.tetto - 28 * Math.min(1, -u)}px)`; return; }
  // Nel conteggio rimbalza sul posto, sopra la prima sillaba.
  const da = conto ? 0 : k % m, a = conto ? 0 : t < g.inizioConto ? (u >= 2 * m - 1 ? 0 : (k + 1) % m) : k + 1 >= N ? da : (k + 1) % m;
  $('palla').style.transform = `translate(${g.centri[da] + (g.centri[a] - g.centri[da]) * f}px,${g.tetto - 28 * 4 * f * (1 - f)}px)`;
  g.el.forEach((e, i) => e.classList.toggle('ora', !conto && t < g.fine && i === da && f < .6));
  // Mezzo battito prima di arrivare, la sillaba torna pulita e pronta per il nuovo giro.
  if (t >= g.inizio - g.b / 2) { const j = Math.round(u + (conto ? -m : 0)) + (f < .5 ? 1 : 0); if (j !== g.pulita && j < N && j >= 0) { g.pulita = j; if (j % m === 0) g.el.forEach((e, i) => { const x = g.note[j + i]?.esito; if (x) e.dataset.esito = x; else delete e.dataset.esito; }); } }
}
// Il tocco si sente subito: pieno e accordato se e' perfetto, stonato in tutti gli altri casi.
// Prima che tocchi al bambino (ascolto e conteggio) non c'e' giudizio.
function rispondi(s, t) {
  let n = gara.note[0];
  for (const x of gara.note) if (Math.abs(x.t - t) < Math.abs(n.t - t)) n = x;
  const gioca = t > gara.inizio - gara.b / 2, fatta = INSIEME ? n.dita : n.esito;
  const giusto = !fatta && s === n.s && Math.abs(n.t - t) <= TOLLERANZA.perfetto;
  if (INSIEME) return Motore.suona(giusto || !gioca ? 'pienoAcuto' : 'stonatoAcuto', 0, .55, n.tono, Motore.ctx.destination);
  Motore.suona(s, 0, gioca ? .6 : 1);
  if (gioca) Motore.suona(giusto ? 'pieno' : 'stonato', 0, .9, n.tono);
}
function premi(s, perf) {
  if (!DITA || !Motore.ctx || schermo !== 'gioco' || !gara) return;
  const el = $('tasti').querySelector('.' + s);
  el.classList.add('giu'); setTimeout(() => el.classList.remove('giu'), 110);
  const t = Motore.sentito(perf) - dati.ritardo / 1000;
  rispondi(s, t);
  if (INSIEME) {
    if (parte('dita', t, s)?.dita?.esito === 'sbagliato') { el.classList.add('errore'); setTimeout(() => el.classList.remove('errore'), 260); }
    return;
  }
  // La sillaba ancora libera più vicina, entro mezzo battito.
  let n = null;
  for (const x of gara.note) if (!x.esito && (!n || Math.abs(x.t - t) < Math.abs(n.t - t))) n = x;
  if (!n || Math.abs(n.t - t) > gara.b / 2) { if (t > gara.inizio) { gara.extra++; gara.serie = 0; } return; }
  const d = t - n.t, a = Math.abs(d);
  if (s !== n.s) {
    chiudiNota(n, 'sbagliato', d); di('Era ' + n.s, 'no');
    el.classList.add('errore'); setTimeout(() => el.classList.remove('errore'), 260);
  } else if (a <= TOLLERANZA.perfetto) { chiudiNota(n, 'perfetto', d); di(gara.serie >= 8 ? 'Perfetto! ' + gara.serie + ' di fila' : 'Perfetto!', 'si'); navigator.vibrate?.(15); }
  else if (a <= TOLLERANZA.buono) { chiudiNota(n, 'buono', d); di(d < 0 ? 'Buono, un filo prima' : 'Buono, un filo dopo', 'si'); }
  else { chiudiNota(n, d < 0 ? 'presto' : 'tardi', d); di(d < 0 ? 'Troppo presto' : 'Troppo tardi', 'no'); }
}
function fotogramma() {
  if (!gara) return;
  if (VOCE && Orecchio.chiuso()) return microfonoChiuso();
  const g = gara, t = Motore.sentito();
  pallina(g, t);
  // Annuncio: ascolto, conteggio, poi gioco.
  if (t < g.inizioConto) {
    const k = Math.floor((t - g.t0) / g.b), s = k >= 0 ? g.seq.sillabe[k % g.seq.sillabe.length] : null;
    if (g.fase !== 'a' + k) { g.fase = 'a' + k; di('Ascolta', 'info'); accendi(s); }
  } else if (t < g.inizio) {
    const k = Math.floor((t - g.inizioConto) / g.b) + 1;
    if (g.fase !== 'c' + k) { g.fase = 'c' + k; di(String(k), 'info'); accendi(null); }
  }
  // Cerchio che cresce fino al battito, e tasto acceso sul battito.
  const prossima = g.note.find(n => n.t > t - .12);
  for (const el of $('tasti').children) {
    const mio = prossima && prossima.s === el.dataset.s && t > g.inizio - g.b;
    const k = mio ? Math.max(0, Math.min(1, 1 - (prossima.t - t) / g.b)) : 0;
    el.firstElementChild.style.transform = `scale(${k})`;
    if (t > g.inizio - g.b) el.classList.toggle('acceso', !!mio && t >= prossima.t);
  }
  // La voce arriva dal microfono con il ritardo del telefono: prima di chiudere una sillaba si aspetta.
  const coda = VOCE ? Orecchio.tara.giro + .1 : 0;
  for (const n of g.note) if (!n.esito && t > n.t + g.b / 2 + coda) scaduta(n);
  $('avanti').style.transform = `scaleX(${Math.max(0, Math.min(1, (t - g.inizio) / (g.fine - g.inizio)))})`;
  if (t > g.fine + .25 + coda) return fine();
  raf = requestAnimationFrame(fotogramma);
}
// Nell'ascolto resta a colori solo il tasto che suona. Nel conteggio tornano tutti quelli della sequenza.
function accendi(s) { for (const el of $('tasti').children) { el.classList.toggle('acceso', el.dataset.s === s); el.classList.toggle('attesa', s !== null && el.dataset.s !== s); } }

function valuta(g) {
  const conta = e => g.note.filter(n => n.esito === e).length, N = g.note.length;
  const grezzi = conta('perfetto') * 3 + conta('buono') * 2 + conta('soloDita') + conta('soloVoce'), perc = Math.round(100 * grezzi / (3 * N));
  // Tre conquiste diverse: andare a tempo (apre il ritmo dopo), zero errori (apre la velocita' dopo), tutti perfetti.
  const pulita = conta('perfetto') + conta('buono') === N;
  return { perc, stelle: conta('perfetto') === N ? 3 : pulita ? 2 : perc >= 65 ? 1 : 0, punti: Math.round(grezzi * VALORE[g.bpm]),
    pulita, perfetti: conta('perfetto'), buoni: conta('buono'), errori: N - conta('perfetto') - conta('buono') };
}
let ultima = null;
function fine() {
  const avevo = totale(), g = gara, r = valuta(g), k = g.seq.id + '-' + g.bpm, prima = dati.risultati[k];
  const primaAperta = scelta + 1 < SEQUENZE.length && aperta(scelta + 1), primaV = apertaV(scelta, g.bpm + 10);
  dati.risultati[k] = { stelle: Math.max(r.stelle, prima?.stelle || 0), punti: Math.max(r.punti, prima?.punti || 0), pulita: r.pulita || !!prima?.pulita };
  salva(); ultima = { g, r }; chiudi();
  $('esitoTitolo').textContent = ['Ci sei quasi!', 'Sei a tempo!', 'Senza errori!', 'Ritmo perfetto!'][r.stelle];
  const muti = g.note.filter(n => (INSIEME ? n.voce.esito : n.esito) === 'saltato').length, sordo = VOCE && muti >= g.note.length / 3;
  $('aiutoVoce').hidden = !sordo;
  if (VOCE) {
    // Quanto era forte la voce, sillaba per sillaba, rispetto alla soglia.
    const T = Orecchio.tara, mille = x => Math.round(x * 10000) / 10, forza = g.note.map(n => (Orecchio.campioni || []).reduce((a, [t, e]) => Math.abs(t - T.giro - n.t) < g.b / 2 ? Math.max(a, e) : a, 0)).sort((x, y) => x - y);
    g.ascolto = `voce ${mille(forza[forza.length >> 1])}, soglia ${mille(T.soglia)}, base ${mille(T.rientro)}, rumore ${mille(T.rumore)}, ritardo ${Math.round(T.giro * 1000)}${T.misurato ? '' : '?'}, tentativi ${T.tentativi}`;
    if (sordo) Orecchio.tara = null; // la prossima partita riascolta la stanza
  }
  Orecchio.campioni = null;
  const N = g.note.length, giuste = chi => g.note.filter(n => buona(n[chi])).length;
  $('esitoStelle').innerHTML = [['A tempo', ''], ['Senza errori', `${N - r.errori} di ${N}`], ['Tutti perfetti', `${r.perfetti} di ${N}`]].map(([t, x], i) => `<div class="${i < r.stelle ? 'presa' : ''}">${stella(i < r.stelle)}<b>${t}</b><span>${x}</span></div>`).join('');
  $('esitoPunti').textContent = r.punti + ' punti';
  $('colpi').innerHTML = g.note.map(n => `<i class="${n.esito}"></i>`).join(''); $('colpi').style.setProperty('--n', Math.min(N, 16));
  $('conti').innerHTML = [['perfetto', r.perfetti, r.perfetti === 1 ? 'Perfetto' : 'Perfetti'], ['buono', r.buoni, r.buoni === 1 ? 'Buono' : 'Buoni'], ['rifare', r.errori, 'Da rifare']].map(([c, n, t]) => `<div class="${c}"><b>${n}</b>${t}</div>`).join('');
  $('esitoConti').textContent = `${r.perfetti} perfetti, ${r.buoni} buoni, ${r.errori} da rifare`;
  $('esitoParti').hidden = !INSIEME;
  if (INSIEME) $('esitoParti').textContent = `Voce a tempo ${giuste('voce')} su ${N}, dita ${giuste('dita')} su ${N}`;
  const ora = totale(), guadagno = ora - avevo;
  $('guadagno').textContent = guadagno > 0 ? `${prima?.punti ? 'Record! ' : ''}+${guadagno}` : `Il tuo record: ${prima.punti}`; $('guadagno').className = guadagno > 0 ? 'su' : '';
  const veloce = g.bpm < VELOCITA.at(-1) && apertaV(scelta, g.bpm + 10), dopo = scelta + 1 < SEQUENZE.length && aperta(scelta + 1);
  $('novita').textContent = !veloce && g.bpm < VELOCITA.at(-1) ? `Per salire a ${g.bpm + 10} serve la stella "Senza errori".` : '';
  const tasto = (id, icona, testo) => { $(id).innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icona}</svg><span>${testo}</span>`; };
  $('piuVeloce').hidden = !veloce; tasto('piuVeloce', '<path d="M4 18a9 9 0 1 1 16 0M12 14l5-6"/>', `Sali a <b>${g.bpm + 10}</b>`);
  $('successiva').hidden = !dopo; if (dopo) tasto('successiva', '<path d="M4 12h15M13 6l6 6-6 6"/>', `Vai a <span class="mini">${SEQUENZE[scelta + 1].sillabe.map(x => `<em class="${x}">${x}</em>`).join('')}</span>`);
  tasto('riprova', '<path d="M19 12a7 7 0 1 1-2-5M18 3v4.500h-4.500"/>', 'Riprova');
  $('altroLivello').hidden = LIVELLO === 3 || r.stelle < 2; tasto('altroLivello', '<path d="M5 20v-5h5v-5h5V5h5"/>', `Livello ${LIVELLO + 1}`);
  // Il passo avanti e' il tasto grande. Se la partita non e' bastata, il tasto grande e' Riprova.
  const passo = veloce && r.pulita ? 'piuVeloce' : dopo && r.stelle >= 1 ? 'successiva' : 'riprova';
  for (const id of ['piuVeloce', 'successiva', 'riprova']) $(id).className = id === passo ? 'passo' : 'altro';
  $(passo).parentElement.prepend($(passo));
  $('misure').hidden = !dati.prove && !sordo;
  $('datiAscolto').textContent = g.ascolto ? 'Ascolto: ' + g.ascolto : '';
  if (dati.prove || sordo) {
    const misura = scarti => { const v = scarti.filter(x => x !== null).map(x => x * 1000), m = v.reduce((a, x) => a + x, 0) / (v.length || 1); return { v, m, sd: Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length || 1)) }; };
    const { v, m, sd } = misura(g.note.map(n => n.scarto)), frase = chi => { const x = misura(g.note.map(n => n[chi].d)); return x.v.length ? `scarto medio ${x.m.toFixed(0)} ms, variabilità ${x.sd.toFixed(0)} ms` : 'niente da misurare'; };
    $('numeri').textContent = INSIEME ? `Voce: ${frase('voce')}. Dita: ${frase('dita')}, tocchi in più ${g.extra}.` : v.length ? `Scarto medio ${m.toFixed(0)} ms, variabilità ${sd.toFixed(0)} ms${VOCE ? '' : ', tocchi in più ' + g.extra}` : 'Niente da misurare';
    $('barre').innerHTML = g.note.map(n => `<i class="${n.esito}" style="--y:${n.scarto === null ? 0 : Math.max(-1, Math.min(1, n.scarto / .3))}"></i>`).join('');
  }
  mostra('esito'); scrollTo(0, 0);
  const novita = []; if (dopo && !primaAperta) novita.push('ritmo'); if (veloce && !primaV) novita.push('velocita');
  premia(g, r, avevo, ora, novita);
}
// ---------- la premiazione ----------
// Prima i colpi uno per uno, con i punti che salgono, poi le stelle conquistate, poi il totale, poi la festa se si apre qualcosa.
// Chi tocca un tasto non deve aspettare: ogni passo controlla di essere ancora su questa schermata.
const nota = (nome, passo, volume = .5) => { try { if (Motore.ctx?.state === 'running' && !Motore.daRifare) Motore.suona(nome, 0, volume, passo); } catch (e) {} };
const salto = (el, da = .2) => el.animate?.([{ transform: `scale(${da})`, opacity: 0 }, { transform: 'scale(1.250)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'ease-out' });
async function premia(g, r, avevo, ora, novita) {
  $('totale').textContent = ora;
  const qui = () => schermo === 'esito' && ultima.g === g, attesa = ms => new Promise(f => setTimeout(f, ms));
  if (!calmo.matches) {
    const colpi = [...$('colpi').children], premi = [...$('esitoStelle').children], VAL = { perfetto: 3, buono: 2, soloDita: 1, soloVoce: 1 };
    $('totale').textContent = avevo; $('esito').classList.add('attesa');
    for (const x of colpi) x.classList.add('spento'); for (const x of premi) x.classList.add('spento');
    $('esitoPunti').textContent = '0 punti';
    const finale = () => { $('esito').classList.remove('attesa'); for (const x of [...colpi, ...premi]) x.classList.remove('spento'); if (ultima.g === g) { $('esitoPunti').textContent = r.punti + ' punti'; $('totale').textContent = ora; } };
    let punti = 0; await attesa(350);
    for (const [i, x] of colpi.entries()) {
      if (!qui()) return finale();
      x.classList.remove('spento'); const v = VAL[g.note[i].esito] || 0; punti += v;
      if (v) nota('clic', 1 + i / colpi.length, .35);
      $('esitoPunti').textContent = Math.round(punti * VALORE[g.bpm]) + ' punti'; await attesa(1100 / colpi.length);
    }
    for (const [i, x] of premi.entries()) {
      await attesa(i < r.stelle ? 330 : 120); if (!qui()) return finale();
      x.classList.remove('spento'); if (i < r.stelle) { salto(x.firstElementChild); nota('campanella', [1, 1.26, 1.5][i] / 2, .7); }
    }
    await attesa(300); if (!qui()) return finale();
    $('esito').classList.remove('attesa'); salto($('guadagno'));
    for (let u = 1; ora > avevo && u <= 20; u++) { if (!qui()) return finale(); $('totale').textContent = Math.round(avevo + (ora - avevo) * u / 20); await attesa(28); }
    finale();
  }
  if (!novita.length) return;
  await attesa(700); if (qui()) festeggia(g, novita);
}
// La carta grigia si colora davanti al bambino, una sillaba alla volta, con il suo suono.
async function festeggia(g, novita) {
  const q = SEQUENZE[scelta + 1], v = g.bpm + 10, attesa = ms => new Promise(f => setTimeout(f, ms));
  $('apreTitolo').textContent = novita.length > 1 ? 'Due conquiste!' : novita[0] === 'ritmo' ? 'Nuovo pianeta!' : 'Nuova velocità!';
  $('premi').innerHTML = novita.map(x => x === 'ritmo' ? `<div class="premio tondo">${pianeta(q, null, 'grigia')}</div>`
    : `<div class="premio"><span class="bande n1"><em class="vel grigia"><b>${v}</b>${NOMI[v]}</em></span></div>`).join('');
  $('apre').classList.toggle('cielo', novita.includes('ritmo')); // il giallo di TA sparirebbe sul giallo
  mostra('apre');
  const bande = [...$('premi').querySelectorAll('em,.spicchio')];
  if (calmo.matches) { for (const x of bande) x.classList.remove('grigia'); return; }
  await attesa(600);
  for (const x of bande) { if (schermo !== 'apre') return; x.classList.remove('grigia'); salto(x, .9); if (x.classList.contains('vel')) nota('pieno', 2, .9); else nota(x.dataset.s, 1, 1); await attesa(430); }
  if (schermo !== 'apre') return;
  for (const p of $('premi').children) salto(p, .85);
  for (const [i, k] of [1, 1.26, 1.5, 2].entries()) setTimeout(() => schermo === 'apre' && nota('pieno', k, .6), i * 110);
  const C = ['--pum', '--ci', '--za', '#fff'], R = Math.max(innerWidth, innerHeight) * .7;
  for (let i = 0; i < 44; i++) {
    const c = document.createElement('i'), a = Math.random() * 2 * Math.PI, d = R * (.35 + Math.random() * .65); c.className = 'coriandolo'; c.style.background = C[i % 4][0] === '#' ? C[i % 4] : `var(${C[i % 4]})`;
    $('apre').append(c);
    c.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 60}px) rotate(${Math.random() * 500}deg)`, opacity: 1, offset: .55, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * d * 1.1}px,${Math.sin(a) * d + 260}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => c.remove();
  }
}
const csv = () => `versione ${VERSIONE}, livello ${LIVELLO}${ultima.g.ascolto ? '\n' + ultima.g.ascolto : ''}\n` + 'sequenza,bpm,numero,sillaba,esito,scarto_ms' + (ultima.g.note[0].voce ? ',voce,voce_ms,dita,dita_ms' : '') + '\n' + ultima.g.note.map(n => [ultima.g.seq.nome, ultima.g.bpm, n.i + 1, n.s, n.esito, n.scarto === null ? '' : Math.round(n.scarto * 1000), ...(n.voce ? [n.voce, n.dita].flatMap(p => [p.esito, p.d === null ? '' : Math.round(p.d * 1000)]) : [])].join(',')).join('\n');

// ---------- regolazione del ritardo ----------
let reg = null;
async function regola() {
  try { await Motore.avvia(); } catch (e) { $('regTesto').textContent = 'L\'audio si era fermato. Tocca di nuovo.'; return; } const c = Motore.ctx, b = 60 / 80, t0 = c.currentTime + .5, can = c.createGain(); can.connect(c.destination);
  for (let i = 0; i < 12; i++) Motore.suona(i % 4 ? 'clic' : 'clicForte', t0 + i * b, 1, 1, can);
  reg = { t0, b, v: [], can }; $('regTesto').textContent = 'Ascolta 4 colpi, poi tocca a tempo.'; $('regTocca').disabled = false;
  setTimeout(() => {
    if (!reg || reg.can !== can) return;
    const v = reg.v.sort((x, y) => x - y); $('regTocca').disabled = true; reg = null;
    if (v.length < 5) { $('regTesto').textContent = 'Pochi tocchi. Riprova.'; return; }
    dati.ritardo = Math.round(v[v.length >> 1] * 1000); salva(); ritardoUI(); $('regTesto').textContent = 'Fatto.';
  }, (t0 - c.currentTime + 12 * b) * 1000 + 300);
}
function toccaReg(perf) { if (!reg) return; const t = Motore.sentito(perf), k = Math.round((t - reg.t0) / reg.b); if (k >= 4 && k < 12) reg.v.push(t - reg.t0 - k * reg.b); }
function ritardoUI() { $('ritardo').value = dati.ritardo; $('ritardoN').textContent = dati.ritardo + ' ms'; }

// ---------- comandi ----------
$('tasti').addEventListener('pointerdown', e => { const b = e.target.closest('.tasto'); if (b) { e.preventDefault(); premi(b.dataset.s, e.timeStamp); } });
for (const ev of ['contextmenu', 'selectstart', 'dblclick']) $('gioco').addEventListener(ev, e => e.preventDefault());
$('gioco').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => {
  const k = TASTIERA[e.key.toLowerCase()]; if (!k || e.repeat || schermo !== 'gioco') return;
  const s = Object.keys(SILLABE).find(s => SILLABE[s].riga === k[1] && (dati.mancino ? 1 - SILLABE[s].lato : SILLABE[s].lato) === k[0]);
  premi(s, e.timeStamp);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (gara || schermo === 'silenzio') { avvio = 0; chiudi(); prepara(scelta); } });
$('lascia').onclick = () => { avvio = 0; prepara(scelta); };
// I quattro colori della prima schermata suonano: servono anche a controllare il volume.
$('poster').onclick = async e => {
  const el = e.target.closest('.tasto'); if (!el) return;
  try { if (Motore.ctx?.state !== 'running' || Motore.daRifare) await Motore.avvia(Orecchio.flusso ? 'play-and-record' : 'playback'); Motore.suona(el.dataset.s); } catch (x) { return; }
  el.classList.add('acceso', 'giu'); setTimeout(() => el.classList.remove('acceso', 'giu'), 160);
};
$('via').onclick = () => elenco(); $('gioca').onclick = gioca; $('riprova').onclick = gioca;
$('lista').onclick = e => { const b = e.target.closest('.seq'); if (b) prepara(+b.dataset.i); };
$('velocita').onclick = e => { const b = e.target.closest('button'); if (b) { bpm = +b.dataset.v; prepara(scelta); } };
$('apreAvanti').onclick = () => mostra('esito');
$('piuVeloce').onclick = () => { bpm += 10; gioca(); };
$('successiva').onclick = () => { dati.razzo = scelta; elenco(scelta + 1, true); };
$('esci').onclick = () => { chiudi(); prepara(scelta); };
for (const b of document.querySelectorAll('.indietro')) b.onclick = () => ({ scelta: () => mostra('inizio'), pronti: () => elenco(), opzioni: () => mostra('inizio'), esito: () => elenco(), chi: () => mostra('home') })[schermo]();
$('apriOpzioni').onclick = () => { ritardoUI(); for (const k of ['mancino', 'tutto', 'prove']) $(k).checked = dati[k]; $('base').value = dati.base; $('volumeVoce').value = dati.volumeVoce; $('regTesto').textContent = ''; mostra('opzioni'); };
for (const k of ['mancino', 'tutto', 'prove']) $(k).onchange = e => { dati[k] = e.target.checked; salva(); disponi(); };
$('volumeVoce').onchange = e => { dati.volumeVoce = +e.target.value; salva(); };
$('base').onchange = e => { dati.base = e.target.value; salva(); };
$('ritardo').oninput = e => { dati.ritardo = +e.target.value; salva(); ritardoUI(); };
$('regola').onclick = regola; $('regTocca').addEventListener('pointerdown', e => toccaReg(e.timeStamp));
$('azzera').onclick = e => { if (e.target.dataset.sicuro) { dati.risultati = {}; delete dati.razzo; salva(); e.target.textContent = 'Cancellato'; delete e.target.dataset.sicuro; } else { e.target.dataset.sicuro = 1; e.target.textContent = 'Tocca ancora per confermare'; } };
$('copia').onclick = async () => { try { await navigator.clipboard.writeText(csv()); $('copia').textContent = 'Copiato'; } catch (e) { $('testoCsv').hidden = false; $('testoCsv').value = csv(); } };
// Un livello si apre senza ricaricare la pagina: cosi' il microfono si chiede una volta per visita.
function livello(n) {
  LIVELLO = n; VOCE = n !== 2; DITA = n !== 1; INSIEME = n === 3; carica();
  $('livello').textContent = ['Livello 1: Voce', 'Livello 2: Dita', 'Livello 3: Voce e dita'][n - 1];
  $('sottotitolo').textContent = INSIEME ? 'Di\' la sillaba e suonala con le dita, nello stesso momento. La voce non viene registrata.' : VOCE ? 'Di\' le quattro sillabe a tempo. Tocca i colori per sentirle. La voce non viene registrata.' : 'Suona le quattro sillabe a tempo con le dita. Tocca i colori per sentirli.';
  $('istruzioni').textContent = INSIEME ? 'Di\' forte la sillaba e tocca il suo tasto quando la pallina ci cade sopra. Tieni il telefono vicino, senza cuffie.' : VOCE ? 'Di\' forte la sillaba quando la pallina ci cade sopra. Tieni il telefono vicino, senza cuffie.'
    : 'Tocca il tasto giusto quando la pallina cade sulla sua sillaba.';
  $('aiutoMisure').textContent = `Anticipo e ritardo di ogni ${VOCE ? 'sillaba' : 'tocco'} a fine partita`;
  for (const e of document.querySelectorAll('.soloDita')) e.hidden = !DITA;
  for (const e of document.querySelectorAll('.soloVoce')) e.hidden = !VOCE;
  // Con il microfono acceso iPhone abbassa i suoni: nel livello 2 non serve.
  if (!VOCE && Orecchio.flusso) { Orecchio.spegni(); Motore.daRifare = true; }
  bpm = 70; scelta = 0; disponi(); mostra('inizio');
}
$('vaiVoce').onclick = () => { history.pushState(1, ''); livello(1); };
$('vaiDita').onclick = () => { history.pushState(2, ''); livello(2); };
$('vaiInsieme').onclick = () => { history.pushState(3, ''); livello(3); };
$('altroLivello').onclick = () => { const n = LIVELLO + 1; history.replaceState(n, ''); livello(n); };
$('io').onclick = () => { $('campoNome').value = nome; mostra('chi'); $('campoNome').focus(); };
$('chi').onsubmit = e => { e.preventDefault(); nome = $('campoNome').value.trim(); try { localStorage.setItem('ritmo-nel-corpo-io', JSON.stringify({ nome })); } catch (x) {} $('campoNome').blur(); mostra('home'); };
$('casa').onclick = () => history.state ? history.back() : mostra('home');
addEventListener('popstate', e => { avvio = 0; chiudi(); e.state ? livello(e.state) : mostra('home'); });
if (history.state) history.replaceState(null, '');
const richiesto = +new URLSearchParams(location.search).get('livello');
if ([1, 2, 3].includes(richiesto)) livello(richiesto); else { livello(2); mostra('home'); }

}

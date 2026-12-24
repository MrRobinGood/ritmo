{
const $ = id => document.getElementById(id);
const BUONO = .200, PERFETTO = .100;
let flusso = null, conEco = null, nodo = null, sorgente = null, muto = null;
let campioni = [], ascolta = false, occupato = false, tara = null, prove = [];
// Ogni attesa si puo' interrompere: niente resta appeso se la pagina va in secondo piano.
let ferma = () => {}, canale = null, giro = 0;
const attesa = async s => { const mio = giro; await new Promise(r => setTimeout(r, s * 1000)); if (mio !== giro) throw new Error('interrotta'); };
const mediana = v => { const a = [...v].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
const quantile = (v, q) => { const a = [...v].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0; };
const arrivo = l => { if (ascolta) for (let i = 0; i < l.length; i += 3) campioni.push([l[i], l[i + 1], l[i + 2]]); };

async function microfono(eco) {
  const mio = giro, vivo = flusso && conEco === eco && flusso.getAudioTracks()[0].readyState === 'live';
  if (vivo && nodo?.context === Motore.ctx) return;
  if (!vivo) spegni(); else { sorgente?.disconnect(); nodo?.disconnect(); }
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
  if (!vivo) {
    const f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: eco, noiseSuppression: false, autoGainControl: false } });
    if (mio !== giro) { f.getTracks().forEach(t => t.stop()); throw new Error('interrotta'); }
    flusso = f;
  }
  conEco = eco; const c = Motore.ctx;
  sorgente = c.createMediaStreamSource(flusso); muto = c.createGain(); muto.gain.value = 0; muto.connect(c.destination);
  try {
    if (microfono.pronto !== c) { await c.audioWorklet.addModule('mic-worklet.js?v=0.03'); microfono.pronto = c; }
    nodo = new AudioWorkletNode(c, 'orecchio'); nodo.port.onmessage = e => arrivo(e.data);
  } catch (e) { // telefoni senza AudioWorklet
    nodo = c.createScriptProcessor(256, 2, 1);
    nodo.onaudioprocess = e => { const rms = k => { let s = 0; const d = e.inputBuffer.getChannelData(k); for (const x of d) s += x * x; return Math.sqrt(s / d.length); }; arrivo([e.playbackTime - 256 / c.sampleRate, rms(0), rms(1)]); };
  }
  // Voce: da 150 a 1000 Hz. La base suona sopra i 2000 e qui quasi sparisce.
  const f = (type, frequency, Q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = frequency; n.Q.value = Q; return n; };
  const catena = [f('highpass', 150, -3), f('lowpass', 1000, -5.3), f('lowpass', 1000, 2.3)], due = c.createChannelMerger(2);
  sorgente.connect(catena[0]); catena[0].connect(catena[1]); catena[1].connect(catena[2]); catena[2].connect(due, 0, 0); sorgente.connect(due, 0, 1);
  due.connect(nodo); nodo.connect(muto); $('acceso').hidden = false;
}
function spegni() {
  flusso?.getTracks().forEach(t => t.stop()); sorgente?.disconnect(); nodo?.disconnect(); flusso = nodo = sorgente = null; $('acceso').hidden = true;
}
// Inizi di suono: l'energia supera la soglia dopo almeno 80 ms di calma.
function inizi(c, soglia) {
  const v = []; let ultimoForte = -9;
  for (const [t, e] of c) {
    if (e >= soglia) { if (t - ultimoForte > .080 && (!v.length || t - v.at(-1) > .150)) v.push(t); ultimoForte = t; }
    else if (e > soglia * .5 && t - ultimoForte < .080) ultimoForte = t;
  }
  return v;
}
const stato = t => { $('stato').textContent = t; };
const VOLUMI = { forte: 1, piano: .3, luci: 0 };
const chiave = () => $('base').value + '|' + $('eco').checked;

function errore(e) {
  stato(e.name === 'NotAllowedError' ? 'Il microfono non è attivo. Consenti il microfono per questa pagina nelle impostazioni del browser, poi tocca di nuovo.'
    : e.name === 'NotFoundError' ? 'Non trovo un microfono su questo dispositivo.' : 'Qualcosa non ha funzionato: ' + (e.message || e.name));
}
async function esegui(f) {
  if (occupato) return; occupato = true; document.body.classList.add('occupato'); $('ferma').hidden = false;
  const mio = ++giro, stop = new Promise((_, no) => { ferma = m => no(new Error(m)); });
  try { await Promise.race([Motore.avvia('play-and-record').then(f), stop]); }
  catch (e) { if (mio === giro) { giro++; e.message === 'fermata' ? stato('Prova fermata. Tocca Parla a tempo per ricominciare.') : errore(e); } }
  canale?.disconnect(); canale = null; ascolta = false; occupato = false; document.body.classList.remove('occupato'); $('ferma').hidden = true;
}
// Se il microfono non manda piu' niente, si riparte da zero al tocco successivo.
function controllaMicrofono() {
  if (campioni.length) return;
  spegni(); Motore.daRifare = true; tara = null; throw new Error('il microfono si era fermato. Tocca di nuovo Parla a tempo.');
}

// 1. Silenzio: quanto rientra la base nel microfono, e con quale ritardo.
async function ascoltaStanza() {
  const base = $('base').value, eco = $('eco').checked;
  await microfono(false); const c = Motore.ctx;
  stato('Silenzio per qualche secondo: ascolto la stanza.');
  campioni = []; ascolta = true; await attesa(1);
  controllaMicrofono(); const rumore = quantile(campioni.map(x => x[1]), .95), rumoreTutto = quantile(campioni.map(x => x[2]), .95);
  campioni = []; const t0 = c.currentTime + .3, colpi = [0, 1, 2, 3, 4, 5].map(i => t0 + i * .6);
  colpi.forEach(t => Motore.suona('clicForte', t, 1, 1, c.destination)); await attesa(4.300);
  const ritardi = colpi.map(t => { const f = campioni.filter(x => x[0] >= t && x[0] < t + .5), m = Math.max(...f.map(x => x[2])); return m > rumoreTutto * 4 ? f.find(x => x[2] > m * .4)[0] - t : null; }).filter(x => x !== null);
  const andata = ritardi.length >= 4 ? mediana(ritardi) : null;
  await microfono(eco); let rientro = 0;
  if (base !== 'luci') { // la base vera, senza nessuno che parla
    campioni = []; ascolta = true; const p = Motore.programma(SEQUENZE[0], 80, { base: 'voce', volume: VOLUMI[base] }); canale = p.canale;
    await attesa(p.inizio - c.currentTime + 6); p.canale.disconnect(); rientro = Math.max(...campioni.map(x => x[1]), 0);
  }
  tara = { chiave: chiave(), rumore, giro: andata, rientro, soglia: Math.max(rumore * 4, rientro * 1.6, .004) };
  $('tara').textContent = `Ritardo del telefono ${andata === null ? 'non misurabile (cuffie o volume basso)' : Math.round(andata * 1000) + ' ms'}. Soglia della voce ${Math.round(tara.soglia * 1000)}, rumore ${Math.round(rumore * 1000)}, base ${Math.round(rientro * 1000)}.`;
}

// 2. Prova: otto ripetizioni, con o senza voce.
async function prova(vuoto) {
  if (!tara || tara.chiave !== chiave()) await ascoltaStanza();
  await microfono($('eco').checked);
  const seq = SEQUENZE[+$('seq').value], bpm = +$('bpm').value, base = $('base').value, c = Motore.ctx;
  campioni = []; ascolta = true;
  const g = Motore.programma(seq, bpm, { base: base === 'luci' ? 'luci' : 'voce', volume: base === 'luci' ? .3 : VOLUMI[base] }); canale = g.canale; const mio = giro;
  $('nastro').innerHTML = g.note.map(n => `<em class="${n.s}">${n.s}</em>`).join('');
  stato(vuoto ? 'Prova a vuoto: nessuno parla.' : 'Di\' ogni sillaba quando entra nel riquadro.');
  $('pista').scrollIntoView({ block: 'center' });
  let gira = true; (function f() {
    if (!gira || mio !== giro) return; const t = Motore.sentito(), W = $('pista').clientWidth;
    $('nastro').style.transform = `translateX(${W * .3 - (t - g.inizio) / g.b * 90}px)`;
    const k = Math.floor((t - g.inizio) / g.b + .0); [...$('nastro').children].forEach((e, i) => e.classList.toggle('ora', i === k));
    requestAnimationFrame(f);
  })();
  await attesa(g.fine - c.currentTime + .6); gira = false; ascolta = false; g.canale.disconnect(); controllaMicrofono();
  const tutti = inizi(campioni.filter(x => x[0] > g.inizio - g.b / 2), tara.soglia);
  // Senza misura del ritardo si toglie lo scarto mediano: resta valida la regolarità, non l'anticipo medio.
  const grezzi = tutti.map(t => { const i = Math.round((t - (tara.giro ?? .2) - g.inizio) / g.b); return t - g.inizio - i * g.b; });
  const ritardo = tara.giro ?? mediana(grezzi);
  let extra = 0;
  for (const t of tutti) {
    const v = t - ritardo; let n = null; for (const x of g.note) if (x.scarto === null && (!n || Math.abs(x.t - v) < Math.abs(n.t - v))) n = x;
    if (n && Math.abs(n.t - v) <= g.b / 2) n.scarto = v - n.t; else extra++;
  }
  const sentite = g.note.filter(n => n.scarto !== null), sc = sentite.map(n => n.scarto * 1000), m = sc.reduce((a, x) => a + x, 0) / (sc.length || 1);
  const r = { chi: vuoto ? 'a vuoto' : $('chi').value, seq: seq.nome, bpm, base, eco: $('eco').checked ? 'sì' : 'no', attese: g.note.length, sentite: sentite.length, extra,
    aTempo: sc.filter(x => Math.abs(x) <= BUONO * 1000).length, medio: Math.round(m), sd: Math.round(Math.sqrt(sc.reduce((a, x) => a + (x - m) ** 2, 0) / (sc.length || 1))), vuoto };
  prove.unshift(r); disegna(g, tutti, ritardo); tabella();
  const falsi = sentite.length + extra;
  stato(vuoto ? (falsi === 0 ? 'Bene: la base da sola non viene scambiata per voce.' : `Attenzione: ho sentito ${falsi} suoni anche senza voce. Prova la base piano o solo luci.`)
    : `Sentite ${r.sentite} sillabe su ${r.attese}, ${r.aTempo} a tempo. ${r.sentite >= .9 * r.attese ? 'Il microfono sente bene.' : base === 'forte' ? 'Con la base forte il microfono confonde la voce. Mettila su piano.' : 'Il microfono ne perde troppe: avvicina il telefono o parla più forte.'}`);
}
function disegna(g, tutti, ritardo) {
  $('grafico').hidden = false;
  const W = $('onda').clientWidth, H = 130, a = g.inizio - .3, z = g.fine + .3, X = t => (t - a) / (z - a) * W, M = Math.max(tara.soglia * 2, ...campioni.map(x => x[1]));
  const col = Array(Math.ceil(W)).fill(0); for (const [t, e] of campioni) { const x = Math.floor(X(t - ritardo)); if (x >= 0 && x < col.length) col[x] = Math.max(col[x], e); }
  $('onda').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    g.note.map(n => `<rect x="${X(n.t - BUONO)}" width="${X(2 * BUONO + a)}" y="0" height="${H}" fill="${n.scarto !== null && Math.abs(n.scarto) <= BUONO ? '#cfeed8' : '#ece9f2'}"/>`).join('') +
    `<path d="M0 ${H}${col.map((e, x) => `L${x} ${(H - Math.sqrt(e / M) * (H - 8)).toFixed(1)}`).join('')}L${W} ${H}z" fill="#1d1a26"/>` +
    `<line x1="0" x2="${W}" y1="${H - Math.sqrt(tara.soglia / M) * (H - 8)}" y2="${H - Math.sqrt(tara.soglia / M) * (H - 8)}" stroke="#ec3b3b" stroke-width="2"/>` +
    tutti.map(t => `<circle cx="${X(t - ritardo)}" cy="8" r="5" fill="#ec3b3b"/>`).join('') + '</svg>';
}
function tabella() {
  $('righe').innerHTML = prove.map(r => `<tr>${[r.chi, r.seq, r.bpm, r.base, r.eco, r.sentite + '/' + r.attese, r.vuoto ? '' : r.aTempo, r.extra, r.vuoto ? '' : r.medio + ' ± ' + r.sd].map(x => `<td>${x}</td>`).join('')}</tr>`).join('');
  $('storico').hidden = !prove.length;
}
$('seq').innerHTML = SEQUENZE.map((q, i) => `<option value="${i}">${q.nome}</option>`).join('');
$('parla').onclick = () => esegui(() => prova(false)); $('vuoto').onclick = () => esegui(() => prova(true)); $('stanza').onclick = () => esegui(async () => { await ascoltaStanza(); stato('Pronto. Ora puoi parlare a tempo.'); });
$('spegni').onclick = () => { if (!occupato) { spegni(); stato('Microfono spento.'); } };
$('ferma').onclick = () => ferma('fermata');
// Uscendo dalla pagina si chiude tutto. Al ritorno il primo tocco riparte da capo.
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (occupato) ferma('fermata'); spegni(); tara = null; } });
$('copia').onclick = async () => {
  const t = 'chi,sequenza,bpm,base,eco,attese,sentite,a_tempo,in_piu,scarto_medio_ms,variabilita_ms\n' + prove.map(r => [r.chi, r.seq, r.bpm, r.base, r.eco, r.attese, r.sentite, r.aTempo, r.extra, r.medio, r.sd].join(',')).join('\n');
  try { await navigator.clipboard.writeText(t); $('copia').textContent = 'Copiato'; } catch (e) { $('csv').hidden = false; $('csv').value = t; }
};
self.__voce = { inizi, prove, get tara() { return tara; } };
}

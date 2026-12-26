// Il Ritmo nel Corpo: motore condiviso (suoni, tempo, sequenze).
// Tutti i tempi sono in secondi sull'orologio di AudioContext.
const SILLABE = {
  TA:  { arto: 'mano sinistra',  lato: 0, riga: 0 },
  CI:  { arto: 'mano destra',    lato: 1, riga: 0 },
  ZA:  { arto: 'piede sinistro', lato: 0, riga: 1 },
  PUM: { arto: 'piede destro',   lato: 1, riga: 1 },
};
// Le 14 combinazioni del poster "Palestra del Ritmo".
const SEQUENZE = [
  'PUM TA', 'TA PUM', 'CI ZA', 'ZA CI', 'CI TA', 'TA CI',
  'PUM TA CI', 'CI TA PUM', 'TA CI ZA', 'ZA CI TA',
  'PUM TA ZA CI', 'TA PUM CI ZA', 'CI ZA PUM TA', 'ZA CI TA PUM',
].map((nome, i) => ({ id: 's' + (i + 1), nome, sillabe: nome.split(' ') }));
const VERSIONE = '0.07'; // sale di 0.01 a ogni pubblicazione: 0.99 diventa 1.00
const VELOCITA = [70, 80, 90, 100, 110, 120];
const RIPETIZIONI = 8;
// Per usare suoni registrati: mettere i WAV accanto alla pagina e scrivere qui il nome del file.
const CAMPIONI = { PUM: null, TA: null, CI: null, ZA: null };

const Motore = {
  ctx: null, suoni: {}, uscita: null,

  // Va chiamato dentro un tocco: i telefoni non fanno partire l'audio da soli.
  // Su iPhone, dopo un'uscita dalla pagina o una telefonata, il vecchio contesto puo' restare
  // bloccato per sempre: se non e' in funzione se ne crea subito uno nuovo, nello stesso tocco.
  async avvia(sessione = 'playback') {
    try { if (navigator.audioSession) navigator.audioSession.type = sessione; } catch (e) {}
    if (sessione === 'playback') this.senzaSilenzioso();
    if (this.ctx && (this.daRifare || this.ctx.state !== 'running')) { this.ctx.close?.().catch(() => {}); this.ctx = null; }
    if (!this.ctx) {
      this.daRifare = false;
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.creaSuoni();
    }
    const c = this.ctx;
    if (c.state !== 'running') await Promise.race([c.resume(), new Promise(r => setTimeout(r, 1500))]);
    // L'orologio deve camminare davvero, altrimenti la partita resterebbe ferma.
    const t = c.currentTime;
    for (let i = 0; i < 20 && c.currentTime === t; i++) await new Promise(r => setTimeout(r, 50));
    if (c.currentTime === t) { this.daRifare = true; throw new Error('l\'audio del telefono si era fermato. Tocca di nuovo.'); }
    return c;
  },
  // Con la levetta del silenzioso iPhone spegne Web Audio ma non i file audio:
  // un file muto in riproduzione tiene accesi anche i suoni del gioco.
  senzaSilenzioso() {
    if (!this.muto) { this.muto = new Audio('silenzio.wav?v=0.07'); this.muto.loop = true; this.muto.setAttribute('playsinline', ''); }
    if (this.muto.paused) this.muto.play().catch(() => {});
  },

  buffer(durata, f) {
    const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, Math.ceil(durata * sr), sr), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f(i / sr, i);
    const coda = Math.min(d.length, Math.round(.005 * sr));
    for (let i = 0; i < coda; i++) d[d.length - 1 - i] *= i / coda;
    return b;
  },

  creaSuoni() {
    const T = 2 * Math.PI, R = () => Math.random() * 2 - 1;
    // PUM ha anche armoniche medie: i bassi puri spariscono sull'altoparlante del telefono.
    let f1 = 0, f2 = 0; const sr = this.ctx.sampleRate;
    this.suoni.PUM = this.buffer(.3, t => {
      f1 += (55 + 130 * Math.exp(-t * 28)) / sr; f2 += (150 + 330 * Math.exp(-t * 34)) / sr;
      return .75 * Math.sin(T * f1) * Math.exp(-t * 11) + .5 * Math.sin(T * f2) * Math.exp(-t * 24) + .3 * R() * Math.exp(-t * 350);
    });
    let lp = 0;
    this.suoni.TA = this.buffer(.2, t => {
      const n = R(); lp += .45 * (n - lp);
      return .7 * (n - lp * .4) * Math.exp(-t * 24) + .45 * Math.sin(T * 200 * t) * Math.exp(-t * 30);
    });
    let a = 0, b = 0;
    const acuto = () => { const n = R(), h = n - a; a = n; const k = h - b; b = h; return k * .4; };
    this.suoni.CI = this.buffer(.07, t => .95 * acuto() * Math.exp(-t * 65));
    this.suoni.ZA = this.buffer(.26, t => .8 * acuto() * Math.exp(-t * 9) * (t < .2 ? 1 : Math.exp(-(t - .2) * 120)));
    // L'altoparlante del telefono e' debole: si alzano le code dei suoni lasciando fermo il picco.
    for (const [s, spinta] of [['PUM', 4], ['TA', 4], ['CI', 3], ['ZA', 4]]) {
      const d = this.suoni[s].getChannelData(0); let m = 0;
      for (const x of d) m = Math.max(m, Math.abs(x));
      for (let i = 0; i < d.length; i++) d[i] = .95 * Math.tanh(spinta * d[i] / m) / Math.tanh(spinta);
    }
    // Uscita con limite morbido: piu' suoni insieme non gracchiano. Non aggiunge ritardo.
    const curva = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 3, a = Math.abs(x); curva[i] = Math.sign(x) * (a < .7 ? a : .7 + .29 * Math.tanh((a - .7) / .29)); }
    this.uscita = this.ctx.createWaveShaper(); this.uscita.curve = curva;
    const entra = this.ctx.createGain(); entra.gain.value = 1 / 3; entra.connect(this.uscita); this.uscita.connect(this.ctx.destination); this.uscita = entra;
    this.suoni.clic = this.buffer(.04, t => .6 * Math.sin(T * 1500 * t) * Math.exp(-t * 130));
    this.suoni.clicForte = this.buffer(.05, t => .8 * Math.sin(T * 2100 * t) * Math.exp(-t * 110));
    this.suoni.basso = this.buffer(.5, t => (.6 * Math.sin(T * 110 * t) + .28 * Math.sin(T * 220 * t) + .12 * Math.sin(T * 330 * t)) * Math.min(1, t * 200) * Math.exp(-t * 6));
    this.suoni.marimba = this.buffer(.4, t => (.5 * Math.sin(T * 440 * t) + .16 * Math.sin(T * 1760 * t) * Math.exp(-t * 30)) * Math.min(1, t * 400) * Math.exp(-t * 11));
    // Base della prova della voce: solo suoni acuti, che l'altoparlante del telefono rende forti
    // e che il microfono puo' togliere, perche' la voce sta quasi tutta sotto i 1000 Hz.
    this.suoni.colpoAlto = this.buffer(.09, t => (.6 * Math.sin(T * 2800 * t) + .3 * Math.sin(T * 4200 * t)) * Math.min(1, t * 500) * Math.exp(-t * 55));
    // Risposta dei tasti, sulla stessa nota della base: accordo pieno se il tocco e' perfetto,
    // nota che stona (semitono e tritono) se non lo e'. passo = nota della base in quel momento.
    const accordo = (f, parti, giu) => this.buffer(.6, t => parti.reduce((a, [k, v]) => a + v * Math.sin(T * f * k * t), 0) * Math.min(1, t * 400) * Math.exp(-t * giu));
    this.suoni.pieno = accordo(440, [[.5, .22], [1, .3], [1.003, .2], [1.5, .15], [2, .13]], 5);
    this.suoni.stonato = accordo(440, [[1, .25], [1.0595, .3], [1.4142, .25], [2.119, .1], [2.8284, .1]], 5);
    // Livello 3: le stesse due risposte tutte sopra i 2000 Hz, con parti lontane fra loro,
    // perche' note acute vicine darebbero battimenti bassi che il microfono scambia per voce.
    this.suoni.pienoAcuto = accordo(2093, [[1, .5], [2, .25], [3, .12]], 9);
    this.suoni.stonatoAcuto = accordo(2093, [[1, .25], [2.119, .35], [2.8284, .27]], 9);
    this.suoni.campanella = this.buffer(.4, t => (.6 * Math.sin(T * 2093 * t) + .2 * Math.sin(T * 4186 * t)) * Math.min(1, t * 300) * Math.exp(-t * 9));
    for (const s in CAMPIONI) if (CAMPIONI[s])
      fetch(CAMPIONI[s]).then(r => r.arrayBuffer()).then(x => this.ctx.decodeAudioData(x)).then(x => { this.suoni[s] = x; }).catch(() => {});
  },

  suona(nome, quando = 0, volume = 1, passo = 1, verso) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.suoni[nome]; s.playbackRate.value = passo; g.gain.value = volume;
    s.connect(g); g.connect(verso || this.uscita); s.start(quando);
  },

  // Programma in anticipo tutta la partita: ascolto, conteggio, ripetizioni.
  // ascolto: quante battute di esempio prima del conteggio.
  // base: 'musica' | 'metronomo' | 'voce' | 'luci'
  programma(seq, bpm, { base = 'musica', volume = 1, ascolto = 0, melodia = 1 } = {}) {
    const b = 60 / bpm, n = seq.sillabe.length, battuta = n === 3 ? 3 : 4;
    const canale = this.ctx.createGain(); canale.gain.value = volume;
    // La base della voce non passa dal limite: deformarla creerebbe suoni bassi, confusi con la voce.
    canale.connect(base === 'voce' ? this.ctx.destination : this.uscita);
    const t0 = this.ctx.currentTime + .35;
    const inizioConto = t0 + ascolto * battuta * b, inizio = inizioConto + battuta * b;
    for (let i = 0; i < ascolto * battuta; i++) { this.suona(seq.sillabe[i % n], t0 + i * b, .9, 1, canale); this.suona('clic', t0 + i * b, .25, 1, canale); }
    for (let i = 0; i < battuta; i++) this.suona(i ? 'clic' : 'clicForte', inizioConto + i * b, .9, 1, canale);
    const totale = n * RIPETIZIONI, note = [];
    const radici = [1, 1, .794, .891], arp = [1, 1.5, 2, 1.5, 1.189, 1.5, 2, 2.378];
    for (let i = 0; i < totale; i++) {
      const t = inizio + i * b;
      const tono = radici[Math.floor(i / battuta) % 4] * (base === 'voce' ? 1.26 : 1) * arp[(2 * i) % 8]; // la nota della base su questo battito
      note.push({ i, t, s: seq.sillabe[i % n], tono, esito: null, scarto: null });
      if (base === 'luci') continue;
      if (base === 'voce') {
        const r = radici[Math.floor(i / battuta) % 4] * 1.26; // nessuna nota sotto i 2000 Hz
        this.suona('colpoAlto', t, i % battuta ? .55 : .7, i % battuta ? 1 : 1.25, canale);
        this.suona('campanella', t, .4, r * arp[(2 * i) % 8], canale);
        this.suona('campanella', t + b / 2, .3, r * arp[(2 * i + 1) % 8], canale);
        continue;
      }
      this.suona(i % battuta ? 'clic' : 'clicForte', t, base === 'musica' ? .3 : .8, 1, canale);
      if (base === 'musica') {
        const r = radici[Math.floor(i / battuta) % 4];
        this.suona('basso', t, .55, r, canale);
        this.suona('marimba', t, .22 * melodia, r * arp[(2 * i) % 8], canale);
        this.suona('marimba', t + b / 2, .16 * melodia, r * arp[(2 * i + 1) % 8], canale);
      }
    }
    return { seq, bpm, b, battuta, t0, inizioConto, inizio, fine: inizio + totale * b, note, canale };
  },

  // Istante della base che si sta SENTENDO nel momento perfMs (orologio della pagina).
  sentito(perfMs = performance.now()) {
    const c = this.ctx;
    if (c.getOutputTimestamp) {
      const o = c.getOutputTimestamp(), t = o.contextTime + (perfMs - o.performanceTime) / 1000;
      if (o.contextTime > 0 && c.currentTime - t > -.05 && c.currentTime - t < .6) return t;
    }
    return c.currentTime - (c.outputLatency || c.baseLatency || 0) - (performance.now() - perfMs) / 1000;
  },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { Motore.daRifare = true; Motore.muto?.pause(); } });
for (const e of document.querySelectorAll('.versione')) e.textContent = 'versione ' + VERSIONE;

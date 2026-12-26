// Ascolto della voce per il livello 1: microfono, taratura della stanza, inizio di ogni sillaba.
// Nessun audio viene registrato o spedito: dal microfono escono solo misure di energia.
const Orecchio = {
  flusso: null, nodo: null, sorgente: null, tara: null, campioni: null, suVoce: null, forte: -9, ultimo: -9,
  // Quanto deve durare un suono per essere una sillaba. Nel livello 3 i colpi delle dita sul vetro
  // arrivano al microfono ma sono brevissimi: chiedendo una durata non contano come voce.
  durata: 0, forse: null, sopra: 0, prima: -9,

  async accendi() {
    const c = Motore.ctx, traccia = this.flusso?.getAudioTracks()[0], vivo = traccia?.readyState === 'live' && !traccia.muted;
    if (vivo && this.nodo?.context === c) return;
    if (!vivo) {
      this.spegni();
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
      this.flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } else { this.sorgente?.disconnect(); this.nodo?.disconnect(); }
    this.sorgente = c.createMediaStreamSource(this.flusso);
    const muto = c.createGain(); muto.gain.value = 0; muto.connect(c.destination);
    try {
      if (this.modulo !== c) { await c.audioWorklet.addModule('mic-worklet.js?v=0.10'); this.modulo = c; }
      this.nodo = new AudioWorkletNode(c, 'orecchio'); this.nodo.port.onmessage = e => this.arrivo(e.data);
    } catch (e) { // telefoni senza AudioWorklet
      this.nodo = c.createScriptProcessor(256, 2, 1);
      this.nodo.onaudioprocess = e => { const rms = k => { let s = 0; const d = e.inputBuffer.getChannelData(k); for (const x of d) s += x * x; return Math.sqrt(s / d.length); }; this.arrivo([e.playbackTime - 256 / c.sampleRate, rms(0), rms(1)]); };
    }
    // Voce: da 150 a 1000 Hz. La base del livello 1 suona sopra i 2000 e qui quasi sparisce.
    const f = (type, frequency, Q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = frequency; n.Q.value = Q; return n; };
    const [a, b, d] = [f('highpass', 150, -3), f('lowpass', 1000, -5.3), f('lowpass', 1000, 2.3)], due = c.createChannelMerger(2);
    this.sorgente.connect(a); a.connect(b); b.connect(d); d.connect(due, 0, 0); this.sorgente.connect(due, 0, 1);
    due.connect(this.nodo); this.nodo.connect(muto);
    this.arrivati = this.vita = this.aperto = performance.now();
  },
  // Il telefono puo' chiudere il microfono da solo: traccia finita, traccia muta, misure che non
  // arrivano piu', oppure solo zeri esatti (un microfono vero ha sempre un po' di fruscio).
  chiuso() {
    const t = this.flusso?.getAudioTracks()[0], ora = performance.now();
    if (!t || t.readyState !== 'live') return true;
    if (!t.muted) this.aperto = ora;
    return ora - this.aperto > 1200 || ora - this.arrivati > 1200 || ora - this.vita > 3000;
  },
  spegni() {
    this.flusso?.getTracks().forEach(t => t.stop()); this.sorgente?.disconnect(); this.nodo?.disconnect();
    this.flusso = this.nodo = this.sorgente = this.tara = this.campioni = this.suVoce = null;
  },

  arrivo(l) {
    this.arrivati = performance.now();
    for (let i = 0; i < l.length; i += 3) {
      const t = l[i], e = l[i + 1];
      if (l[i + 2] > 0) this.vita = this.arrivati;
      this.campioni?.push([t, e, l[i + 2]]);
      if (!this.suVoce) continue;
      // Una sillaba comincia quando l'energia supera la soglia dopo almeno 80 ms di calma.
      if (e >= this.tara.soglia) {
        const nuova = t - this.forte > .080 && t - this.ultimo > .150;
        if (nuova || (this.forse !== null && t - this.prima > .025)) { this.forse = t; this.sopra = 0; }
        else if (this.forse !== null) this.sopra += t - this.prima;
        this.forte = this.prima = t;
        if (this.forse !== null && this.sopra >= this.durata) { const inizio = this.ultimo = this.forse; this.forse = null; this.suVoce(inizio - this.tara.giro); }
      } else if (e > this.tara.soglia * .5 && t - this.forte < .080) this.forte = t;
    }
  },
  ascolta(f, durata = 0) { this.forte = this.ultimo = this.prima = -9; this.forse = null; this.durata = durata; this.suVoce = f; },

  // Silenzio per circa 8 secondi: rumore della stanza, ritardo del telefono, quanto rientra la base.
  // Se qualcuno parla in quel momento la soglia verrebbe troppo alta e poi il gioco non sentirebbe
  // piu' niente: allora si ricomincia (disturbo() avvisa il bambino), fino a tre volte.
  // continua() dice se il bambino e' ancora su questa schermata.
  async taratura(volume, giroNoto, continua, disturbo) {
    const c = Motore.ctx, quantile = (v, q) => { const a = [...v].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0; };
    const max = v => v.reduce((a, x) => Math.max(a, x), 0);
    const attesa = async s => { for (const fine = performance.now() + s * 1000; performance.now() < fine;) { await new Promise(r => setTimeout(r, Math.min(100, Math.max(0, fine - performance.now())))); if (!continua()) throw new Error('uscita'); } if (this.chiuso()) { this.spegni(); Motore.daRifare = true; throw new Error('microfono fermo'); } };
    const picchi = (t0, passo, n) => Array.from({ length: n }, (_, i) => max(this.campioni.filter(x => x[0] >= t0 + i * passo && x[0] < t0 + (i + 1) * passo).map(x => x[1])));
    // Voce sopra il fondo: pochi momenti molto piu' forti degli altri.
    const parla = (alto, basso) => alto > .006 && alto > basso * 4;
    this.suVoce = null;
    for (let giro = 1; ; giro++) {
      const ultimo = giro === 3, rifai = async () => { disturbo(); this.campioni = null; await attesa(1.6); };
      this.campioni = null; await attesa(.05); this.campioni = [];
      for (let i = 0; i < 30 && !this.campioni.length; i++) { await new Promise(r => setTimeout(r, 100)); if (!continua()) throw new Error('uscita'); }
      await attesa(.3); // i primi istanti del microfono hanno spesso uno scatto
      this.campioni = []; await attesa(.8);
      const v = this.campioni.map(x => x[1]), rumore = quantile(v, ultimo ? .5 : .95), tutto = quantile(this.campioni.map(x => x[2]), ultimo ? .5 : .95);
      if (!ultimo && parla(max(v), quantile(v, .5))) { await rifai(); continue; }
      this.campioni = []; const t0 = c.currentTime + .2, colpi = [0, 1, 2, 3, 4].map(i => t0 + i * .5);
      colpi.forEach(t => Motore.suona('clicForte', t, 1, 1, c.destination)); await attesa(3);
      const ritardi = colpi.map(t => { const f = this.campioni.filter(x => x[0] >= t && x[0] < t + .45), m = max(f.map(x => x[2])); return m > tutto * 4 ? f.find(x => x[2] > m * .4)[0] - t : null; }).filter(x => x !== null);
      const misurato = ritardi.length >= 3 ? quantile(ritardi, .5) : null, colpoTipico = picchi(t0, .5, 5);
      // Fra un colpo e l'altro ci deve essere silenzio.
      const pause = misurato === null ? 0 : max(colpi.map(t => max(this.campioni.filter(x => x[0] > t + misurato + .18 && x[0] < t + misurato + .42).map(x => x[1]))));
      if (!ultimo && (parla(max(colpoTipico), quantile(colpoTipico, .5)) || parla(pause, rumore * 1.5))) { await rifai(); continue; }
      this.campioni = []; const p = Motore.programma(SEQUENZE[0], 90, { base: 'voce', volume });
      try { await attesa(4.6); } finally { p.canale.disconnect(); }
      // Quanto deve rientrare la base si sa gia' dai colpi: molto di piu' vuol dire che qualcuno parla.
      const base = picchi(p.inizioConto, p.b / 2, 12);
      if (!ultimo && parla(max(base), Math.max(quantile(colpoTipico, .5) * volume, rumore))) { await rifai(); continue; }
      // Il conteggio e' piu' basso di tono e finisce prima che si parli: conta solo la base vera.
      const rientro = max(base.slice(8)); this.campioni = null;
      this.tara = { volume, rumore, rientro, misurato, tentativi: giro, giro: misurato ?? giroNoto ?? .15, soglia: Math.max(rumore * 5, rientro * 3, .008) };
      return this.tara;
    }
  },
};

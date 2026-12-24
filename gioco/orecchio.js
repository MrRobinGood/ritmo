// Ascolto della voce per il livello 1: microfono, taratura della stanza, inizio di ogni sillaba.
// Nessun audio viene registrato o spedito: dal microfono escono solo misure di energia.
const Orecchio = {
  flusso: null, nodo: null, sorgente: null, tara: null, campioni: null, suVoce: null, forte: -9, ultimo: -9,

  async accendi() {
    const c = Motore.ctx, vivo = this.flusso?.getAudioTracks()[0].readyState === 'live';
    if (vivo && this.nodo?.context === c) return;
    if (!vivo) {
      this.spegni();
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
      this.flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } else { this.sorgente?.disconnect(); this.nodo?.disconnect(); }
    this.sorgente = c.createMediaStreamSource(this.flusso);
    const muto = c.createGain(); muto.gain.value = 0; muto.connect(c.destination);
    try {
      if (this.modulo !== c) { await c.audioWorklet.addModule('mic-worklet.js'); this.modulo = c; }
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
  },
  spegni() {
    this.flusso?.getTracks().forEach(t => t.stop()); this.sorgente?.disconnect(); this.nodo?.disconnect();
    this.flusso = this.nodo = this.sorgente = this.tara = this.campioni = this.suVoce = null;
  },

  arrivo(l) {
    for (let i = 0; i < l.length; i += 3) {
      const t = l[i], e = l[i + 1];
      this.campioni?.push([t, e, l[i + 2]]);
      if (!this.suVoce) continue;
      // Una sillaba comincia quando l'energia supera la soglia dopo almeno 80 ms di calma.
      if (e >= this.tara.soglia) {
        if (t - this.forte > .080 && t - this.ultimo > .150) { this.ultimo = t; this.suVoce(t - this.tara.giro); }
        this.forte = t;
      } else if (e > this.tara.soglia * .5 && t - this.forte < .080) this.forte = t;
    }
  },
  ascolta(f) { this.forte = this.ultimo = -9; this.suVoce = f; },

  // Silenzio per circa 8 secondi: rumore della stanza, ritardo del telefono, quanto rientra la base.
  // continua() dice se il bambino e' ancora su questa schermata.
  async taratura(volume, giroNoto, continua) {
    const c = Motore.ctx, quantile = (v, q) => { const a = [...v].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : 0; };
    const attesa = async s => { await new Promise(r => setTimeout(r, s * 1000)); if (!continua()) throw new Error('uscita'); if (this.campioni && !this.campioni.length) { this.spegni(); Motore.daRifare = true; throw new Error('microfono fermo'); } };
    this.suVoce = null; this.campioni = []; await attesa(.8);
    const rumore = quantile(this.campioni.map(x => x[1]), .95), tutto = quantile(this.campioni.map(x => x[2]), .95);
    this.campioni = []; const t0 = c.currentTime + .2, colpi = [0, 1, 2, 3, 4].map(i => t0 + i * .5);
    colpi.forEach(t => Motore.suona('clicForte', t, 1)); await attesa(3);
    const ritardi = colpi.map(t => { const f = this.campioni.filter(x => x[0] >= t && x[0] < t + .45), m = Math.max(...f.map(x => x[2])); return m > tutto * 4 ? f.find(x => x[2] > m * .4)[0] - t : null; }).filter(x => x !== null);
    const misurato = ritardi.length >= 3 ? quantile(ritardi, .5) : null;
    this.campioni = []; const p = Motore.programma(SEQUENZE[0], 90, { base: 'voce', volume });
    try { await attesa(4.6); } finally { p.canale.disconnect(); }
    const rientro = Math.max(...this.campioni.map(x => x[1])); this.campioni = null;
    this.tara = { volume, rumore, rientro, misurato, giro: misurato ?? giroNoto ?? .15, soglia: Math.max(rumore * 4, rientro * 1.6, .004) };
    return this.tara;
  },
};

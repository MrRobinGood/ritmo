// Misura l'energia ogni 128 campioni e la segna con l'orologio dell'audio.
// Canale 0: solo la zona della voce. Canale 1: tutto, serve a misurare il ritardo del telefono.
// Nessun audio esce da qui: solo due numeri per blocco.
class Orecchio extends AudioWorkletProcessor {
  constructor() { super(); this.lotto = []; }
  process([ing]) {
    if (ing.length) {
      const rms = c => { let s = 0; if (c) for (let i = 0; i < c.length; i++) s += c[i] * c[i]; return c ? Math.sqrt(s / c.length) : 0; };
      this.lotto.push(currentTime, rms(ing[0]), rms(ing[1]));
      if (this.lotto.length >= 24) { this.port.postMessage(this.lotto); this.lotto = []; }
    }
    return true;
  }
}
registerProcessor('orecchio', Orecchio);

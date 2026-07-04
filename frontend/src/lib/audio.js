// ================================================================
// ORBIS · Motor de audio reactivo
// Analiza la amplitud real (TTS al hablar / micrófono al escuchar) y
// publica un "nivel" 0..1 suavizado. El avatar se suscribe y gesticula
// en sincronía → el habla se ve natural, no un loop plano.
// Incluye fallback sintético si el audio es cross-origin y el analizador
// no puede leer datos (devuelve ceros): así SIEMPRE hay gesto al hablar.
// ================================================================

class OrbisAudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.audioEl = null;
    this.micSource = null;
    this.elSource = null;
    this.subscribers = new Set();
    this.raf = null;
    this.level = 0;
    this.mode = 'idle'; // 'speaking' | 'listening' | 'idle'
    this._flatFrames = 0;
    this._synthetic = false;
    this._t = 0;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.75;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  subscribe(cb) {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  _notify() {
    for (const cb of this.subscribers) cb(this.level, this.mode);
  }

  _startLoop() {
    if (this.raf) return;
    const tick = () => {
      let target = 0;
      if (this._synthetic && this.mode !== 'idle') {
        // Envolvente sintética: varias sinusoides desfasadas = cadencia de habla
        this._t += 0.08;
        const s =
          0.5 +
          0.28 * Math.sin(this._t * 2.1) +
          0.16 * Math.sin(this._t * 5.3 + 1.1) +
          0.12 * Math.sin(this._t * 9.7 + 0.4);
        target = Math.min(1, Math.max(0, s));
      } else if (this.analyser) {
        this.analyser.getByteFrequencyData(this.freqData);
        let sum = 0;
        // Peso mayor a graves/medios (donde vive la voz)
        const n = Math.min(this.freqData.length, 48);
        for (let i = 0; i < n; i++) sum += this.freqData[i];
        const avg = sum / n / 255;
        target = Math.min(1, avg * 1.9);

        // Detectar analizador "mudo" (cross-origin) → activar sintético
        if (this.mode !== 'idle') {
          if (avg < 0.002) {
            if (++this._flatFrames > 12) this._synthetic = true;
          } else {
            this._flatFrames = 0;
          }
        }
      }

      // Suavizado (attack rápido, release lento) para un movimiento orgánico
      const k = target > this.level ? 0.45 : 0.12;
      this.level += (target - this.level) * k;
      if (this.level < 0.001) this.level = 0;

      this._notify();

      if (this.mode === 'idle' && this.level < 0.01) {
        this.raf = null;
        this.level = 0;
        this._notify();
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  // ---- HABLAR: reproduce TTS y lo enruta por el analizador ----
  speak(url, { onStart, onEnd, onError } = {}) {
    this.stopSpeak();
    this._synthetic = false;
    this._flatFrames = 0;
    try {
      this._ensureCtx();
      const audio = new Audio();
      audio.crossOrigin = 'anonymous'; // el backend permite CORS (*)
      audio.src = url;
      this.audioEl = audio;

      try {
        this.elSource = this.ctx.createMediaElementSource(audio);
        this.elSource.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      } catch (e) {
        // Si falla el ruteo, reproducimos directo + envolvente sintética
        this._synthetic = true;
      }

      audio.onplay = () => {
        this.mode = 'speaking';
        this._startLoop();
        onStart && onStart();
      };
      audio.onended = () => {
        this.mode = 'idle';
        onEnd && onEnd();
      };
      audio.onerror = () => {
        this.mode = 'idle';
        onError && onError();
      };
      audio.play().catch((err) => {
        this.mode = 'idle';
        onError && onError(err);
      });
      return audio;
    } catch (e) {
      this.mode = 'idle';
      onError && onError(e);
      return null;
    }
  }

  stopSpeak() {
    if (this.audioEl) {
      try { this.audioEl.pause(); } catch (e) {}
      this.audioEl.onplay = this.audioEl.onended = this.audioEl.onerror = null;
    }
    if (this.elSource) {
      try { this.elSource.disconnect(); } catch (e) {}
      this.elSource = null;
    }
    this.audioEl = null;
    if (this.mode === 'speaking') this.mode = 'idle';
  }

  // ---- ESCUCHAR: enruta el micrófono por el analizador ----
  listen(stream) {
    try {
      this._ensureCtx();
      this._synthetic = false;
      this._flatFrames = 0;
      this.micSource = this.ctx.createMediaStreamSource(stream);
      this.micSource.connect(this.analyser);
      // OJO: no conectamos al destination para no crear eco del micro
      this.mode = 'listening';
      this._startLoop();
    } catch (e) {
      this.mode = 'listening';
      this._synthetic = true;
      this._startLoop();
    }
  }

  stopListen() {
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (e) {}
      this.micSource = null;
    }
    if (this.mode === 'listening') this.mode = 'idle';
  }
}

export const orbisAudio = new OrbisAudioEngine();

// ---- Chimes sintetizados (feedback de UI) ----
export const playSystemSound = (type) => {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();

    if (type === 'start') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.15);
      osc2.frequency.setValueAtTime(261.63, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(392.0, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } else if (type === 'success') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, ctx.currentTime);
      osc.frequency.setValueAtTime(880.0, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {
    console.warn('AudioContext no disponible:', e);
  }
};

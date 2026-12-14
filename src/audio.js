export class ChapelAudioEngine {
  constructor() {
    this.ctx = null;

    // Independent soundscape channels
    this.candleOn = false;
    this.windOn = false;
    this.rainOn = false;
    this.chantOn = false;

    this.candleVol = 0.70;
    this.windVol = 0.60;
    this.rainVol = 0.55;
    this.chantVol = 0.58;

    this.crackleTimer = null;
    this.chantTimer = null;
    this.phraseIdx = 0;
    this.noteIdx = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.buildGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  anyActive() {
    return this.candleOn || this.windOn || this.rainOn || this.chantOn;
  }

  createStoneReverb(seconds = 4.8, decay = 2.35) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.58;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  buildGraph() {
    const ctx = this.ctx;
    this.reverb = this.createStoneReverb(4.8, 2.35);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.68;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(ctx.destination);

    // Shared pink noise buffer
    const noiseLen = ctx.sampleRate * 4;
    const pinkBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const pd = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < noiseLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      pd[i] = (b0 + b1 + b2 + w * 0.025) * 0.65;
    }

    // 1) Candle warmth & crackle bus
    this.candleBus = ctx.createGain();
    this.candleBus.gain.value = 0.0;
    this.candleBus.connect(ctx.destination);

    const candleSrc = ctx.createBufferSource();
    candleSrc.buffer = pinkBuf;
    candleSrc.loop = true;
    const candleFilter = ctx.createBiquadFilter();
    candleFilter.type = 'bandpass';
    candleFilter.frequency.value = 920;
    candleFilter.Q.value = 1.1;
    this.candleBedGain = ctx.createGain();
    this.candleBedGain.gain.value = 0.085;
    candleSrc.connect(candleFilter);
    candleFilter.connect(this.candleBedGain);
    this.candleBedGain.connect(this.candleBus);
    candleSrc.start();

    // 2) Wind / chapel draft bus
    this.windBus = ctx.createGain();
    this.windBus.gain.value = 0.0;
    this.windBus.connect(ctx.destination);

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 185;
    this.windFilter.Q.value = 2.6;
    this.windModGain = ctx.createGain();
    this.windModGain.gain.value = 0.28;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.14;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 60;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(this.windFilter.frequency);
    windLfo.start();

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windModGain);
    this.windModGain.connect(this.windBus);
    windSrc.start();

    // 3) Outdoor rain bus (low exterior rumble + leaded-glass pattering)
    this.rainBus = ctx.createGain();
    this.rainBus.gain.value = 0.0;
    this.rainBus.connect(ctx.destination);

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pinkBuf;
    rainSrc.loop = true;
    const rainLow = ctx.createBiquadFilter();
    rainLow.type = 'lowpass';
    rainLow.frequency.value = 520;
    const rainGlass = ctx.createBiquadFilter();
    rainGlass.type = 'bandpass';
    rainGlass.frequency.value = 2300;
    rainGlass.Q.value = 0.7;

    const rainMix = ctx.createGain();
    rainMix.gain.value = 0.36;
    rainSrc.connect(rainLow);
    rainSrc.connect(rainGlass);
    rainLow.connect(rainMix);
    rainGlass.connect(rainMix);
    rainMix.connect(this.rainBus);
    rainSrc.start();

    // 4) Upgraded Gregorian Chant (5-voice monastic choir, 3 vocal formants + aspirated breath + stone reverb)
    this.chantBus = ctx.createGain();
    this.chantBus.gain.value = 0.0;
    this.chantBus.connect(this.reverb);
    const dryChant = ctx.createGain();
    dryChant.gain.value = 0.18;
    this.chantBus.connect(dryChant);
    dryChant.connect(ctx.destination);

    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = 0.0001;

    // 3 parallel vocal tract formants (F1 chest, F2 vowel color, F3 warm choral presence)
    this.formant1 = ctx.createBiquadFilter();
    this.formant1.type = 'bandpass';
    this.formant1.frequency.value = 450;
    this.formant1.Q.value = 4.2;

    this.formant2 = ctx.createBiquadFilter();
    this.formant2.type = 'bandpass';
    this.formant2.frequency.value = 920;
    this.formant2.Q.value = 5.4;

    this.formant3 = ctx.createBiquadFilter();
    this.formant3.type = 'bandpass';
    this.formant3.frequency.value = 2350;
    this.formant3.Q.value = 7.0;

    const f1Gain = ctx.createGain(); f1Gain.gain.value = 0.95;
    const f2Gain = ctx.createGain(); f2Gain.gain.value = 0.58;
    const f3Gain = ctx.createGain(); f3Gain.gain.value = 0.16;

    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 2100;
    const chestHp = ctx.createBiquadFilter();
    chestHp.type = 'highpass';
    chestHp.frequency.value = 95;

    this.voiceMix = ctx.createGain();
    this.voiceMix.gain.value = 0.22;
    this.voiceMix.connect(this.formant1);
    this.voiceMix.connect(this.formant2);
    this.voiceMix.connect(this.formant3);
    this.formant1.connect(f1Gain); f1Gain.connect(warmLp);
    this.formant2.connect(f2Gain); f2Gain.connect(warmLp);
    this.formant3.connect(f3Gain); f3Gain.connect(warmLp);
    warmLp.connect(chestHp);
    chestHp.connect(this.voiceGain);
    this.voiceGain.connect(this.chantBus);

    // Subtle vocal breath aspiration layer (makes choir sound airy & human rather than electronic)
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = pinkBuf;
    breathSrc.loop = true;
    const breathBp = ctx.createBiquadFilter();
    breathBp.type = 'bandpass';
    breathBp.frequency.value = 1350;
    breathBp.Q.value = 1.6;
    const breathGain = ctx.createGain();
    breathGain.gain.value = 0.032;
    breathSrc.connect(breathBp);
    breathBp.connect(breathGain);
    breathGain.connect(this.voiceMix);
    breathSrc.start();

    // 5-voice monastic choir (4 baritone/tenor monks with organic individual vibrato + 1 soft lower-octave bass)
    const monkSpecs = [
      { mult: 1.0, detune: -9.5, vibRate: 4.1, vibHz: 1.1, gain: 0.26 },
      { mult: 1.0, detune: -3.2, vibRate: 4.5, vibHz: 1.3, gain: 0.28 },
      { mult: 1.0, detune:  3.6, vibRate: 4.9, vibHz: 1.2, gain: 0.28 },
      { mult: 1.0, detune:  9.8, vibRate: 4.3, vibHz: 1.0, gain: 0.24 },
      { mult: 0.5, detune: -2.0, vibRate: 3.7, vibHz: 0.6, gain: 0.17 }
    ];
    this.chantOscs = [];
    for (const m of monkSpecs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 146.83 * m.mult;
      osc.detune.value = m.detune;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = m.vibRate;
      const lfoG = ctx.createGain();
      lfoG.gain.value = m.vibHz;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      lfo.start();

      const subG = ctx.createGain();
      subG.gain.value = m.gain;
      osc.connect(subG);
      subG.connect(this.voiceMix);
      osc.start();
      this.chantOscs.push({ osc, mult: m.mult, baseDetune: m.detune });
    }

    // Soft modal Ison drone (D2)
    const ison = ctx.createOscillator();
    ison.type = 'triangle';
    ison.frequency.value = 73.42;
    const isonLp = ctx.createBiquadFilter();
    isonLp.type = 'lowpass';
    isonLp.frequency.value = 195;
    const isonGain = ctx.createGain();
    isonGain.gain.value = 0.052;
    ison.connect(isonLp);
    isonLp.connect(isonGain);
    isonGain.connect(this.chantBus);
    ison.start();

    // [freqHz, durMs, f1, f2, f3] — Authentic Mode I Dorian Latin vowel contours (A/E/O/U) with phrase breaths
    this.chantPhrases = [
      [[146.83, 1250, 420, 820, 2250], [174.61, 980, 560, 1080, 2400], [196.00, 1080, 490, 960, 2320], [220.00, 1650, 440, 860, 2280],
       [220.00, 900, 380, 760, 2200], [196.00, 960, 540, 1050, 2380], [174.61, 1020, 460, 900, 2300], [164.81, 980, 500, 990, 2340], [146.83, 2150, 390, 780, 2220], [0, 1800, 420, 840, 2250]],
      [[220.00, 1320, 480, 950, 2320], [261.63, 1040, 370, 760, 2220], [246.94, 960, 510, 1020, 2380], [220.00, 1280, 560, 1100, 2420],
       [196.00, 940, 450, 880, 2300], [220.00, 1480, 410, 820, 2260], [174.61, 960, 520, 1010, 2360], [196.00, 1060, 440, 870, 2280], [220.00, 1950, 390, 780, 2220], [0, 1950, 420, 840, 2250]],
      [[220.00, 1150, 530, 1040, 2380], [196.00, 940, 460, 910, 2300], [174.61, 1040, 420, 830, 2260], [196.00, 920, 510, 1000, 2360],
       [174.61, 980, 450, 880, 2290], [164.81, 1080, 490, 960, 2330], [146.83, 1220, 410, 820, 2240], [130.81, 980, 360, 740, 2180], [146.83, 2500, 390, 780, 2200], [0, 2200, 420, 840, 2250]]
    ];
  }

  // Synthesized resonant bronze Sanctus Bell routed through the stone chapel reverb
  ringBell() {
    this.ensureContext();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.32, now);
    master.connect(this.reverb);
    const dry = ctx.createGain();
    dry.gain.value = 0.28;
    master.connect(dry);
    dry.connect(ctx.destination);

    const fundamental = 523.25; // C5 bright chapel bronze bell
    const partials = [
      { ratio: 0.5,  amp: 0.35, decay: 4.2 },
      { ratio: 1.0,  amp: 0.70, decay: 3.6 },
      { ratio: 1.20, amp: 0.42, decay: 2.8 },
      { ratio: 2.0,  amp: 0.32, decay: 2.2 },
      { ratio: 2.76, amp: 0.18, decay: 1.5 },
      { ratio: 4.07, amp: 0.10, decay: 0.9 }
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * p.ratio, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp * 0.35, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    }
  }

  scheduleNextChantNote() {
    if (!this.ctx || !this.chantOn) return;
    const phrase = this.chantPhrases[this.phraseIdx % this.chantPhrases.length];
    const [freq, durMs, f1, f2, f3] = phrase[this.noteIdx];
    const now = this.ctx.currentTime;
    const durSec = durMs / 1000;

    if (freq > 0) {
      for (const v of this.chantOscs) {
        v.osc.frequency.cancelScheduledValues(now);
        // Subtle organic portamento & per-monk phrasing drift
        v.osc.frequency.setTargetAtTime(freq * v.mult, now, 0.075);
        v.osc.detune.setTargetAtTime(v.baseDetune + (Math.random() - 0.5) * 3.5, now, 0.25);
      }
      this.formant1.frequency.setTargetAtTime(f1, now, 0.18);
      this.formant2.frequency.setTargetAtTime(f2, now, 0.18);
      if (this.formant3) this.formant3.frequency.setTargetAtTime(f3 || 2300, now, 0.22);

      this.voiceGain.gain.cancelScheduledValues(now);
      this.voiceGain.gain.setTargetAtTime(0.46, now, 0.22);
      this.voiceGain.gain.setTargetAtTime(0.32, now + durSec * 0.68, 0.28);
    } else {
      this.voiceGain.gain.cancelScheduledValues(now);
      this.voiceGain.gain.setTargetAtTime(0.0001, now, 0.26);
    }

    this.noteIdx++;
    if (this.noteIdx >= phrase.length) {
      this.noteIdx = 0;
      this.phraseIdx++;
    }
    this.chantTimer = setTimeout(() => this.scheduleNextChantNote(), durMs);
  }

  triggerCrackle(anyLit) {
    if (!this.ctx || !this.candleOn || !anyLit) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 0.018 + Math.random() * 0.025;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.28));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1900;
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.value = (0.05 + Math.random() * 0.08) * this.candleVol;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.candleBus);
    src.start(now);
  }

  toggleCandle(anyLitFn) {
    this.ensureContext();
    this.candleOn = !this.candleOn;
    const now = this.ctx.currentTime;
    this.candleBus.gain.cancelScheduledValues(now);
    this.candleBus.gain.linearRampToValueAtTime(this.candleOn ? this.candleVol : 0.0, now + 0.45);

    if (this.candleOn && !this.crackleTimer) {
      this.crackleTimer = setInterval(() => {
        if (Math.random() < 0.45) this.triggerCrackle(anyLitFn());
      }, 640);
    } else if (!this.candleOn && this.crackleTimer) {
      clearInterval(this.crackleTimer);
      this.crackleTimer = null;
    }
  }

  toggleWind() {
    this.ensureContext();
    this.windOn = !this.windOn;
    const now = this.ctx.currentTime;
    this.windBus.gain.cancelScheduledValues(now);
    this.windBus.gain.linearRampToValueAtTime(this.windOn ? this.windVol : 0.0, now + 0.55);
  }

  toggleRain() {
    this.ensureContext();
    this.rainOn = !this.rainOn;
    const now = this.ctx.currentTime;
    this.rainBus.gain.cancelScheduledValues(now);
    this.rainBus.gain.linearRampToValueAtTime(this.rainOn ? this.rainVol : 0.0, now + 0.65);
  }

  toggleChant() {
    this.ensureContext();
    this.chantOn = !this.chantOn;
    const now = this.ctx.currentTime;
    this.chantBus.gain.cancelScheduledValues(now);
    this.chantBus.gain.linearRampToValueAtTime(this.chantOn ? this.chantVol * 0.78 : 0.0, now + 1.1);

    if (this.chantOn) {
      this.scheduleNextChantNote();
    } else {
      if (this.chantTimer) {
        clearTimeout(this.chantTimer);
        this.chantTimer = null;
      }
      this.voiceGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  playSnuffSound() {
    if (!this.ctx && !this.candleOn) return;
    this.ensureContext();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;
    const dur = 0.42;
    const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      // Soft breath puff envelope + gentle warm wick hiss
      const env = Math.sin(Math.min(1, t * 5.0) * Math.PI * 0.5) * Math.pow(1 - t, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16 * Math.max(0.4, this.candleVol), now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain || this.ctx.destination);
    noise.start(now);
  }

  updateDynamic(windVal, anyLit) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.candleBedGain) {
      this.candleBedGain.gain.setTargetAtTime(anyLit ? 0.085 : 0.0, now, 0.25);
    }
    if (this.candleOn && this.candleBus) {
      this.candleBus.gain.setTargetAtTime(this.candleVol, now, 0.12);
    }

    if (this.windModGain) {
      this.windModGain.gain.setTargetAtTime(0.10 + windVal * 0.30, now, 0.25);
    }
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime(145 + windVal * 155, now, 0.30);
    }
    if (this.windOn && this.windBus) {
      this.windBus.gain.setTargetAtTime(this.windVol, now, 0.12);
    }

    if (this.rainOn && this.rainBus) {
      this.rainBus.gain.setTargetAtTime(this.rainVol, now, 0.15);
    }

    if (this.chantOn && this.chantBus) {
      this.chantBus.gain.setTargetAtTime(this.chantVol * 0.78, now, 0.18);
    }
  }
}

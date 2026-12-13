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

    // 4) Gregorian Chant (Mode I Dorian unison male choir formant synthesis)
    this.chantBus = ctx.createGain();
    this.chantBus.gain.value = 0.0;
    this.chantBus.connect(this.reverb);
    const dryChant = ctx.createGain();
    dryChant.gain.value = 0.24;
    this.chantBus.connect(dryChant);
    dryChant.connect(ctx.destination);

    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = 0.0001;

    this.formant1 = ctx.createBiquadFilter();
    this.formant1.type = 'bandpass';
    this.formant1.frequency.value = 480;
    this.formant1.Q.value = 3.8;

    this.formant2 = ctx.createBiquadFilter();
    this.formant2.type = 'bandpass';
    this.formant2.frequency.value = 980;
    this.formant2.Q.value = 4.6;

    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 1850;

    this.voiceMix = ctx.createGain();
    this.voiceMix.gain.value = 0.24;
    this.voiceMix.connect(this.formant1);
    this.voiceMix.connect(this.formant2);
    this.formant1.connect(warmLp);
    this.formant2.connect(warmLp);
    warmLp.connect(this.voiceGain);
    this.voiceGain.connect(this.chantBus);

    const vibLfo = ctx.createOscillator();
    vibLfo.frequency.value = 4.6;
    const vibDepth = ctx.createGain();
    vibDepth.gain.value = 1.4;
    vibLfo.connect(vibDepth);
    vibLfo.start();

    this.chantOscs = [];
    for (const detuneCents of [-5.5, 0.0, 5.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 146.83;
      osc.detune.value = detuneCents;
      vibDepth.connect(osc.frequency);
      const subGain = ctx.createGain();
      subGain.gain.value = 0.34;
      osc.connect(subGain);
      subGain.connect(this.voiceMix);
      osc.start();
      this.chantOscs.push(osc);
    }

    const ison = ctx.createOscillator();
    ison.type = 'triangle';
    ison.frequency.value = 73.42;
    const isonLp = ctx.createBiquadFilter();
    isonLp.type = 'lowpass';
    isonLp.frequency.value = 220;
    const isonGain = ctx.createGain();
    isonGain.gain.value = 0.065;
    ison.connect(isonLp);
    isonLp.connect(isonGain);
    isonGain.connect(this.chantBus);
    ison.start();

    this.chantPhrases = [
      [[146.83, 1050, 440, 880], [174.61, 880, 520, 1020], [196.00, 960, 560, 1080], [220.00, 1450, 460, 920],
       [220.00, 820, 420, 840], [196.00, 860, 520, 990], [174.61, 900, 460, 900], [164.81, 880, 480, 940], [146.83, 1850, 400, 800], [0, 1500, 420, 840]],
      [[220.00, 1180, 480, 960], [261.63, 940, 410, 860], [246.94, 880, 500, 1040], [220.00, 1100, 540, 1080],
       [196.00, 860, 460, 900], [220.00, 1300, 430, 860], [174.61, 880, 500, 980], [196.00, 940, 450, 880], [220.00, 1650, 410, 820], [0, 1650, 420, 840]],
      [[220.00, 1020, 520, 1020], [196.00, 860, 470, 920], [174.61, 920, 440, 860], [196.00, 840, 510, 990],
       [174.61, 880, 450, 890], [164.81, 960, 490, 960], [146.83, 1080, 420, 840], [130.81, 860, 390, 780], [146.83, 2200, 400, 800], [0, 1900, 420, 840]]
    ];
  }

  scheduleNextChantNote() {
    if (!this.ctx || !this.chantOn) return;
    const phrase = this.chantPhrases[this.phraseIdx % this.chantPhrases.length];
    const [freq, durMs, f1, f2] = phrase[this.noteIdx];
    const now = this.ctx.currentTime;
    const durSec = durMs / 1000;

    if (freq > 0) {
      for (const osc of this.chantOscs) {
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setTargetAtTime(freq, now, 0.055);
      }
      this.formant1.frequency.setTargetAtTime(f1, now, 0.14);
      this.formant2.frequency.setTargetAtTime(f2, now, 0.14);

      this.voiceGain.gain.cancelScheduledValues(now);
      this.voiceGain.gain.setTargetAtTime(0.46, now, 0.18);
      this.voiceGain.gain.setTargetAtTime(0.36, now + durSec * 0.65, 0.25);
    } else {
      this.voiceGain.gain.cancelScheduledValues(now);
      this.voiceGain.gain.setTargetAtTime(0.0001, now, 0.22);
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

// Music is one 16 second loop. Horn, engine and effects are made live so they follow the driving.
export class Sound {
  constructor() {
    this.muted = false;
  }
  /** Must be called from a tap: phones only allow sound after one. */
  async start() {
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp).connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = 0.5;
    this.music.connect(this.out);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = n;
    // engine: the two-stroke putter is a low buzz chopped by a slower wobble
    const o = c.createOscillator(),
      chop = c.createOscillator(),
      amt = c.createGain(),
      lp = c.createBiquadFilter(),
      g = c.createGain(),
      vol = c.createGain();
    o.type = 'sawtooth';
    chop.type = 'square';
    amt.gain.value = 0.5;
    g.gain.value = 0.5;
    vol.gain.value = 0;
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    chop.connect(amt).connect(g.gain);
    o.connect(lp).connect(g).connect(vol).connect(this.out);
    o.start();
    chop.start();
    this.engine = { o, chop, vol };
    c.resume();
    try {
      const b = await (await fetch('audio/groove.wav')).arrayBuffer();
      const buf = await new Promise((ok, no) => c.decodeAudioData(b, ok, no));
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(this.music);
      s.start();
    } catch (e) {
      console.warn('Music did not load', e);
    }
  }
  mute(on) {
    this.muted = on;
    if (this.ctx) this.out.gain.value = on ? 0 : 1;
  }
  pause() {
    this.ctx?.suspend();
  }
  resume() {
    this.ctx?.resume();
  }
  drive(v, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      e = this.engine;
    e.o.frequency.setTargetAtTime(52 + v * 3.4, t, 0.08);
    e.chop.frequency.setTargetAtTime(13 + v * 0.8, t, 0.08);
    e.vol.gain.setTargetAtTime(running ? 0.1 : 0, t, 0.1);
  }
  tone(freq, at, len, vol, type = 'sine', to = freq) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  hiss(at, len, vol, lo, hi) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime + at;
    s.buffer = this.noiseBuf;
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(lo, t);
    f.frequency.exponentialRampToValueAtTime(hi, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + len * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out);
    s.start(t);
    s.stop(t + len);
  }
  horn(full) {
    for (const at of full ? [0, 0.17] : [0])
      for (const f of [392, 494]) this.tone(f, at, full ? 0.15 : 0.07, full ? 0.16 : 0.08, 'square');
  }
  coin() {
    this.tone(1318, 0, 0.07, 0.07);
    this.tone(1760, 0.05, 0.16, 0.07);
  }
  shave(combo) {
    this.hiss(0, 0.32, 0.45, 500, 2600);
    this.tone(520 * 2 ** (Math.min(combo, 12) / 12), 0.05, 0.22, 0.12, 'triangle');
  }
  crash() {
    this.tone(150, 0, 0.35, 0.6, 'sine', 45);
    this.hiss(0, 0.3, 0.9, 1800, 300);
  }
  bell() {
    for (const [f, v] of [
      [880, 0.18],
      [1769, 0.1],
      [2429, 0.05],
    ])
      this.tone(f, 0, 1.6, v);
  }
  paid() {
    [62, 65, 69, 74].forEach((n, i) => this.tone(440 * 2 ** ((n - 57) / 12), i * 0.09, 0.32, 0.13, 'triangle'));
  }
  sad() {
    this.tone(330, 0, 0.25, 0.14, 'triangle', 294);
    this.tone(262, 0.22, 0.5, 0.14, 'triangle', 196);
  }
  over() {
    [57, 55, 53, 50].forEach((n, i) => this.tone(440 * 2 ** ((n - 57) / 12), i * 0.2, 0.4, 0.16, 'sawtooth'));
  }
}

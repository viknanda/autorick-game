// Music is one 16 second loop. Horn, engine and effects are made live so they follow the driving.
export class Sound {
  constructor() {
    this.muted = false;
    this.wanted = false; // should anything be playing right now?
    this.loop = fetch('audio/groove.wav').then((r) => r.arrayBuffer());
    this.loop.catch(() => {}); // reported in start()
  }
  /**
   * iPhones treat live sound like a ringtone, so the silent switch mutes it. Asking for "playback",
   * or keeping an ordinary (here: silent) audio file playing, makes it count as media, like a video.
   */
  asMedia() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {
      /* older phones: the silent file below does the job */
    }
    if (!this.keeper) {
      this.keeper = new Audio('audio/silence.wav');
      this.keeper.loop = true;
      this.keeper.setAttribute('playsinline', '');
    }
    if (this.keeper.paused) this.keeper.play().catch((e) => console.warn('Silent track refused', e.name));
  }
  /** Phones can stop sound after a call or an app switch and only a tap brings it back, so every tap calls this. */
  wake() {
    if (!this.ctx || !this.wanted || this.muted) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.keeper?.paused) this.asMedia();
  }
  /** For the pause card, so a silent phone can tell us why. */
  status() {
    if (!this.ctx) return 'sound not available';
    if (this.muted) return 'sound off';
    if (this.wanted ? this.ctx.state !== 'running' : this.blocked) return 'sound blocked by the phone';
    return this.playing ? 'sound on' : 'sound on, music missing';
  }
  /** Must be called from a tap: phones only allow sound after one. */
  async start() {
    this.wanted = true;
    if (!this.muted) this.asMedia();
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp).connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = 0.7;
    // Phone speakers play almost nothing below 300 Hz, so trade some bass for the tune.
    const low = c.createBiquadFilter(),
      high = c.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 200;
    low.gain.value = -7;
    high.type = 'highshelf';
    high.frequency.value = 420;
    high.gain.value = 9;
    this.music.connect(low).connect(high).connect(this.out);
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
    lp.frequency.value = 1100;
    chop.connect(amt).connect(g.gain);
    o.connect(lp).connect(g).connect(vol).connect(this.out);
    o.start();
    chop.start();
    // rain: a constant hiss whose volume follows the weather
    const r = c.createBufferSource(),
      rf = c.createBiquadFilter();
    r.buffer = n;
    r.loop = true;
    rf.type = 'bandpass';
    rf.frequency.value = 2600;
    rf.Q.value = 0.35;
    this.wetness = c.createGain();
    this.wetness.gain.value = 0;
    r.connect(rf).connect(this.wetness).connect(this.out);
    r.start();
    this.engine = { o, chop, vol, lp };
    c.resume();
    try {
      const b = await this.loop;
      const buf = await new Promise((ok, no) => c.decodeAudioData(b, ok, no));
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(this.music);
      s.start();
      this.playing = true;
    } catch (e) {
      console.warn('Music did not load', e);
    }
  }
  mute(on) {
    this.muted = on;
    if (!this.ctx) return;
    this.out.gain.value = on ? 0 : 1;
    if (on) this.keeper?.pause();
  }
  pause() {
    if (this.wanted) this.blocked = this.ctx?.state !== 'running';
    this.wanted = false;
    this.ctx?.suspend();
    this.keeper?.pause();
  }
  resume() {
    this.wanted = true;
    this.wake();
  }
  drive(v, running, gas) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      e = this.engine;
    e.o.frequency.setTargetAtTime((gas ? 64 : 52) + v * 3.4, t, 0.08);
    e.chop.frequency.setTargetAtTime(13 + v * 0.8, t, 0.08);
    e.vol.gain.setTargetAtTime(running ? (gas ? 0.2 : 0.12) : 0, t, 0.1);
    e.lp.frequency.setTargetAtTime(gas ? 1900 : 1100, t, 0.12);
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
      for (const f of [392, 494]) this.tone(f, at, full ? 0.15 : 0.07, full ? 0.24 : 0.12, 'square');
  }
  coin() {
    this.tone(1318, 0, 0.07, 0.07);
    this.tone(1760, 0.05, 0.16, 0.07);
  }
  shave(combo) {
    this.hiss(0, 0.32, 0.45, 500, 2600);
    this.tone(520 * 2 ** (Math.min(combo, 12) / 12), 0.05, 0.22, 0.12, 'triangle');
  }
  rain(r) {
    this.wetness?.gain.setTargetAtTime(r * 0.13, this.ctx.currentTime, 0.4);
  }
  thunder() {
    this.hiss(0, 0.25, 0.5, 900, 300);
    this.hiss(0.12, 2.2, 0.8, 260, 90);
    this.tone(70, 0.1, 1.6, 0.35, 'sine', 38);
  }
  splash() {
    this.hiss(0, 0.45, 0.6, 900, 3200);
  }
  ready() {
    [74, 78, 81].forEach((n, i) => this.tone(440 * 2 ** ((n - 57) / 12), i * 0.07, 0.25, 0.12, 'triangle'));
  }
  turbo() {
    this.hiss(0, 0.35, 0.5, 2600, 700); // the slurp
    this.tone(110, 0.25, 0.9, 0.22, 'sawtooth', 520);
    this.hiss(0.3, 1.2, 0.6, 400, 3000);
  }
  toss() {
    this.tone(240, 0, 0.5, 0.3, 'triangle', 900);
    this.hiss(0, 0.2, 0.7, 1200, 400);
  }
  rev() {
    this.hiss(0, 0.5, 0.3, 300, 1500);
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

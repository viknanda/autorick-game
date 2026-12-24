// The phone as a pedal: tip the top away from you to speed up, towards you to ease off and brake.
// Measured from however the phone was held when the ride began, so it works sitting or lying down.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DEAD = 6, // degrees either way that just cruise
  FULL = 18, // full throttle
  STOP = 14; // brake
const RAD = Math.PI / 180;

/** How steeply the screen stands, in degrees: 0 lying flat on a table, 90 upright. */
export function pitch(beta, gamma, turned = 0) {
  const b = beta * RAD,
    g = gamma * RAD,
    a = turned * RAD;
  // which way is up, as the phone sees it; then how much of that points up the screen
  const up = -Math.cos(b) * Math.sin(g) * Math.sin(a) + Math.sin(b) * Math.cos(a);
  return Math.atan2(up, Math.cos(b) * Math.cos(g)) / RAD;
}

export class Tilt {
  constructor() {
    this.state = 'none'; // none: cannot be used here; ask: the page must ask first; ready: only the browser asks; on
    this.lean = 0; // degrees, forwards is positive
    this.from = null;
    this.gas = this.brake = false;
    this.hear = (e) => this.heard(e);
  }
  /** Find out whether this phone, and the place the page is shown in, allow it. */
  async look() {
    if (!window.DeviceOrientationEvent || !matchMedia('(pointer: coarse)').matches) return;
    if (!window.claude?.use) return (this.state = window === parent ? 'ready' : 'none');
    try {
      this.page = await claude.use('permissions');
      const s = await this.page?.state('motion');
      this.state = s === 'granted' ? 'ready' : s === 'prompt' ? 'ask' : 'none';
    } catch {
      this.state = 'none';
    }
  }
  /** Call from a tap. True once readings arrive. claude.ai reloads the page after a yes. */
  async start() {
    if (this.state === 'on') return true;
    try {
      if (this.state === 'ask') {
        const r = await this.page.request(['motion']);
        if (r?.motion !== 'granted') return this.off();
        this.state = 'ready';
      }
      if (this.state !== 'ready') return false;
      const ask = window.DeviceOrientationEvent.requestPermission;
      if (ask && (await ask.call(window.DeviceOrientationEvent)) !== 'granted') return this.off();
    } catch {
      return this.off();
    }
    this.now = null;
    addEventListener('deviceorientation', this.hear);
    for (let i = 0; i < 12 && this.now == null; i++) await new Promise((r) => setTimeout(r, 100));
    if (this.now == null) return this.off();
    this.state = 'on';
    this.centre();
    return true;
  }
  /** Stop listening. keep: it could be turned on again. */
  off(keep = false) {
    removeEventListener('deviceorientation', this.hear);
    this.state = keep ? 'ready' : 'none';
    this.gas = this.brake = false;
    this.lean = 0;
    return false;
  }
  /** However the phone is held right now is cruising. */
  centre() {
    this.from = null;
    this.gas = this.brake = false;
    this.lean = 0;
  }
  heard(e) {
    if (e.beta == null || e.gamma == null) return;
    const turned = screen.orientation?.angle ?? window.orientation ?? 0;
    if (turned !== this.turned) {
      this.turned = turned;
      this.now = null;
      this.centre();
    }
    const p = pitch(e.beta, e.gamma, turned),
      wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
    this.now = this.now == null ? p : this.now + wrap(p - this.now) * 0.35;
    this.from ??= this.now;
    this.lean = wrap(this.from - this.now);
    // a little stickiness, so that a shaky hand does not flicker between two states
    this.gas = this.lean > (this.gas ? DEAD - 2 : DEAD);
    this.brake = this.lean < -(this.brake ? STOP - 4 : STOP);
  }
  /** Throttle, 0 to 1. */
  get push() {
    return this.gas ? clamp((this.lean - DEAD + 4) / (FULL - DEAD + 4), 0.25, 1) : 0;
  }
  /** Foot coming off the pedal, 0 to 1. */
  get ease() {
    return clamp((-this.lean - DEAD) / (STOP - DEAD), 0, 1);
  }
}

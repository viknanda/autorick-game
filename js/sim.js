// The rules of the game, with no graphics in here. Everything moves in metres per second,
// so it plays the same on a 60 Hz and a 120 Hz screen.
import { cityById } from './cities.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export const LANES = [-3.5, 0, 3.5];
const EDGE = 4.55; // how far the rickshaw may move from the centre line
export const PLAYER = { hw: 0.68, hl: 1.35 };
export const ZONE = { half: 7, x: -1.5 }; // passenger stops: length either side, and how far left
// A plain rickshaw. The garage can improve any of these.
const KIT = { lives: 3, go: 10, pull: 1, grip: 0, recharge: 2.2, reach: 30, turbo: 5, chai: 1, tips: 1, patience: 1 };
const COMBO_TIME = 5;
const SPAWN = 165;
const WEATHER_LOOP = 3300; // metres from one sunset to the next
export const MONSOON_START = 1250; // where in that loop the "monsoon night" start begins

// big: ignores the horn. want: cruising speed.
export const KINDS = {
  taxi: { hw: 0.86, hl: 1.98, want: 7.5 },
  car: { hw: 0.86, hl: 1.98, want: 8 },
  auto: { hw: 0.72, hl: 1.4, want: 7.5 },
  scooter: { hw: 0.36, hl: 0.9, want: 9 },
  cycle: { hw: 0.55, hl: 1.25, want: 4.5 },
  bus: { hw: 1.17, hl: 4.2, want: 6.5, big: true },
  truck: { hw: 1.12, hl: 3.25, want: 6, big: true },
  tram: { hw: 1.15, hl: 6.9, want: 6.5, big: true },
  cow: { hw: 0.62, hl: 1.2, want: 0 },
};

export class Sim {
  constructor(emit = () => {}, random = Math.random, weather = 0, kit = {}, city = cityById('mumbai')) {
    this.city = city;
    this.rules = city.rules;
    this.kit = { ...KIT, ...kit };
    this.weather = weather; // how far into the weather loop this shift starts
    this.emit = emit;
    this.rand = random;
    this.t = 0;
    this.s = 0;
    this.x = 0;
    this.vx = 0;
    this.v = 11;
    this.tx = 0;
    this.braking = false;
    this.gas = false;
    this.push = 1; // how far the throttle is open while gas is on
    this.ease = 0; // 1: foot off the pedal, rolling slowly
    this.chai = 0; // how full the glass is
    this.turbo = 0; // seconds of chai turbo left
    this.skid = 0; // seconds of sliding after a puddle
    this.lives = this.kit.lives;
    this.money = 0;
    this.horn = 1;
    this.combo = 0;
    this.comboT = 0;
    this.safe = 0; // seconds of invulnerability left
    this.hold = 0; // seconds parked while someone gets in or out
    this.over = false;
    this.cars = [];
    this.coins = [];
    this.puddles = [];
    this.nextPuddle = 40;
    this.stop = null;
    this.rider = null;
    this.nextStop = 95;
    this.nextCow = 330;
    this.nextCoins = 25;
    this.lastRow = { s: 30 };
    this.id = 0;
    this.queue = [];
    this.stats = { fares: 0, shaves: 0, best: 0, parted: 0, blessings: 0, turbos: 0 };
    while (this.lastRow.s < SPAWN) this.spawnRow(this.lastRow.s + 34 + this.rand() * 10);
  }
  get hard() {
    return clamp(this.s / 3200);
  }
  get cruise() {
    return 17 + 7 * this.hard + this.rules.cruise;
  }
  /** Speed we are heading for: full throttle adds about 35 km/h. */
  get target() {
    return this.cruise + (this.turbo > 0 ? 22 : this.gas ? this.kit.go * this.push : -this.cruise * 0.55 * this.ease);
  }
  // The sun sets, the monsoon rolls in, the rain passes and it is evening again.
  get night() {
    const q = (this.s + this.weather) % WEATHER_LOOP;
    return ss(750, 1050, q) * (1 - ss(2650, 3000, q));
  }
  get rain() {
    return this.rules.fog ? 0 : this.wild;
  }
  get fog() {
    return this.rules.fog ? this.wild : 0;
  }
  /** How bad the weather is, whatever kind this city gets. */
  get wild() {
    const q = (this.s + this.weather) % WEATHER_LOOP;
    return ss(950, 1150, q) * (1 - ss(2350, 2600, q));
  }
  get racing() {
    return (this.gas || this.turbo > 0) && !this.braking && this.v > this.cruise + 3;
  }
  pick(a) {
    return a[Math.floor(this.rand() * a.length)];
  }
  earn(n) {
    this.money += n;
  }

  fill(n) {
    if (this.turbo > 0 || this.chai >= 1) return;
    this.chai = Math.min(1, this.chai + n * this.kit.chai);
    if (this.chai >= 1) this.emit('chaiReady');
  }

  // ---------- filling the road ahead
  add(kind, lane, s) {
    const k = KINDS[kind],
      big = k.big || kind === 'cow',
      x = lane + (big ? 0 : (this.rand() - 0.5) * 0.7);
    const c = {
      id: this.id++,
      kind,
      ...k,
      s,
      x,
      toX: x,
      vx: 0,
      want: k.want * (0.93 + this.rand() * 0.14),
      boost: 0,
      near: 9,
      passed: false,
      hit: false,
      look: this.rand(),
    };
    c.v = c.want;
    this.cars.push(c);
    return c;
  }
  spawnRow(s) {
    const alone = (c) => this.cars.some((o) => o !== c && !o.fly && (o.kind === 'tram' ? c.big : c.kind === 'tram' && o.big) && Math.abs(o.s - c.s) < 45);
    if (this.s > 60 && this.rand() < this.rules.trams) {
      // a tram has the middle lane to itself, with nothing big beside it, so there is always a way past
      const c = this.add('tram', 0, s + 7);
      c.x = c.toX = 0;
      if (this.cars.some((o) => o !== c && this.blocks(c, o, 6)) || alone(c)) this.cars.pop();
      else return (this.lastRow = c);
    }
    const n = this.rand() < 0.35 + 0.4 * this.hard ? 2 : 1,
      lanes = [0, 1, 2].sort(() => this.rand() - 0.5).slice(0, n);
    let row = null;
    for (const l of lanes) {
      const big = l !== 1 && this.s > 150 && this.rand() < this.rules.bigShare,
        kind = big ? this.pick(this.rules.big) : this.pick(this.rules.mix);
      const c = this.add(kind, LANES[l], s + this.rand() * 5);
      if (this.cars.some((o) => o !== c && this.blocks(c, o, 5)) || alone(c)) this.cars.pop();
      else row = c;
    }
    this.lastRow = row || { s };
  }
  blocks(a, b, gap) {
    return !a.fly && !b.fly && Math.abs(a.s - b.s) < a.hl + b.hl + gap && Math.abs(a.x - b.x) < a.hw + b.hw + 0.3;
  }
  spawnCoins(s) {
    const lane = this.pick(LANES),
      to = this.rand() < 0.5 ? lane : this.pick(LANES);
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      this.coins.push({ id: this.id++, s: s + i * 3.2, x: lane + (to - lane) * u * u * (3 - 2 * u), got: false });
    }
  }
  spawn() {
    const gap = (33 - 14 * this.hard) * this.rules.gap + 4 * this.wild; // wet and foggy roads need a little more room
    if (this.s + SPAWN - this.lastRow.s > gap) this.spawnRow(this.s + SPAWN + this.rand() * 6);
    if (this.s > this.nextCoins - 120) {
      this.spawnCoins(this.nextCoins);
      this.nextCoins += 60 + this.rand() * 50;
    }
    if (this.s > this.nextPuddle - SPAWN + 20) {
      // decided where the puddle will lie, so the road is already wet when you get there
      const q = (this.nextPuddle + this.weather) % WEATHER_LOOP;
      if (!this.rules.fog && q > 1080 && q < 2550) this.puddles.push({ id: this.id++, s: this.nextPuddle, x: this.pick(LANES) + (this.rand() - 0.5), hw: 1.15, hl: 1.7, hit: false });
      this.nextPuddle += 45 + this.rand() * 50;
    }
    if (this.s > this.nextCow - SPAWN) {
      const s = this.nextCow;
      if (!this.stop || Math.abs(this.stop.s - s) > 45) this.add('cow', this.rand() < 0.5 || this.rules.trams ? 3.1 : 0.2, s);
      this.nextCow += (420 + this.rand() * 200) / this.rules.cows;
    }
    if (!this.stop && !this.rider && this.s > this.nextStop - 150) {
      if (!this.queue.length) {
        this.queue = this.city.riders.map((_, i) => i).sort(() => this.rand() - 0.5);
        if (!this.stats.fares) this.queue.push(0); // the first ride is always the same friendly one
      }
      this.stop = { type: 'pickup', s: Math.max(this.nextStop, this.s + 125), who: this.city.riders[this.queue.pop()] };
      this.emit('waiting', this.stop);
    }
  }

  // ---------- what the driver does
  sip() {
    if (this.over || this.turbo > 0 || this.hold > 0) return;
    if (this.chai < 1) return this.emit('notYet');
    this.turbo = this.kit.turbo;
    this.stats.turbos++;
    this.emit('turbo');
    this.feel('turbo');
  }
  honk() {
    if (this.over) return;
    if (this.horn < 1) return this.emit('toot');
    this.horn = 0;
    let moved = 0,
      grumpy = false,
      cow = false,
      tram = false;
    for (const c of this.cars) {
      const ds = c.s - this.s;
      if (c.fly || ds < 0 || ds > this.kit.reach + c.hl || Math.abs(c.x - this.x) > c.hw + PLAYER.hw + 0.9) continue;
      if (c.kind === 'cow') cow = true;
      else if (c.big) {
        grumpy = true;
        if (c.kind === 'tram') tram = true;
        else c.toX = Math.sign(c.x) * 4.05; // a bus only shuffles over a little
      } else if (this.yieldTo(c)) moved++;
    }
    this.emit('horn', { moved, grumpy, tram, cow });
    if (moved) {
      this.stats.parted += moved;
      this.earn(5 * moved);
      this.fill(0.05 * moved);
      this.emit('parted', { n: moved, cash: 5 * moved });
    }
    this.feel('horn');
  }
  /** Ask a small vehicle to get out of the way: sideways if there is room, otherwise forwards. */
  yieldTo(c) {
    const options = (c.kind === 'scooter' ? [-4.5, -3.5, 0, 3.5, 4.5] : LANES)
      .filter((x) => Math.abs(x - c.x) > 1.2 && Math.abs(x - c.x) < 4.6)
      .filter((x) => Math.abs(x - this.x) > c.hw + PLAYER.hw + 0.35)
      .filter((x) => !this.cars.some((o) => o !== c && (this.blocks({ ...c, x }, o, 2) || this.blocks({ ...c, x }, { ...o, x: o.toX }, 2))))
      .sort((a, b) => Math.abs(a - c.x) - Math.abs(b - c.x));
    if (options.length) {
      c.toX = options[0];
      return true;
    }
    c.boost = 2.4;
    return true;
  }
  feel(what) {
    const r = this.rider;
    if (!r) return;
    const d = r.who.likes[what] || 0;
    if (!d) return;
    r.mood = clamp(r.mood + d);
    this.emit('mood', { what, up: d > 0 });
  }

  // ---------- one frame
  update(dt) {
    if (this.over) return;
    const n = Math.max(1, Math.ceil(dt * 90));
    for (let i = 0; i < n && !this.over; i++) this.step(dt / n);
    this.spawn();
    this.cars = this.cars.filter((c) => c.s > this.s - (c.fly ? 0 : 28) && c.s < this.s + 260);
    this.coins = this.coins.filter((c) => !c.got && c.s > this.s - 8);
    this.puddles = this.puddles.filter((p) => p.s > this.s - 12);
  }
  step(h) {
    this.t += h;
    this.horn = Math.min(1, this.horn + h / this.kit.recharge);
    this.safe = Math.max(0, this.safe - h);
    this.skid = Math.max(0, this.skid - h);
    if (this.turbo > 0) {
      this.turbo -= h;
      this.chai = clamp(this.turbo / this.kit.turbo);
      if (this.turbo <= 0) {
        this.turbo = 0;
        this.safe = Math.max(this.safe, 1.2); // a moment to find a gap again
        this.emit('turboEnd');
      }
    }
    if (this.combo && (this.comboT -= h) <= 0) {
      this.combo = 0;
      this.emit('comboEnd');
    }
    this.drive(h);
    for (const c of this.cars) this.traffic(c, h);
    for (const c of this.cars) if (!c.fly) this.contact(c);
    for (const p of this.puddles)
      if (!p.hit && Math.abs(p.s - this.s) < p.hl + 0.5 && Math.abs(p.x - this.x) < p.hw + 0.4 && this.v > 6) {
        p.hit = true;
        if (!this.turbo) this.skid = 0.7 - 0.5 * this.kit.grip;
        this.emit('splash', p);
        this.feel('splash');
      }
    const reach = this.turbo > 0 ? 6 : 1.05; // chai turbo pulls coins in from the whole road
    for (const c of this.coins)
      if (!c.got && Math.abs(c.s - this.s) < 1.3 && Math.abs(c.x - this.x) < reach) {
        c.got = true;
        this.earn(2);
        this.fill(0.01);
        this.emit('coin', c);
      }
    this.service(h);
  }
  drive(h) {
    if (this.hold > 0) {
      this.hold -= h;
      this.v = 0;
    } else if (this.braking) {
      let a = 15 - 3 * this.rain * (1 - 0.8 * this.kit.grip);
      const st = this.stop,
        d = st ? st.s - this.s : -1;
      // Holding the brake near a passenger eases you to a stop right beside them.
      if (d > 0.5 && d < Math.max(48, this.v * 2) && this.x < -1.5) a = clamp((this.v * this.v) / (2 * d), 2.4, 28);
      const blocked = this.cars.some(
        (c) => !c.fly && c.s > this.s && c.s - this.s - c.hl < this.v * 0.9 + 3 && Math.abs(c.x - this.x) < c.hw + 0.7,
      );
      if (blocked) a = Math.max(a, 15 - 3 * this.rain * (1 - 0.8 * this.kit.grip));
      this.v = Math.max(0, this.v - a * h);
      // Stopped a little short? Roll up to them, so holding the brake always works.
      if (d > ZONE.half - 2 && d < 40 && this.x < ZONE.x && this.v < 4 && !blocked) this.v = Math.min(4, this.v + (a + 5) * h);
    } else this.v += (this.target - this.v) * damp(this.v > this.target ? 1.5 : this.turbo > 0 ? 2.2 : this.gas ? 1.3 * this.kit.pull : 0.9, h);
    this.s += this.v * h;
    const grip = clamp(this.v / 6),
      want = clamp((clamp(this.tx, -EDGE, EDGE) - this.x) * 9, -11, 11) * grip;
    this.vx += (want - this.vx) * damp(this.skid > 0 ? 2.2 : 16 - 7 * this.rain * (1 - 0.8 * this.kit.grip), h);
    this.x = clamp(this.x + this.vx * h, -EDGE, EDGE);
  }
  traffic(c, h) {
    if (c.kind === 'cow') return;
    if (c.fly) {
      const f = c.fly;
      f.vy -= 14 * h;
      f.y = Math.max(0, f.y + f.vy * h);
      if (f.y === 0 && f.vy < 0) f.vy *= -0.35;
      f.turn += f.spin * h;
      c.x += f.vx * h;
      c.s += c.v * h;
      return;
    }
    c.boost = Math.max(0, c.boost - h);
    let want = c.want + (c.boost ? 9 : 0),
      cowAhead = false;
    const lead = (o, v) => {
      const gap = o.s - c.s - o.hl - c.hl;
      if (o.s <= c.s || gap > 26 || Math.abs(o.x - c.x) > o.hw + c.hw + 0.15) return;
      if (o.kind === 'cow') cowAhead = true;
      want = Math.min(want, Math.max(0, v + (gap - 2.5) * 0.9));
    };
    for (const o of this.cars) if (o !== c && !o.fly) lead(o, o.v);
    lead({ s: this.s, x: this.x, ...PLAYER }, this.v);
    if (cowAhead && Math.abs(c.toX - c.x) < 0.1 && !c.big) this.yieldTo(c);
    c.v += clamp(want - c.v, -16 * h, 6 * h);
    c.s += c.v * h;
    const pull = clamp((c.toX - c.x) * 4, -5.5, 5.5);
    c.vx += (pull - c.vx) * damp(9, h);
    c.x += c.vx * h * clamp(c.v / 3);
  }
  contact(c) {
    const ds = c.s - this.s,
      dx = c.x - this.x,
      long = c.hl + PLAYER.hl,
      wide = c.hw + PLAYER.hw;
    if (Math.abs(ds) < long) {
      const gap = Math.abs(dx) - wide;
      c.near = Math.min(c.near, gap);
      if (gap < -0.06 && Math.abs(ds) < long - 0.12) this.crash(c, ds, dx, long, wide);
    } else if (ds < 0 && !c.passed) {
      c.passed = true;
      if (c.hit) return;
      if (c.kind === 'cow') {
        if (c.near < 1.7) this.blessing(c);
      } else if (c.near < 0.8 && this.v - c.v > 2.5) this.shave(c);
    }
  }
  /** Chai turbo: whatever is in the way goes flying (and lands safely, off screen). */
  toss(c) {
    const dir = Math.sign(c.x - this.x) || (this.rand() < 0.5 ? -1 : 1),
      heavy = c.big ? 0.6 : 1;
    c.fly = { vx: dir * 9 * heavy, vy: 8.5 * heavy, y: 0, turn: 0, spin: dir * -4.5 * heavy };
    c.v = this.v * (c.big ? 1 : 1.12) + 2; // thrown forward, so you see it go
    c.passed = true;
    this.earn(10);
    this.emit('toss', { cash: 10, car: c });
  }
  shave(c) {
    const super_ = c.near < 0.3;
    this.fill(super_ ? 0.2 : 0.14);
    this.combo++;
    this.comboT = COMBO_TIME;
    this.stats.shaves++;
    this.stats.best = Math.max(this.stats.best, this.combo);
    const racing = this.racing, // flat out pays double
      cash = Math.round((super_ ? 10 : 5) * Math.min(this.combo, 10) * (racing ? 2 : 1) * this.rules.shaves);
    this.earn(cash);
    this.emit('shave', { cash, combo: this.combo, super: super_, racing, side: Math.sign(c.x - this.x) });
    this.feel('shave');
  }
  blessing(c) {
    this.stats.blessings++;
    const healed = this.lives < this.kit.lives;
    if (healed) this.lives++;
    this.earn(25);
    this.emit('blessing', { healed, car: c });
  }
  crash(c, ds, dx, long, wide) {
    const calm = this.turbo > 0; // no damage in turbo, but even chai stops for a cow
    if (calm && c.kind !== 'cow') return this.toss(c);
    const side = wide - Math.abs(dx) < 0.45,
      behind = ds < 0;
    if (side) {
      // sideswipe: slide apart
      const push = (wide - Math.abs(dx) + 0.05) * (dx > 0 ? -1 : 1);
      this.x = clamp(this.x + push, -EDGE, EDGE);
      this.vx = push * 6;
      this.tx = clamp(this.x + push * 2, -EDGE, EDGE);
      if (c.kind !== 'cow' && !c.big) c.toX = clamp(c.x - push * 1.5, -4.2, 4.2);
      if (this.safe <= 0) this.v *= 0.8;
    } else if (behind) {
      // someone rolled into us: their problem, no damage
      c.s = this.s - long;
      c.v = Math.min(c.v, this.v);
      return;
    } else {
      this.s = c.s - long;
      this.v = c.kind === 'cow' ? 0 : Math.min(this.v * 0.35, c.v * 0.5);
      if (!c.big && c.kind !== 'cow') c.boost = 1.2;
      if (c.kind === 'cow' && this.x) this.tx = this.x - Math.sign(dx || 1) * 2.4;
    }
    c.hit = true;
    if (calm) {
      this.turbo = this.chai = 0;
      this.safe = 2;
      return this.emit('cowStop');
    }
    if (this.safe > 0) return;
    this.safe = 2;
    this.lives--;
    this.combo = 0;
    this.emit('crash', { kind: c.kind, side, dir: Math.sign(dx) || 1 });
    this.feel('crash');
    if (this.lives <= 0) {
      this.over = true;
      this.emit('over');
    }
  }

  // ---------- passengers
  service(h) {
    const r = this.rider,
      st = this.stop;
    if (r) {
      const was = r.time;
      r.time -= h;
      if (was > 0 && r.time <= 0) {
        r.mood = Math.min(r.mood, 0.25);
        this.emit('late', r);
      }
      if (was > 12 && r.time <= 12) this.emit('hurry', r);
    }
    if (!st) return;
    const d = st.s - this.s;
    if (Math.abs(d) < ZONE.half && this.x < ZONE.x && this.v < 0.8) {
      this.hold = 0.95;
      if (st.type === 'pickup') this.board(st);
      else this.dropOff(st);
    } else if (d < -ZONE.half) {
      if (st.type === 'pickup') {
        this.stop = null;
        this.nextStop = this.s + 150;
        this.emit('missed', st);
      } else {
        st.s = this.s + 130;
        r.mood = clamp(r.mood - 0.15);
        this.emit('missedDrop', r);
      }
    }
  }
  board(st) {
    const dist = 330 + this.rand() * 220 + 120 * this.hard,
      who = st.who;
    this.rider = {
      who,
      mood: 0.65,
      dist,
      time: (dist / (this.cruise * 0.78) + 7) * who.patience * this.kit.patience,
      fare: Math.round((40 + dist * 0.12) * who.pays * (1 + 0.5 * this.wild)),
      wild: this.wild > 0.5,
    };
    this.rider.total = this.rider.time;
    this.stop = { type: 'drop', s: this.s + dist, who };
    this.emit('board', this.rider);
  }
  dropOff() {
    const r = this.rider,
      onTime = r.time > 0,
      tip = onTime ? Math.round(this.kit.tips * r.fare * r.mood * (0.4 + (0.9 * r.time) / r.total)) : 0,
      stars = Math.max(1, Math.round(1 + r.mood * 4 - (onTime ? 0 : 1)));
    this.earn(r.fare + tip);
    this.stats.fares++;
    this.fill(0.25);
    this.rider = null;
    this.stop = null;
    this.nextStop = this.s + 170 + this.rand() * 60;
    this.emit('paid', { who: r.who, fare: r.fare, tip, stars, onTime });
  }
}

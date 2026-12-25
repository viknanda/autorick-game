// Ties it together: loading, touch controls, the on-screen display and the frame loop.
import { Stage } from './stage.js';
import { barsLayout } from './bars.js';
import { Sim, ZONE, MONSOON_START } from './sim.js';
import { Sound } from './sound.js';
import { LOOKS } from './looks.js';
import { CITIES, cityById } from './cities.js';
import { Tilt } from './tilt.js';
import { drawPhone, demo } from './phone.js';
import { drawArch } from './arch.js';
import { Garage, RIDES, PAINTS, UPGRADES, account } from './garage.js';

window.loading = true;
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem('autorick2-' + k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('autorick2-' + k, JSON.stringify(v));
    } catch {
      /* private browsing: just don't remember */
    }
  },
};

const sound = new Sound();
// Players from before the garage opened start with the money from their best shift.
const garage = new Garage(store.get('garage') || { cash: store.get('best') || 0 }, (s) => store.set('garage', s));
const tilt = new Tilt();
const desk = matchMedia('(hover: hover) and (pointer: fine)').matches; // a computer: keys, not thumbs
// Two ways to drive. sides: hold a side to turn, and tip the phone for speed.
// pedals: the left thumb slides to steer, and the right one has Go and Brake.
let way = store.get('way') === 'pedals' && !desk ? 'pedals' : 'sides';
const tipping = () => way === 'sides' && tilt.state === 'on'; // is the phone itself the pedal?
// how to brake, in words, for whichever controls are in use
const how = {
  get brake() {
    if (desk) return 'hold the down arrow';
    return way === 'pedals' ? 'hold Brake' : tipping() ? 'tip the phone back' : 'hold both sides';
  },
};
let kerb = false; // close enough to a passenger stop to brake for it
let stage,
  sim,
  city = cityById(store.get('city')),
  mode = 'load', // load, menu, run, pause, over
  level = 0;

// ---------- loading
async function fonts() {
  const sets = [
    ['Baloo', 'baloo-latin', 'U+0000-00FF,U+2000-206F,U+2605'],
    ['Baloo', 'baloo-latin-ext', 'U+0100-02AF,U+20A0-20C0'],
    ['Baloo', 'baloo-devanagari', 'U+0900-097F'],
    // each city's own script, for its shop signs
    ['Baloo', 'baloo-kannada', 'U+0C80-0CF3'],
    ['Baloo', 'baloo-tamil', 'U+0B82-0BFA'],
    ['Baloo', 'baloo-bengali', 'U+0980-09FE'],
    // the start screen
    ['Shrikhand', 'shrikhand-latin', 'U+0000-00FF,U+2000-206F'],
    ['Rozha', 'rozha-latin', 'U+0000-00FF,U+2000-206F'],
    ['Rozha', 'rozha-rupee', 'U+20B9'],
    ['Eczar', 'eczar-latin', 'U+0000-00FF,U+2000-206F'],
    ['Eczar', 'eczar-rupee', 'U+20B9'],
    ['Names', 'names-devanagari', 'U+0900-097F'],
    ['Names', 'names-kannada', 'U+0C80-0CF3'],
    ['Names', 'names-tamil', 'U+0B82-0BFA'],
    ['Names', 'names-bengali', 'U+0980-09FE'],
    ['Bungee', 'bungee-latin', 'U+0000-00FF,U+2000-206F'],
    ['Bungee', 'bungee-latin-ext', 'U+0100-02AF,U+20A0-20C0'],
  ];
  await Promise.all(
    sets.map(async ([name, file, unicodeRange]) => {
      try {
        const data = await (await fetch(`fonts/${file}.woff2`)).arrayBuffer();
        document.fonts.add(await new FontFace(name, data, { unicodeRange, weight: { Baloo: '800', Eczar: '600' }[name] || '400' }).load());
      } catch (e) {
        console.warn('Font did not load', file, e); // system font stands in
      }
    }),
  );
}
const paint = () => new Promise((r) => (document.hidden ? setTimeout(r) : requestAnimationFrame(() => setTimeout(r))));
async function boot() {
  const step = async (s) => {
    $('go').textContent = s + '…';
    await paint();
  };
  await step('Loading');
  await fonts();
  stage = new Stage($('view'));
  bank(store.get('pending')); // a shift that was cut short by closing the page
  const now = wearing();
  tilt.look();
  await stage.build(step, now.ride.id, now.paint, city.id);
  account(garage, (saved) => {
    garage.load(saved);
    store.set('garage', garage.s);
    if (mode === 'menu') toMenu();
    if (mode === 'garage') openGarage();
  });
  stage.onThunder = () => setTimeout(() => sound.thunder(), 700);
  fit();
  window.addEventListener('resize', fit);
  toMenu();
  await lights(step);
  window.ready = true;
  requestAnimationFrame(frame);
}
async function lights(step) {
  await step('Switching on the lamps');
  stage.warmUp(sim);
  stage.render(sim, 0.016, 'menu');
  $('go').disabled = false;
  $('go').textContent = 'Start driving';
}
/** Drive to another city. Tapping a second one while the first is still loading goes there next. */
let wanted = null;
async function travel(to) {
  wanted = to;
  signpost(to);
  if (mode !== 'menu' || to === city) return;
  mode = 'load';
  $('shop').disabled = $('go').disabled = true;
  const step = async (s) => {
    $('go').textContent = `${s} in ${wanted.name}…`;
    await paint();
  };
  while (city !== wanted) {
    city = wanted;
    await stage.visit(city.id, step);
  }
  store.set('city', city.id);
  toMenu();
  await lights(step);
  $('shop').disabled = false;
  if (wanted !== city) travel(wanted);
}
function fit() {
  if (stage) stage.bars.pedals = way === 'pedals';
  stage?.resize(window.innerWidth, window.innerHeight, level);
  layBars();
  frameMenu();
}
/** Lay the touch areas over the handlebar. They reach well past what is drawn, out to the screen's edges. */
function layBars() {
  const pedals = way === 'pedals',
    L = barsLayout(innerWidth, innerHeight, pedals),
    side = Math.min(innerWidth / 2, L.half + 40) + 30, // spare, for when the bar is turned
    inner = L.half - L.grip - 34,
    top = L.flat ? 44 : 52;
  const put = (id, x, y, w, h) => Object.assign($(id).style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  $('bars').style.top = innerHeight - L.up + 'px';
  put('left', -side, -top, side - inner, top + L.up + 100);
  put('right', inner, -top, side - inner, top + L.up + 100);
  const y = L.flat ? 68 : 82;
  const bulb = L.gripX + L.grip / 2 - 36; // how far out the horn is
  put('horn', pedals ? bulb - 44 : -bulb - 44, -y - 42, pedals ? 88 : 96, 82);
  if (pedals) put('chai', L.flat ? bulb - 124 : Math.max(18, bulb - 122), -y - 38, 70, 70);
  else put('chai', L.gripX - 24, -y - 38, 70, 70);
  for (const id of ['brake', 'steer']) $(id).hidden = !pedals;
  // the words on the grips, and what they say to a screen reader
  for (const [id, word, name] of pedals ? [['left', 'Steer', 'Slide to steer'], ['right', 'Go', 'Go']] : [['left', 'Left', 'Turn left'], ['right', 'Right', 'Turn right']]) {
    $(id).querySelector('b').textContent = word;
    $(id).querySelector('svg').style.display = pedals ? 'none' : '';
    $(id).setAttribute('aria-label', name);
  }
  if (pedals) {
    // the steering strip is the road, from kerb to kerb: its knob is where the rickshaw is heading
    const long = Math.min(L.half - 40, L.flat ? 176 : 210);
    put('steer', 8 - L.half + (L.flat ? 6 : 0), -y - 25, long, 50);
    put('brake', L.gripX - L.grip / 2 - 4, L.brake - 28, L.grip + 8, 60);
    slide = { px: long - 54, line: innerHeight - L.up + L.brake / 2 };
    $('thumb').style.setProperty('--sx', -L.gripX + 'px');
    $('thumb').style.setProperty('--gx', L.gripX + 'px');
    $('thumb').style.setProperty('--by', L.brake + 'px');
  }
  // words sit on the grips, not in the middle of the larger touch areas
  for (const [id, x] of [['left', side - L.gripX], ['right', L.gripX - inner]]) Object.assign($(id).firstElementChild.style, { left: x + 'px', top: top + 'px' });
  $('horn').lastElementChild.style.left = $('horn').firstElementChild.style.left = '44px';
  const pad = (side - L.gripX - L.grip / 2 - 6) | 0;
  const over = (side - inner - pad - L.grip - 12) | 0;
  $('left').style.setProperty('--ring', `10px ${over}px ${L.up + 72}px ${pad}px`);
  $('right').style.setProperty('--ring', `10px ${pad}px ${L.up + 72}px ${over}px`);
  $('pedal').style.setProperty('--under', L.dial + (L.flat ? 0 : 9) + 'px');
}
/** Fit the palace arch to the space the start screen leaves, and point the camera through it. */
function frameMenu() {
  const m = $('menu').getBoundingClientRect(),
    b = $('window').getBoundingClientRect();
  if (!b.width || !b.height) return; // the menu is not showing
  drawArch($('arch'), m.width, m.height, { x0: b.left, x1: b.right, top: b.top, foot: b.bottom });
  if (stage) stage.opening = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.width, h: b.height };
}
new ResizeObserver(frameMenu).observe($('window'));
// nimbu-mirchi: the lemon and chillies every driver hangs up for luck
const charm = `<svg viewBox="0 0 25 54"><path d="M12.5 0V52" stroke="#fff3d6" stroke-width="1.5"/><path d="M12 10C5 10 2 15 3 21C6 20 10 16 12 10Z" fill="#46b84a"/><path d="M13 16C20 16 23 21 22 27C19 26 15 22 13 16Z" fill="#2f9a3c"/><path d="M12 24C5 24 2 29 3 35C6 34 10 30 12 24Z" fill="#46b84a"/><ellipse cx="12.5" cy="42" rx="8.5" ry="9" fill="#ffe14d"/><ellipse cx="9.5" cy="39" rx="2.2" ry="3" fill="#fff8c4"/></svg>`;

// ---------- words on screen
function pop(big, small = '', cls = '') {
  const p = document.createElement('div');
  p.className = 'pop ' + cls;
  p.textContent = big;
  if (small) {
    const s = document.createElement('small');
    s.textContent = small;
    p.append(s);
  }
  $('pops').replaceChildren(p);
  setTimeout(() => p.remove(), 1200);
}
let lineT = 0,
  tipT = 0;
function say(text, secs = 2.6) {
  $('line').textContent = text;
  lineT = secs;
}
function tip(text, secs = 4) {
  $('tip').textContent = text;
  $('tip').hidden = false;
  tipT = secs;
}
function lives() {
  if ($('lives').children.length !== sim.kit.lives) $('lives').innerHTML = charm.repeat(sim.kit.lives);
  [...$('lives').children].forEach((e, i) => e.classList.toggle('gone', i >= sim.lives));
}
const learnt = store.get('learnt') || {};
function teach(key, text, secs) {
  if (learnt[key]) return;
  learnt[key] = 1;
  store.set('learnt', learnt);
  tip(text, secs);
}

const any = (a) => a[(Math.random() * a.length) | 0];
const on = {
  coin: () => sound.coin(),
  toot: () => sound.horn(false),
  horn({ moved, grumpy, tram, cow }) {
    sound.horn(true);
    stage.honk();
    if (moved) {
      learnt.horn = 1;
      return;
    }
    if (cow) pop('Moo.', 'She has the right of way', 'holy');
    else if (grumpy) pop('POM POM!', tram ? 'Trams move for nobody' : 'Buses do not care', '');
    else pop('POM POM!');
  },
  chaiReady() {
    sound.ready();
    if (!learnt.turbo) teach('turbo', `Your chai is ready! ${desk ? 'Press E' : 'Tap the glass'} for turbo`, 5);
    else pop('Chai ready!', desk ? 'Press E' : 'Tap the glass', 'good');
  },
  notYet: () => tip('Close shaves, coins and fares fill the glass', 2),
  turbo() {
    learnt.turbo = 1;
    store.set('learnt', learnt);
    tipT = 0;
    sound.turbo();
    pop('Chai turbo!', 'Nothing can stop you', 'cool');
  },
  turboEnd: () => sound.sad(),
  toss({ cash }) {
    sound.toss();
    stage.shake = 0.5;
    pop(any(city.words.toss), `+₹${cash}`, 'cool');
  },
  cowStop() {
    sound.bell();
    pop('Chai spilled!', 'Even turbo stops for Gau Mata', 'holy');
  },
  splash(p) {
    sound.splash();
    stage.splash(p.x, p.s);
    pop('Chhapak!', sim.turbo > 0 ? '' : 'Slippery!', 'cool');
  },
  parted: ({ n, cash }) => pop('POM POM!', `${n > 1 ? 'Traffic parted' : 'Side please'}  +₹${cash}`, 'good'),
  shave({ cash, combo, super: s, racing }) {
    sound.shave(combo);
    pop(s ? city.words.near : city.words.shaves[combo % city.words.shaves.length], `+₹${cash}${racing ? ', double for speed' : ''}`, s ? 'cool' : '');
    if (sim.rider?.who.likes.shave) say(sim.rider.who.say.shave || '');
  },
  mood({ what, up }) {
    const m = $('mood');
    m.classList.remove('up', 'down');
    void m.getBoundingClientRect();
    m.classList.add(up ? 'up' : 'down');
    const w = sim.rider?.who.say[what];
    if (w) say(w);
  },
  crash({ kind }) {
    sound.crash();
    stage.crash();
    lives();
    pop(kind === 'cow' ? 'Sorry, Gau Mata!' : any(city.words.crash), 'Lost a lucky charm', 'bad');
  },
  blessing({ healed, car }) {
    sound.bell();
    lives();
    stage.burst({ x: car.x, y: 1.6, z: -car.s }, 45);
    pop("Gau Mata's blessing", healed ? '+₹25 and a lucky charm back' : '+₹25', 'holy');
  },
  waiting(st) {
    $('callface').src = stage.faces[st.who.id];
    $('callname').textContent = st.who.name;
  },
  missed: () => {
    sound.sad();
    pop('Missed them!', 'Another passenger is ahead', 'bad');
  },
  board(r) {
    sound.bell();
    stage.startRide(r.who, r.at ?? sim.s);
    $('face').src = stage.faces[r.who.id];
    $('dest').textContent = r.who.to;
    say(r.who.hint, 5);
    pop(r.who.to, `${rupees(r.fare)} plus tip${r.wild ? (city.rules.fog ? ', fog rate' : ', rain rate') : ''}`, 'good');
  },
  hurry(r) {
    say(r.who.say.hurry, 4);
  },
  late(r) {
    sound.sad();
    say(r.who.say.late, 5);
    pop('Too late!', 'No tip now, but still a fare', 'bad');
  },
  missedDrop() {
    sound.sad();
    pop('You passed it!', 'Stop at the next green bay', 'bad');
  },
  paid({ who, fare, tip: t, stars }) {
    sound.paid();
    stage.endRide(who);
    stage.burst({ x: -4, y: 1.2, z: -sim.s }, 40);
    pop('★'.repeat(stars) + '☆'.repeat(5 - stars), `${rupees(fare)} fare  +  ${rupees(t)} tip`, 'good');
    bubble(who.say.paid, 3);
  },
  over() {
    sound.over();
    tipT = 0;
    mode = 'over';
    setTimeout(results, 1300);
  },
};

// speech bubble over whoever is on the pavement
let speech = null;
function bubble(text, secs, s = sim.s) {
  speech = { t: secs, s };
  $('bubble').textContent = text;
}
function hud(dt) {
  const r = sim.rider,
    st = sim.stop;
  if ((tipT -= dt) <= 0) $('tip').hidden = true;
  const m = rupees(sim.money);
  if ($('money').textContent !== m) {
    $('money').textContent = m;
    $('money').classList.remove('up');
    void $('money').offsetWidth;
    $('money').classList.add('up');
  }
  if (way === 'pedals') $('knob').style.transform = `translateX(${((sim.tx / WIDE) * slide.px) / 2}px)`;
  $('kmh').textContent = Math.round(sim.v * 3.6);
  $('bars').style.transform = `rotate(${stage.lock.toFixed(3)}rad)`;
  $('chai').classList.toggle('full', sim.chai >= 1 && !sim.turbo);
  $('chai').classList.toggle('hot', sim.turbo > 0);
  $('tea').setAttribute('y', 60 - 48 * sim.chai);
  $('horn').classList.toggle('full', sim.horn >= 1);
  $('charge').style.strokeDashoffset = 100 - sim.horn * 100;
  $('combo').hidden = sim.combo < 2;
  if (sim.combo > 1) {
    $('combo').firstChild.textContent = 'x' + sim.combo;
    $('combo').lastChild.style.transform = `scaleX(${clamp(sim.comboT / 5)})`;
  }
  $('ride').hidden = !r || !!lesson;
  const away = st ? st.s - sim.s : 999;
  if (r) {
    $('dist').textContent = away > 0 ? Math.ceil(away / 5) * 5 + ' m' : 'Here!';
    $('time').style.transform = `scaleX(${clamp(r.time / r.total)})`;
    $('time').className = r.time / r.total < 0.3 ? 'low' : '';
    if ((lineT -= dt) <= 0) $('line').textContent = r.who.hint;
    const c = (r.mood - 0.45) * 16;
    $('mood').lastChild.setAttribute('d', `M12 ${27 - c / 3}Q20 ${27 + c} 28 ${27 - c / 3}`);
  }
  $('call').hidden = !(st && st.type === 'pickup');
  if (st && st.type === 'pickup')
    $('calltext').textContent = away > Math.max(40, sim.v * 1.9) ? `Waiting on the left, ${Math.ceil(away / 10) * 10} m` : `Pull in left and ${how.brake}`;
  const close = (kerb = !!st && away < Math.max(40, sim.v * 1.9) && away > -ZONE.half && sim.hold <= 0);
  for (const id of ['left', 'right']) $(id).classList.toggle('call', close && !sim.braking && way === 'sides' && !tipping() && sim.x < 0.5);
  $('brake').classList.toggle('call', close && !sim.braking && sim.x < 0.5);
  const p = $('pedal'),
    [word, look] = sim.braking ? ['Braking', 'stop'] : sim.turbo > 0 ? ['Chai turbo!', 'go'] : sim.gas ? [sim.v < sim.target - 1.5 ? 'Speeding up' : 'Full speed', 'go'] : sim.ease > 0.05 ? ['Easing off', 'ease'] : ['Cruising', ''];
  p.textContent = close && !sim.braking && tipping() ? 'Tip back' : word;
  p.className = close && !sim.braking ? 'want' : look;
  if (st && away < Math.max(60, sim.v * 3) && away > 0) {
    if (st.type === 'pickup') teach('pickup', `Move to the left lane, then ${how.brake}`, 5);
    else teach('drop', 'Green bay: stop there to drop them off', 5);
  }
  if (close && sim.v < 0.5 && sim.x >= ZONE.x) tip(way === 'pedals' ? 'Too far from the kerb. Let go of Brake and slide left' : 'Too far from the kerb. Stop braking and turn left', 0.6);

  // bubble follows its person through the curve of the road
  const b = $('bubble');
  if (speech && (speech.t -= dt) <= 0) speech = null;
  const hail = st && st.type === 'pickup' && away < 75 && away > -5,
    at = speech ? speech.s : hail ? st.s : null;
  if (hail && !speech) b.textContent = st.who.hail;
  b.hidden = at == null;
  if (at != null) {
    const p = stage.screen(-6.2, 2.45, at),
      box = $('hud').getBoundingClientRect(),
      x = clamp(p.x - box.left - 30, 8, box.width - 228);
    b.hidden = p.behind;
    b.style.transform = `translate(${x}px, ${Math.max(p.y - box.top - b.offsetHeight - 14, $('tip').hidden ? 190 : 242)}px)`;
  }
}

// ---------- screens
let monsoon = !!store.get('monsoon');
const weather = () => (monsoon ? MONSOON_START : 0);
function pickWeather(on) {
  monsoon = on;
  store.set('monsoon', on);
  $('sunset').setAttribute('aria-pressed', !on);
  $('monsoon').setAttribute('aria-pressed', on);
  if (sim) sim.weather = weather() - (mode === 'menu' ? sim.s : 0); // the menu drives on but keeps its weather
}
$('sunset').onclick = () => pickWeather(false);
$('monsoon').onclick = () => pickWeather(true);
const best = () => store.get('best' + (city.id === 'mumbai' ? '' : '-' + city.id)) || 0;
const setBest = (money) => store.set('best' + (city.id === 'mumbai' ? '' : '-' + city.id), money);
/** Show which city is chosen, before it has loaded. */
function signpost(c) {
  $('city').textContent = c.name;
  $('own').lang = c.own[0];
  $('own').textContent = c.own[1];
  $('twist').textContent = c.twist;
  $('monsoon').textContent = c.nights;
  for (const b of $('cities').children) b.setAttribute('aria-pressed', b.dataset.city === c.id);
}
$('cities').replaceChildren(
  ...CITIES.map((c) => {
    const b = document.createElement('button');
    b.textContent = c.name;
    b.dataset.city = c.id;
    b.onclick = () => travel(c);
    return b;
  }),
);
signpost(city);
function toMenu() {
  mode = 'menu';
  hush();
  signpost(city);
  sim = new Sim(undefined, undefined, 0, undefined, city);
  sim.s = LOOKS[city.id].menu; // wait beside something worth looking at
  sim.cars = [];
  sim.coins = [];
  stage.reset();
  pickWeather(monsoon);
  $('menu').hidden = false;
  $('hud').hidden = $('bars').hidden = $('ask').hidden = $('level').hidden = $('pick').hidden = $('card').hidden = $('garage').hidden = true;
  frameMenu();
  sound.play('title');
  dress();
  $('wallet').textContent = rupees(garage.s.cash);
  const b = best();
  $('best').textContent = b ? `Best shift in ${city.name} ${rupees(b)}` : '';
}
function start() {
  sound.start('groove');
  sim = new Sim((e, d) => on[e]?.(d), undefined, weather(), garage.kit(), city);
  dress();
  stage.reset();
  speech = null;
  tipT = 0;
  kerb = false;
  touches.clear();
  $('pops').replaceChildren();
  $('menu').hidden = $('ask').hidden = $('pick').hidden = $('card').hidden = $('garage').hidden = true;
  $('hud').hidden = $('bars').hidden = false;
  lives();
  mode = 'run';
  perf.start();
  lesson = null;
  learn();
}
function card(title, sub, stats, button) {
  $('title').textContent = title;
  $('sub').textContent = sub;
  $('stats').replaceChildren(
    ...stats.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]),
  );
  $('again').textContent = button;
  $('mute').textContent = sound.muted ? 'Turn sound on' : 'Turn sound off';
  $('controls').hidden = desk;
  $('relevel').hidden = !tipping() || mode !== 'pause';
  $('quit').textContent = mode === 'pause' ? 'End this shift' : 'Back to the start';
  $('perf').textContent = [perf.text(), sound.status()].filter(Boolean).join(', ');
  $('tuneup').hidden = mode === 'pause';
  $('card').hidden = false;
}
function pause() {
  if (mode !== 'run') return;
  mode = 'pause';
  store.set('pending', sim.money);
  release();
  sound.pause();
  card('Chai break', 'The meter is waiting for you.', [['Earned so far', rupees(sim.money)]], 'Keep driving');
}
function results() {
  if (mode !== 'over') return;
  const old = best(),
    record = sim.money > old;
  if (record) setBest(sim.money);
  bank(sim.money);
  const s = sim.stats;
  card(
    record ? 'New best shift!' : 'Shift over',
    record ? 'Chai is on you tonight.' : `Out of lucky charms. Your best in ${city.name} is ${rupees(old)}.`,
    [
      ['Earned', rupees(sim.money)],
      ['In your wallet', rupees(garage.s.cash)],
      ['Passengers delivered', s.fares],
      ['Close shaves', s.shaves],
      ['Chai turbos', s.turbos],
      ['Best combo', 'x' + s.best],
      ['Distance', (sim.s / 1000).toFixed(1) + ' km'],
    ],
    'Drive again',
  );
}
let then = start; // what to do once the questions are answered
/** Get the controls ready, asking about tilt first if this phone can do it and the player has not said. */
async function ready(next) {
  then = next;
  if (way === 'pedals' || tilt.state === 'none' || tilt.state === 'on' || store.get('tilt') === 'off') return setLevel(then);
  // a page that has just been opened may only listen after a tap, so a player who said yes is not asked again here
  if (store.get('tilt') === 'on' && tilt.state === 'ready') {
    await tilt.start();
    return setLevel(then);
  }
  sound.wake();
  sheet('ask');
  const stop = demo($('show'), POSES, (word) => {
    $('does').textContent = word;
    $('does').className = /forward/.test(word) ? 'go' : /back/.test(word) ? 'stop' : '';
  });
  new MutationObserver((_, me) => $('ask').hidden && (stop(), me.disconnect())).observe($('ask'), { attributeFilter: ['hidden'] });
}
/** Put one of the questions before a ride on top of the start screen. */
function sheet(id) {
  $('garage').hidden = $('card').hidden = $('ask').hidden = $('pick').hidden = $('level').hidden = true;
  if (mode !== 'pause') $('menu').hidden = false;
  $(id).hidden = false;
}
// degrees forward, seconds, and what the rickshaw does
const POSES = [
  [0, 1.3, 'Level: cruise'],
  [22, 2, 'Tip forward: faster'],
  [0, 1.1, 'Level: cruise'],
  [-20, 2, 'Tip back: slow, then brake'],
];
/** Let the player set which way of holding the phone is level, unless that is known already. */
function setLevel(then) {
  if (!tipping() || tilt.levelled) return then();
  sheet('level');
  const wide = innerWidth > innerHeight;
  drawPhone($('way-fwd'), 26, 48, wide);
  drawPhone($('way-back'), 68, 48, wide);
  const watch = () => {
    if ($('level').hidden) return;
    requestAnimationFrame(watch);
    drawPhone($('live'), tilt.now, null, wide);
    $('hold').textContent =
      tilt.now < 15 ? 'Lift the top a little, so there is room to tip it forward.' : tilt.now > 78 ? 'Lean it back a little, so there is room to tip it back.' : 'Hold the phone the way you like to play, then tap the button.';
  };
  watch();
  $('set').onclick = () => {
    tilt.level();
    $('level').hidden = true;
    then();
  };
}
$('yes').onclick = async () => {
  store.set('tilt', 'on'); // before asking, because claude.ai reloads the page after a yes
  $('yes').disabled = true;
  await tilt.start();
  $('yes').disabled = false;
  setLevel(then);
};
$('no').onclick = () => {
  store.set('tilt', 'off');
  then();
};
$('pedals').onclick = async () => {
  if (tilt.state === 'on') {
    tilt.off(true);
    store.set('tilt', 'off');
  } else {
    store.set('tilt', 'on');
    await tilt.start();
  }
  ways();
};
$('practise').onclick = () => {
  delete learnt[lessonKey()];
  $('drive-on').onclick();
};
$('go').onclick = () => ready(start);
$('pause').onclick = pause;
$('again').onclick = () => {
  if (mode !== 'pause') return ready(start);
  ready(() => {
    $('ask').hidden = $('card').hidden = $('pick').hidden = true;
    learn();
    sound.resume();
    perf.gap();
    mode = 'run';
  });
};
$('relevel').onclick = () => {
  tilt.centre();
  $('again').onclick();
};
$('mute').onclick = () => {
  sound.mute(!sound.muted);
  sound.wake();
  $('mute').textContent = sound.muted ? 'Turn sound on' : 'Turn sound off';
  tuneButton();
};
// Phones only allow sound after a tap, so the first tap anywhere on the start screen brings the music in.
const waiting = () => (mode === 'menu' || mode === 'load' || mode === 'garage') && !sound.ctx;
$('menu').onclick = (e) => {
  if (waiting()) sound.start('title');
  else if (e.target.closest('#tune')) {
    sound.mute(!sound.muted);
    sound.wake();
  }
  tuneButton();
};
function tuneButton() {
  const on = !!sound.ctx && !sound.muted;
  $('tune').classList.toggle('on', on);
  $('tune').setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
}
/** The controls card: opened from the start screen, the chai break or the end of a shift. */
function ways() {
  for (const b of $('ways').children) b.setAttribute('aria-pressed', b.dataset.way === way);
  // unless the player said no, tilt will be asked for before the ride
  const tips = tilt.state !== 'none' && store.get('tilt') !== 'off';
  $('way-sides').textContent = tips ? 'Hold left or right to turn. Tip the phone for speed and brake.' : 'Hold left or right to turn. Speeds up by itself. Hold both to brake.';
  $('pedals').hidden = way !== 'sides' || tilt.state === 'none';
  $('pedals').textContent = tips ? 'Turn tilt off' : 'Turn tilt on';
  $('drive-on').textContent = mode === 'pause' ? 'Keep driving' : 'Start driving';
}
function choose(to) {
  if (to === way) return;
  way = to;
  store.set('way', way);
  release();
  fit();
  ways();
}
for (const b of $('ways').children) b.onclick = () => choose(b.dataset.way);
let from = 'card'; // which screen the controls card covers
$('help').onclick = () => {
  from = 'menu';
  sheet('pick');
  ways();
};
$('controls').onclick = () => {
  from = 'card';
  sheet('pick');
  ways();
};
$('unpick').onclick = () => {
  $('pick').hidden = true;
  $(from).hidden = false;
  $('relevel').hidden = !tipping() || mode !== 'pause';
};
$('drive-on').onclick = () => $('again').onclick();
if (desk) {
  $('help').textContent = $('pick').querySelector('h2').textContent = 'How to play';
  $('ways').hidden = true;
  $('how-horn').innerHTML = '<b>Space</b> honks: small vehicles move over.';
  $('how-chai').innerHTML = '<b>E</b> is chai turbo, when the glass is full.';
} else $('how-keys').hidden = true;
$('quit').onclick = () => {
  if (mode === 'pause') {
    sound.resume();
    if (sim.money > best()) setBest(sim.money);
    bank(sim.money);
  }
  toMenu();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sound.pause();
  } else if (mode !== 'pause') sound.resume();
});

// ---------- garage
function bank(money) {
  garage.bank(money);
  store.set('pending', 0);
}
const wearing = () => ({
  ride: RIDES.find((r) => r.id === garage.s.ride) || RIDES[0],
  paint: PAINTS.find((p) => p.id === garage.s.paint) || PAINTS[0],
});
/** Show a rickshaw and paint, by default the ones in use. */
function dress(ride = wearing().ride, paint = wearing().paint) {
  stage.setRide(ride.id, paint);
}
let tab = 'ride',
  look = {}; // what is being looked at, which may not be bought yet
function openGarage() {
  if (mode !== 'garage') {
    mode = 'garage';
    sim = new Sim(undefined, undefined, 0, undefined, city);
    sim.cars = [];
    sim.coins = [];
    stage.reset();
  }
  sound.play('title');
  look = wearing();
  $('menu').hidden = $('hud').hidden = $('bars').hidden = $('card').hidden = true;
  $('garage').hidden = false;
  shelf();
}
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
/** A price button that says what is missing instead of just refusing. */
function buy(price, act, done) {
  const short = price - garage.s.cash,
    b = el('button', { className: 'price', disabled: short > 0, textContent: rupees(price) });
  if (short > 0) b.append(el('small', { textContent: rupees(short) + ' more' }));
  b.onclick = () => {
    if (!act()) return;
    sound.paid();
    done?.();
    shelf();
  };
  return b;
}
function shelf() {
  dress(look.ride, look.paint);
  $('cash').textContent = rupees(garage.s.cash);
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  const list = $('shelf');
  if (tab === 'upgrade') {
    list.replaceChildren(
      ...UPGRADES.map((u) => {
        const l = garage.level(u.id),
          pips = el('i', { className: 'pips' }, ...u.prices.map((_, i) => el('b', { className: i < l ? 'on' : '' })));
        return el(
          'li',
          {},
          el('div', {}, el('strong', { textContent: u.name }), pips, el('p', { textContent: u.does })),
          l < u.prices.length ? buy(u.prices[l], () => garage.upgrade(u)) : el('span', { className: 'have', textContent: 'Full' }),
        );
      }),
    );
    return;
  }
  list.replaceChildren(
    ...(tab === 'ride' ? RIDES : PAINTS).map((x) => {
      const mine = garage.owns(tab, x.id),
        using = garage.s[tab] === x.id,
        row = el('li', { className: look[tab] === x ? 'seen' : '' }),
        show = el('button', { className: 'show' });
      if (tab === 'paint') show.append(el('i', { className: 'dab', style: `background:${x.body || 'conic-gradient(#0d8a4a 33%,#ffc21f 0 66%,#e6195f 0)'}` }));
      show.append(el('span', {}, el('strong', { textContent: x.name }), x.perk ? el('p', { textContent: x.perk }) : ''));
      show.onclick = () => {
        look[tab] = x;
        if (mine && !using) garage.choose(tab, x);
        shelf();
      };
      row.append(
        show,
        mine
          ? el('span', { className: 'have', textContent: using ? 'In use' : 'Yours' })
          : buy(x.price, () => garage.choose(tab, x), () => (look[tab] = x)),
      );
      return row;
    }),
  );
}
for (const b of $('tabs').children)
  b.onclick = () => {
    tab = b.dataset.tab;
    look = wearing(); // stop trying on what was not bought
    shelf();
    $('shelf').scrollTop = 0;
  };
$('shop').onclick = $('tuneup').onclick = openGarage;
$('back').onclick = toMenu;
$('drive').onclick = () => ready(start);

// ---------- controls, in one of two ways (see `way`).
// sides: hold the left or right half of the screen, the grips included, to turn. Speed comes from tipping
// the phone. Where that is not possible the rickshaw speeds up by itself. Holding both sides always brakes.
// pedals: a thumb anywhere on the left half drags the rickshaw across the road. On the right half, up by the
// grip is Go and down on the pedal is Brake, and one thumb can slide between them. With neither, it cruises.
const WIDE = 4.7; // as far from the middle of the road as steering goes
const touches = new Map(), // finger to side: -1 left, 1 right, 0 on a button; or to 'steer', 'go' or 'brake'
  keys = new Set();
let slide = { px: 100, line: 0 }, // how far the steering strip's knob travels, and the height where Go ends and Brake begins
  both = 0, // seconds that both sides have been held
  settle = 0, // after a two-thumb brake, the thumb that lifts last is not steering
  newest = 0, // the side pressed most recently
  heading = 0,
  bite = 0; // how hard we are turning: gentle at first, so that a tap is a nudge
function release() {
  touches.clear();
  keys.clear();
  sim.braking = sim.gas = false;
  both = settle = heading = 0;
  for (const id of ['left', 'right', 'horn', 'brake', 'steer']) $(id).classList.remove('on');
}
function control(dt) {
  const held = [...touches.values()],
    L = held.includes(-1) || keys.has('ArrowLeft') || keys.has('a'),
    R = held.includes(1) || keys.has('ArrowRight') || keys.has('d');
  const go = held.includes('go'),
    stop = held.includes('brake'),
    drag = held.includes('steer');
  $('left').classList.toggle('on', L || drag);
  $('right').classList.toggle('on', way === 'pedals' ? go && !stop : R);
  $('brake').classList.toggle('on', stop);
  $('steer').classList.toggle('on', drag);
  if (L && R) both += dt;
  else {
    if (both > 0.12) settle = 0.18;
    both = 0;
  }
  settle -= dt;
  const pinch = both > 0.12, // swapping thumbs overlaps for a moment: that is not braking
    dir = pinch || settle > 0 ? 0 : L && R ? newest : R - L;
  const on = tipping(),
    was = sim.gas;
  sim.braking = pinch || stop || keys.has('ArrowDown') || keys.has('s') || (on && tilt.brake);
  const up = keys.has('ArrowUp') || keys.has('w');
  sim.gas = !sim.braking && (up || (way === 'pedals' ? go : on ? tilt.gas : true));
  sim.push = up || go ? 1 : on ? tilt.push : 0.7;
  sim.ease = on && !up ? tilt.ease : 0;
  if (sim.gas && !was && (on || go)) sound.rev();
  if (dir) {
    if (dir !== heading) bite = 0.35;
    bite = Math.min(1, bite + dt * 1.8);
    sim.tx = clamp(sim.x + dir * bite, -WIDE, WIDE);
  } else if (heading) sim.tx = clamp(sim.x + sim.vx * 0.06, -WIDE, WIDE);
  // Braking beside a passenger also drifts to the kerb, because both thumbs are busy.
  else if (sim.braking && kerb && !drag && sim.x < 0.5) sim.tx = Math.min(sim.tx, -3.2);
  heading = dir;
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'run' || e.target.closest?.('#pause')) return;
  const b = e.target.closest?.('button')?.id,
    left = e.clientX < innerWidth / 2,
    side = b === 'horn' || b === 'chai' ? 0 : way === 'sides' ? (left ? -1 : 1) : left ? 'steer' : e.clientY > slide.line ? 'brake' : 'go';
  touches.set(e.pointerId, side);
  at.set(e.pointerId, e.clientX);
  if (side) newest = side;
  if (b === 'chai') sim.sip();
  if (b === 'horn') {
    horn = e.pointerId;
    sim.honk();
    $('horn').classList.add('on');
  }
});
const at = new Map(); // finger to where it last was, across the screen
addEventListener('pointermove', (e) => {
  const doing = touches.get(e.pointerId);
  if (mode !== 'run' || typeof doing !== 'string') return;
  if (doing === 'steer') sim.tx = clamp(sim.tx + ((e.clientX - at.get(e.pointerId)) * WIDE * 2) / slide.px, -WIDE, WIDE);
  // a little overlap, so that a thumb resting on the line does not flicker between the two
  else touches.set(e.pointerId, e.clientY > slide.line + (doing === 'go' ? 5 : -9) ? 'brake' : 'go');
  at.set(e.pointerId, e.clientX);
});
let horn;
function lift(e) {
  at.delete(e.pointerId);
  if (e.pointerId === horn) $('horn').classList.remove('on');
  touches.delete(e.pointerId);
}

// ---------- practice: an empty road, one thing at a time, before the first passenger
let lesson = null;
const lessonKey = () => (way === 'pedals' ? 'thumbs' : 'tilts'); // each way of driving is learnt once
/** Practise, if these controls are new. Any lesson in the other ones stops. */
function learn() {
  if (lesson?.way === way) return;
  const kept = lesson?.kept;
  hush();
  lesson = kept || !learnt[lessonKey()] ? practice() : null;
  if (!lesson) return;
  lesson.way = way;
  // changed in the middle of a shift: the passenger waits until the practice is over
  lesson.kept = kept || (sim.rider && { stop: sim.stop, away: sim.stop.s - sim.s, time: sim.rider.time });
}
function practice() {
  const x0 = () => (lesson.x ??= sim.x);
  if (way === 'pedals') {
    const steps = [
      { say: 'Slide your left thumb to the left', try: 'steer', thumb: 'to-left', done: () => sim.x < x0() - 1.1 },
      { say: 'Now slide it to the right', try: 'steer', thumb: 'to-right', done: () => sim.x > x0() + 1.1 },
      { say: 'Hold Go with your right thumb to speed up', try: 'right', thumb: 'press', done: (dt) => sim.gas && (lesson.held += dt) > 0.9 },
      { say: 'Slide that thumb down to Brake', try: 'brake', thumb: 'to-brake', done: () => sim.braking && sim.v < 12 },
    ];
    return { steps, i: 0, t: 0, held: 0, wait: 0.6 };
  }
  const steps = [
    { say: desk ? 'Hold the left arrow key to turn left' : 'Hold the left side to turn left', try: 'left', done: () => sim.x < x0() - 1.1 },
    { say: desk ? 'Now the right arrow key to turn right' : 'Now hold the right side to turn right', try: 'right', done: () => sim.x > x0() + 1.1 },
    ...(tipping()
      ? [
          { say: 'Tip the top of the phone away from you to speed up', show: [[0, 0.5], [22, 1.6]], done: (dt) => tilt.gas && (lesson.held += dt) > 0.8 },
          { say: 'Tip it back towards you to brake', show: [[0, 0.5], [-20, 1.6]], done: () => sim.braking && sim.v < 12 },
        ]
      : [{ say: `It speeds up by itself. ${desk ? 'Hold the down arrow' : 'Hold both sides'} to brake`, try: 'both', done: () => sim.braking && sim.v < 12 }]),
  ];
  return { steps, i: 0, t: 0, held: 0, wait: 0.6 };
}
/** Put the practice's moving picture away. */
function hush() {
  lesson?.stop?.();
  $('thumb').hidden = true;
  for (const id of ['left', 'right', 'steer', 'brake']) $(id).classList.remove('try');
  $('demo').setAttribute('hidden', ''); // drawings have no .hidden of their own
}
function teachStep(dt) {
  const l = lesson,
    q = l.steps[l.i];
  sim.cars = [];
  sim.puddles = [];
  sim.stop = null;
  sim.nextStop = sim.s + 400;
  if (l.kept) sim.rider.time = l.kept.time;
  for (const id of ['left', 'right', 'steer', 'brake']) $(id).classList.toggle('try', l.wait <= 0 && !!q && (q.try === id || q.try === 'both'));
  if (l.wait > 0) {
    if ((l.wait -= dt) > 0) return;
    if (!q) {
      // off we go: the traffic and the first passenger start from here
      hush();
      lesson = null;
      learnt[lessonKey()] = 1;
      store.set('learnt', learnt);
      sim.nextStop = sim.s + 150;
      sim.nextCow = sim.s + 330;
      sim.nextPuddle = sim.s + 60;
      sim.lastRow = { s: sim.s + 60 };
      if (l.kept) {
        sim.stop = l.kept.stop;
        sim.stop.s = sim.s + Math.max(l.kept.away, 90);
      }
      return;
    }
    l.x = null;
    if (q.thumb) {
      $('thumb').className = q.thumb;
      $('thumb').hidden = false;
    }
    if (q.show) {
      $('demo').removeAttribute('hidden');
      l.stop = demo($('demo'), q.show);
    }
    l.t = l.held = 0;
  }
  tip(q.say, 0.3);
  l.t += dt;
  const ok = q.done(dt);
  if (!ok && l.t < 14) return; // stuck? move on and let them drive
  if (ok) {
    sound.bell();
    pop(l.i === l.steps.length - 1 ? city.words.go : 'Shabash!', l.i === l.steps.length - 1 && !l.kept ? 'Your first passenger is ahead' : '', 'good');
  }
  hush();
  l.i++;
  l.wait = 0.9;
}
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => sound.wake());
for (const ev of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick'])
  document.addEventListener(ev, (e) => mode === 'run' && e.preventDefault(), { passive: false });
addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mode === 'run' && [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (k === 'p' || k === 'Escape') return mode === 'pause' ? $('again').click() : pause();
  if (mode !== 'run') return;
  keys.add(k);
  if (k === ' ') sim.honk();
  if (k === 'Shift' || k === 'e') sim.sip();
  if (k === 'ArrowLeft' || k === 'a') newest = -1;
  if (k === 'ArrowRight' || k === 'd') newest = 1;
});
addEventListener('keyup', (e) => {
  keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
});

// ---------- how well is this phone coping?
const perf = {
  start() {
    this.total = this.frames = this.worst = 0;
    this.gap();
  },
  gap() {
    this.win = [];
    this.wait = 1.5; // ignore the first moments, when shaders are still compiling
  },
  tick(dt) {
    if ((this.wait -= dt) > 0) return;
    this.worst = Math.max(this.worst, dt);
    if (dt > 0.5) return; // a freeze, not a slow phone
    this.total += dt;
    this.frames++;
    this.win.push(dt);
    if (this.win.length < 60) return;
    const w = this.win.sort((a, b) => a - b),
      mean = w.reduce((a, b) => a + b, 0) / w.length;
    this.win = [];
    // A rock-steady 30 is the phone's own power-saving limit, so lower quality would not help.
    const capped = Math.abs(mean - 1 / 30) < 0.0015 && w[53] - w[6] < 0.004;
    if (mean > 1 / 50 && !capped && level < Stage.LEVELS.length - 1) {
      level++;
      fit();
      this.gap();
    }
  },
  text() {
    if (!this.frames) return '';
    return `Running at ${Math.round(this.frames / this.total)} frames a second, ${Stage.LEVELS[level].name.toLowerCase()} quality, longest pause ${this.worst.toFixed(2)} s`;
  },
};

// ---------- the loop
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (window.frozen) return; // tests drive tick() themselves
  const real = (now - last) / 1000;
  last = now;
  tick(real);
}
function tick(real) {
  if (mode === 'pause' || mode === 'load') return;
  const dt = clamp(real, 0, 0.05);
  if (mode === 'run') {
    if (real < 5) perf.tick(real);
    control(dt);
    if (lesson) teachStep(dt);
    sim.update(dt);
    if (!lesson && !learnt.horn && sim.cars.some((c) => !c.big && c.kind !== 'cow' && c.s > sim.s + 8 && c.s < sim.s + 26 && Math.abs(c.x - sim.x) < 1.3))
      teach('horn', (desk ? 'Press space to honk' : 'Squeeze the horn') + ' and they will move over', 4);
  } else if (mode === 'menu') {
    sim.t += dt;
    sim.v = 8;
    sim.s += 8 * dt;
    sim.weather -= 8 * dt;
    sim.vx = Math.cos(sim.t * 0.7) * 0.35;
    sim.x = Math.sin(sim.t * 0.7) * 0.5;
  } else sim.v = 0; // over, or standing in the garage
  stage.render(sim, dt, mode, $('horn').classList.contains('on'), tipping() ? tilt.lean : 0);
  if (mode === 'run' || mode === 'over') hud(dt);
  sound.drive(sim.v, mode === 'run', (sim.gas || sim.turbo > 0) && !sim.braking);
  sound.rain(mode === 'run' || mode === 'over' ? sim.rain : 0);
}
// ---------- as an app on its own web page: works offline, and can be put on the home screen
if (window === parent && !window.claude && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('service-worker.js').catch((e) => console.warn('Will not work offline', e));
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  $('install').hidden = false;
  $('install').onclick = async () => {
    e.prompt();
    if ((await e.userChoice).outcome === 'accepted') $('install').hidden = true;
  };
});
window.game = { tick, tilt, sound, garage, get sim() { return sim; }, get stage() { return stage; }, get city() { return city; }, travel: (id) => travel(cityById(id)) };
boot().catch((e) => {
  console.error(e);
  window.fail(e.message);
});

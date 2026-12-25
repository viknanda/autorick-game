// The garage: what you own, what it costs and what it does. No graphics in here.
export const RIDES = [
  { id: 'classic', name: 'Singularity Ride', price: 0, perk: 'The one that started it all', kit: {} },
  { id: 'truck', name: 'Highway Rani', price: 2500, perk: 'Truck-art charm: tips are 25% bigger', kit: { tips: 1.25 } },
  { id: 'royal', name: 'Baraat Express', price: 5000, perk: 'Comfy seats: passengers wait 25% longer', kit: { patience: 1.25 } },
  { id: 'neon', name: 'Bollywood Nights', price: 9000, perk: 'Kettle on board: chai fills 50% faster', kit: { chai: 1.5 } },
];
export const PAINTS = [
  { id: 'original', name: 'Original colours', price: 0 },
  { id: 'haldi', name: 'Haldi yellow', price: 400, body: '#e39a00', dark: '#8a5a00' },
  { id: 'pink', name: 'Gulabi pink', price: 400, body: '#f0468f', dark: '#9c1f57' },
  { id: 'sea', name: 'Marine Drive blue', price: 400, body: '#1470d1', dark: '#0a3f7c' },
  { id: 'mint', name: 'Pudina mint', price: 600, body: '#19a88f', dark: '#0b6354' },
  { id: 'jamun', name: 'Jamun purple', price: 600, body: '#6a2ea6', dark: '#3c1763' },
  { id: 'kaala', name: 'Kaala black', price: 1000, body: '#1b1c22', dark: '#0c0c10' },
];
export const UPGRADES = [
  { id: 'engine', name: 'Engine', does: 'Go! is faster and picks up quicker', prices: [600, 1500, 3200] },
  { id: 'tyres', name: 'Monsoon tyres', does: 'Less sliding in rain and puddles', prices: [500, 1200, 2600] },
  { id: 'horn', name: 'Musical horn', does: 'Recharges sooner, reaches further', prices: [500, 1200, 2600] },
  { id: 'kettle', name: 'Bigger glass', does: 'Chai turbo lasts a second longer', prices: [600, 1500, 3200] },
  { id: 'charm', name: 'Lucky charm', does: 'One more crash before the shift ends', prices: [3500] },
];

const fresh = () => ({ n: 0, cash: 0, ride: 'classic', paint: 'original', rides: ['classic'], paints: ['original'], up: {} });

export class Garage {
  /** saved: whatever was stored last time. save: called with the new state after every change. */
  constructor(saved, save = () => {}) {
    this.save = save;
    this.load(saved);
  }
  load(saved) {
    this.s = { ...fresh(), ...(saved || {}) };
  }
  changed() {
    this.s.n++; // so that two saved copies can be compared
    this.save(this.s);
  }
  bank(money) {
    if (!(money > 0)) return;
    this.s.cash += money;
    this.changed();
  }
  pay(price) {
    if (this.s.cash < price) return false;
    this.s.cash -= price;
    return true;
  }
  level(id) {
    return this.s.up[id] || 0;
  }
  owns(what, id) {
    return this.s[what === 'ride' ? 'rides' : 'paints'].includes(id);
  }
  /** Drive or wear something, buying it first if need be. False when there is not enough money. */
  choose(what, item) {
    if (!this.owns(what, item.id)) {
      if (!this.pay(item.price)) return false;
      this.s[what === 'ride' ? 'rides' : 'paints'].push(item.id);
    }
    this.s[what] = item.id;
    this.changed();
    return true;
  }
  upgrade(u) {
    const l = this.level(u.id);
    if (l >= u.prices.length || !this.pay(u.prices[l])) return false;
    this.s.up[u.id] = l + 1;
    this.changed();
    return true;
  }
  /** Everything the Sim needs to know about this rickshaw. */
  kit() {
    const l = (id) => this.level(id);
    return {
      go: 10 + l('engine') * 1.7,
      pull: 1 + l('engine') * 0.2,
      grip: l('tyres') / 3,
      recharge: 2.2 - l('horn') * 0.35,
      reach: 30 + l('horn') * 5,
      turbo: 5 + l('kettle'),
      lives: 3 + l('charm'),
      ...RIDES.find((r) => r.id === this.s.ride).kit,
    };
  }
}

/**
 * On claude.ai the save is also kept with the player's account, because phones clear a page's own
 * storage after a while. Anywhere else this quietly does nothing.
 */
export async function account(garage, onNewer) {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const doc = db.collection('data/users/' + id).doc('garage'),
      snap = await doc.get();
    if (!snap.exists && snap.metadata?.fromCache) return; // not a real answer, so do not write over it
    let busy = false,
      sent = -1;
    const push = async () => {
      if (busy) return;
      busy = true;
      try {
        while (sent !== garage.s.n) {
          const copy = structuredClone(garage.s);
          await doc.set(copy);
          sent = copy.n;
        }
      } catch (e) {
        console.warn('Garage not saved to the account', e);
      }
      busy = false;
    };
    const theirs = snap.exists ? snap.data() : null;
    if (theirs && theirs.n > garage.s.n) onNewer(structuredClone(theirs));
    else if (garage.s.n && garage.s.n !== theirs?.n) push();
    const local = garage.save;
    garage.save = (s) => {
      local(s);
      push();
    };
  } catch (e) {
    console.warn('No account storage', e);
  }
}

// Dawnwater's simulation: one morning on Misty Lake, dawn to dusk.
// The world advances in fixed 1/60 s steps. Phases: idle -> casting -> waiting
// -> bite -> fight -> caught, with a shop between casts and a day-end tally.
// Nothing here touches the canvas; render.js paints this state.
import {
  ANGLER, BITE_PATIENCE, BITE_WINDOW, DAY_END_HOUR, DAY_LENGTH,
  DAY_START_HOUR, FIELD, FIGHT, SHOP, SPECIES, SPOTS, STEP,
} from './config.js';

export const PHASE_IDLE = 'idle';
export const PHASE_CASTING = 'casting';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_FIGHT = 'fight';
export const PHASE_CAUGHT = 'caught';
export const PHASE_SHOP = 'shop';
export const PHASE_DAYEND = 'dayend';

export const EVENT_NONE = 0;
export const EVENT_CAST = 1 << 0;
export const EVENT_SPLASH = 1 << 1;
export const EVENT_BITE = 1 << 2;
export const EVENT_HOOKED = 1 << 3;
export const EVENT_CAUGHT = 1 << 4;
export const EVENT_SNAPPED = 1 << 5;
export const EVENT_ESCAPED = 1 << 6;
export const EVENT_DAY_END = 1 << 7;
export const EVENT_BUY = 1 << 8;
export const EVENT_NIBBLE = 1 << 9;

const CAST_TIME = 0.55;
const CAUGHT_SHOW = 2.6;
/** Seconds of real time between bite checks while the bobber waits. */
const BITE_CHECK = 0.5;

function hourOf(time) {
  return DAY_START_HOUR + (time / DAY_LENGTH) * (DAY_END_HOUR - DAY_START_HOUR);
}

/** 0 at dawn, 1 at noon, back to 0 at dusk — drives the sky and the bite rate. */
export function daylight(time) {
  const h = hourOf(time);
  return Math.sin(((h - DAY_START_HOUR) / (DAY_END_HOUR - DAY_START_HOUR)) * Math.PI);
}

/** Dawn and dusk feed best: 1.5x the bite rate, midday 1.0x. */
export function biteRate(time) {
  const h = hourOf(time);
  const dawn = h < 8.5 ? 1.5 : 1;
  const dusk = h > 15.5 ? 1.5 : 1;
  return Math.max(dawn, dusk);
}

export function spotAt(x) {
  for (const spot of SPOTS) {
    if (x >= spot.minX && x <= spot.maxX) return spot;
  }
  return SPOTS[1];
}

export function createWorld(rng) {
  const state = {
    day: 1,
    time: 0,
    money: 0,
    dayTotal: 0,
    phase: PHASE_IDLE,
    phaseTime: 0,
    anglerX: ANGLER.x,
    aimX: 640,
    rodAngle: -0.9,
    castFrom: { x: 0, y: 0 },
    castTo: { x: 0, y: 0 },
    castT: 0,
    bobber: { x: 0, y: FIELD.waterY, visible: false, dip: 0, ripple: 0 },
    waiting: 0,
    biteIn: 0,
    biteLeft: 0,
    nibbles: 0,
    fish: null,
    tension: 0,
    distance: 0,
    fightTime: 0,
    lastCatch: null,
    catches: [],
    owned: {},
    toast: '',
    toastTime: 0,
    /** Ambient fish shadows cruising the lake, for life between casts. */
    drifters: [],
    /** The fish currently circling the bobber, if any. */
    visitor: null,
  };

  function resetDrifters() {
    state.drifters = [];
    for (let i = 0; i < 7; i += 1) {
      const species = SPECIES[Math.floor(rng.next() * SPECIES.length)];
      state.drifters.push({
        species,
        x: rng.range(120, 1160),
        y: rng.range(FIELD.waterY + 40, FIELD.bankY - 30),
        dir: rng.next() < 0.5 ? -1 : 1,
        speed: rng.range(12, 34),
        wobble: rng.range(0, Math.PI * 2),
        size: species.size,
      });
    }
  }

  function reset() {
    state.time = 0;
    state.dayTotal = 0;
    state.phase = PHASE_IDLE;
    state.phaseTime = 0;
    state.anglerX = ANGLER.x;
    state.bobber.visible = false;
    state.bobber.dip = 0;
    state.fish = null;
    state.visitor = null;
    state.tension = 0;
    state.catches = [];
    state.lastCatch = null;
    state.toast = '';
    state.toastTime = 0;
    resetDrifters();
  }

  function rollSpecies(spot) {
    const h = hourOf(state.time);
    const rareBoost = state.owned.bait ? 2 : 1;
    let total = 0;
    const weighted = SPECIES.map((s) => {
      const feeds = s.hours[0] <= h && h <= s.hours[1]
        || (s.hours.length === 4 && ((s.hours[0] <= h && h <= s.hours[1]) || (s.hours[2] <= h && h <= s.hours[3])));
      let w = s.rarity * (feeds ? 1 : 0.25);
      if (s.id === 'koi') w *= rareBoost;
      if (s.id === 'bass' && spot.id === 'lilies') w *= 1.6;
      if (s.id === 'carp' && spot.id === 'reeds') w *= 1.6;
      if (s.id === 'catfish' && spot.id === 'deep') w *= 1.6;
      total += w;
      return { species: s, w };
    });
    let roll = rng.next() * total;
    for (const entry of weighted) {
      roll -= entry.w;
      if (roll <= 0) return entry.species;
    }
    return SPECIES[0];
  }

  function startCast(targetX) {
    const spot = spotAt(targetX);
    state.castFrom = { x: state.anglerX, y: FIELD.bankY - 96 };
    state.castTo = { x: targetX, y: FIELD.waterY };
    state.castT = 0;
    state.phase = PHASE_CASTING;
    state.phaseTime = 0;
    state.spot = spot;
    return EVENT_CAST;
  }

  function landBobber() {
    state.bobber.x = state.castTo.x;
    state.bobber.y = FIELD.waterY;
    state.bobber.visible = true;
    state.bobber.ripple = 1;
    state.phase = PHASE_WAITING;
    state.phaseTime = 0;
    state.waiting = 0;
    state.nibbles = 0;
    const spot = state.spot ?? spotAt(state.bobber.x);
    state.biteIn = rng.range(2.5, 7) / (biteRate(state.time) * spot.bite);
    state.visitor = null;
    return EVENT_SPLASH;
  }

  function hookFish() {
    const species = rollSpecies(state.spot ?? spotAt(state.bobber.x));
    const weight = Math.round(rng.range(species.minWeight, species.maxWeight) * 10) / 10;
    state.fish = {
      species,
      weight,
      value: Math.max(1, Math.round(weight * species.valuePerLb)),
      pull: 0.75 + species.size * 0.35 + rng.next() * 0.4,
      burst: rng.range(0.9, 1.6),
      burstPhase: rng.range(0, Math.PI * 2),
      x: state.bobber.x,
      y: FIELD.waterY + 46,
      run: 0,
    };
    state.distance = 210 + rng.range(0, 60);
    state.tension = 42;
    state.fightTime = 0;
    state.phase = PHASE_FIGHT;
    state.phaseTime = 0;
    return EVENT_HOOKED;
  }

  function landCatch() {
    const fish = state.fish;
    const entry = {
      species: fish.species.name,
      id: fish.species.id,
      weight: fish.weight,
      value: fish.value,
      hour: hourOf(state.time),
    };
    state.catches.push(entry);
    state.lastCatch = entry;
    state.money += fish.value;
    state.dayTotal += fish.value;
    state.fish = null;
    state.bobber.visible = false;
    state.phase = PHASE_CAUGHT;
    state.phaseTime = 0;
    return EVENT_CAUGHT;
  }

  function loseFish(kind) {
    state.fish = null;
    state.bobber.visible = false;
    state.toast = kind === 'snap' ? 'The line snapped!' : 'It got away…';
    state.toastTime = 2.2;
    state.phase = PHASE_IDLE;
    state.phaseTime = 0;
    return kind === 'snap' ? EVENT_SNAPPED : EVENT_ESCAPED;
  }

  function buy(itemId) {
    const item = SHOP.find((s) => s.id === itemId);
    if (!item || state.owned[itemId] || state.money < item.price) return EVENT_NONE;
    state.money -= item.price;
    state.owned[itemId] = true;
    state.toast = `${item.name} — yours now.`;
    state.toastTime = 2.4;
    return EVENT_BUY;
  }

  function safeBand() {
    const widen = state.owned.line ? 12 : 0;
    return { low: FIGHT.safeLow - widen, high: FIGHT.safeHigh + widen };
  }

  function step(dt, input) {
    let events = EVENT_NONE;
    state.phaseTime += dt;
    if (state.toastTime > 0) state.toastTime -= dt;
    if (state.bobber.ripple > 0) state.bobber.ripple = Math.max(0, state.bobber.ripple - dt * 0.7);

    // The day marches on in every phase except the shop and the day-end screen.
    if (state.phase !== PHASE_SHOP && state.phase !== PHASE_DAYEND) {
      state.time += dt;
      if (state.time >= DAY_LENGTH) {
        state.time = DAY_LENGTH;
        state.phase = PHASE_DAYEND;
        state.phaseTime = 0;
        state.bobber.visible = false;
        state.fish = null;
        return EVENT_DAY_END;
      }
    }

    // Drifters cruise the lake whatever the phase.
    for (const d of state.drifters) {
      d.wobble += dt * 1.4;
      d.x += d.dir * d.speed * dt;
      d.y += Math.sin(d.wobble) * 8 * dt;
      if (d.x < 100) { d.x = 100; d.dir = 1; }
      if (d.x > 1180) { d.x = 1180; d.dir = -1; }
    }

    // Walk the bank with A/D or the arrow keys.
    if (state.phase === PHASE_IDLE || state.phase === PHASE_SHOP) {
      const move = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      state.anglerX = Math.max(ANGLER.minX, Math.min(ANGLER.maxX, state.anglerX + move * ANGLER.speed * dt));
    }
    state.aimX = Math.max(80, Math.min(1200, input.aimX ?? state.aimX));

    if (state.phase === PHASE_IDLE) {
      if (input.cast) events |= startCast(state.aimX);
      else if (input.shop) { state.phase = PHASE_SHOP; state.phaseTime = 0; }
    } else if (state.phase === PHASE_CASTING) {
      state.castT += dt / CAST_TIME;
      if (state.castT >= 1) events |= landBobber();
    } else if (state.phase === PHASE_WAITING) {
      state.waiting += dt;
      state.biteIn -= dt;
      // A curious fish circles the bobber as the bite nears.
      if (state.biteIn < 2.5 && !state.visitor) {
        state.visitor = {
          species: rollSpecies(state.spot ?? spotAt(state.bobber.x)),
          x: state.bobber.x + (rng.next() < 0.5 ? -70 : 70),
          y: FIELD.waterY + rng.range(34, 70),
          dir: state.bobber.x > 640 ? -1 : 1,
        };
      }
      if (state.visitor) {
        const v = state.visitor;
        v.x += (state.bobber.x - v.x) * dt * 0.55;
        v.y += (FIELD.waterY + 52 - v.y) * dt * 0.5;
        v.dir = state.bobber.x >= v.x ? 1 : -1;
      }
      // A nibble now and then, to keep the wait honest.
      if (state.nibbles < 2 && state.waiting > 1.5 && rng.next() < dt * 0.12) {
        state.nibbles += 1;
        state.bobber.dip = 0.45;
        events |= EVENT_NIBBLE;
      }
      state.bobber.dip = Math.max(0, state.bobber.dip - dt * 1.2);
      if (state.biteIn <= 0) {
        state.phase = PHASE_BITE;
        state.phaseTime = 0;
        state.biteLeft = BITE_WINDOW;
        state.bobber.dip = 1;
        state.bobber.ripple = 1;
        events |= EVENT_BITE;
      } else if (state.waiting > BITE_PATIENCE) {
        // The fish lost interest; reel in and try another spot.
        state.bobber.visible = false;
        state.visitor = null;
        state.toast = 'No bite — try another spot.';
        state.toastTime = 2;
        state.phase = PHASE_IDLE;
        state.phaseTime = 0;
      }
    } else if (state.phase === PHASE_BITE) {
      state.biteLeft -= dt;
      state.bobber.dip = 0.7 + 0.3 * Math.sin(state.phaseTime * 22);
      if (input.reel) {
        events |= hookFish();
      } else if (state.biteLeft <= 0) {
        state.bobber.visible = false;
        state.visitor = null;
        state.bobber.dip = 0;
        state.toast = 'Too slow — it took the bait.';
        state.toastTime = 2;
        state.phase = PHASE_IDLE;
        state.phaseTime = 0;
      }
    } else if (state.phase === PHASE_FIGHT) {
      state.fightTime += dt;
      const fish = state.fish;
      const band = safeBand();
      const surge = 0.55 + 0.45 * Math.sin(state.fightTime * fish.burst * 2.4 + fish.burstPhase);
      const gain = state.owned.rod ? 0.7 : 1;
      if (input.reel) {
        state.tension += FIGHT.reelGain * gain * dt;
        const inBand = state.tension >= band.low && state.tension <= band.high;
        state.distance -= FIGHT.reelPull * (inBand ? 1.25 : 0.8) * dt;
      } else {
        state.tension -= 34 * dt;
      }
      // A surging fish pulls the line tighter and drags itself away.
      state.tension += fish.pull * surge * 9 * dt;
      state.distance += fish.pull * surge * 12 * dt;
      state.tension = Math.max(0, Math.min(110, state.tension));
      fish.run = surge;
      fish.x += (state.bobber.x - fish.x) * dt * 1.2;
      fish.y = FIELD.waterY + 44 + Math.sin(state.fightTime * 5) * 10;
      if (state.tension >= FIGHT.snapAt) events |= loseFish('snap');
      else if (state.distance >= FIGHT.escapeDistance) events |= loseFish('escape');
      else if (state.distance <= FIGHT.catchDistance) events |= landCatch();
    } else if (state.phase === PHASE_CAUGHT) {
      if (state.phaseTime > CAUGHT_SHOW || input.cast) {
        state.phase = PHASE_IDLE;
        state.phaseTime = 0;
      }
    } else if (state.phase === PHASE_SHOP) {
      if (input.closeShop) { state.phase = PHASE_IDLE; state.phaseTime = 0; }
      else if (input.buy) {
        const bought = buy(input.buy);
        events |= bought;
        input.buy = null;
      }
    } else if (state.phase === PHASE_DAYEND) {
      if (input.cast) {
        state.day += 1;
        reset();
      }
    }
    return events;
  }

  // ---- staged scenes for screenshots: the real rules, driven to a set frame ----
  function stageCalm() {
    reset();
    state.time = 8; // just after dawn
    state.anglerX = 560;
    state.aimX = 760;
  }

  function stageFight() {
    reset();
    state.time = 96; // mid-morning
    state.money = 42;
    state.anglerX = 560;
    state.aimX = 780;
    // Three catches already in the log, as if the morning went well.
    const morning = [
      { id: 'bluegill', weight: 0.6, value: 4 },
      { id: 'carp', weight: 4.2, value: 17 },
      { id: 'bass', weight: 2.8, value: 21 },
    ];
    for (const c of morning) {
      const species = SPECIES.find((s) => s.id === c.id);
      state.catches.push({ species: species.name, id: c.id, weight: c.weight, value: c.value, hour: 7.5 });
      state.dayTotal += c.value;
    }
    // Cast, wait out a bite and hook a bass, then fight it halfway in.
    startCast(780);
    state.castT = 1;
    landBobber();
    state.biteIn = 0;
    state.phase = PHASE_BITE;
    state.biteLeft = BITE_WINDOW;
    hookFish();
    state.fish.species = SPECIES.find((s) => s.id === 'bass');
    state.fish.weight = 3.4;
    state.fish.value = 31;
    state.distance = 118;
    state.tension = 56;
    state.fightTime = 3.2;
    state.bobber.x = 780;
    state.bobber.ripple = 0.8;
    // Keep the fight water clear: drifters drop deeper and away from the hook,
    // so the bass on the line is the fish the frame is about.
    for (const d of state.drifters) {
      if (Math.abs(d.x - 780) < 160) d.x = d.x < 780 ? d.x - 240 : d.x + 240;
      d.y = Math.max(d.y, FIELD.waterY + 110);
    }
  }

  function stageShop() {
    reset();
    state.time = 150; // midday
    state.money = 86;
    state.dayTotal = 86;
    state.anglerX = 700;
    const logged = [
      { id: 'bluegill', weight: 0.7, value: 4 },
      { id: 'carp', weight: 5.1, value: 20 },
      { id: 'bass', weight: 3.0, value: 27 },
      { id: 'catfish', weight: 6.4, value: 35 },
    ];
    for (const c of logged) {
      const species = SPECIES.find((s) => s.id === c.id);
      state.catches.push({ species: species.name, id: c.id, weight: c.weight, value: c.value, hour: 9 + state.catches.length });
    }
    state.phase = PHASE_SHOP;
    state.phaseTime = 0;
  }

  function stageDusk() {
    reset();
    state.time = DAY_LENGTH;
    state.money = 128;
    state.dayTotal = 128;
    const day = [
      { id: 'bluegill', weight: 0.6, value: 4, hour: 6.8 },
      { id: 'bluegill', weight: 0.8, value: 5, hour: 7.4 },
      { id: 'carp', weight: 4.2, value: 17, hour: 8.9 },
      { id: 'bass', weight: 2.8, value: 25, hour: 10.2 },
      { id: 'catfish', weight: 6.4, value: 35, hour: 16.4 },
      { id: 'koi', weight: 1.8, value: 42, hour: 17.1 },
    ];
    for (const c of day) {
      const species = SPECIES.find((s) => s.id === c.id);
      state.catches.push({ species: species.name, id: c.id, weight: c.weight, value: c.value, hour: c.hour });
    }
    state.lastCatch = state.catches[state.catches.length - 1];
    state.phase = PHASE_DAYEND;
    state.phaseTime = 0;
  }

  reset();
  return {
    state,
    step,
    reset,
    buy,
    safeBand,
    hourOf,
    stageCalm,
    stageFight,
    stageShop,
    stageDusk,
  };
}

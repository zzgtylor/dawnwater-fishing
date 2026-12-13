// Boot and the one loop: input is read once per frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between three screens: title,
// play and day over; the shop and the catch card are panels inside play.
//
// ?seed=N fixes the lake. ?shot=start|play|shop|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BITE, EVENT_BUY, EVENT_CAUGHT, EVENT_DAY_END, EVENT_HOOKED,
  EVENT_NIBBLE, EVENT_SNAPPED, EVENT_SPLASH, createWorld,
} from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best catch then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest(), 4.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let paused = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Dawn on Misty Lake — cast your line.');
  }

  function endDay() {
    screen = SCREEN_OVER;
    audio.dusk();
    const bestCatch = world.state.catches.reduce((m, c) => Math.max(m, c.weight), 0);
    if (bestCatch > best) {
      best = bestCatch;
      saveBest(best);
    }
    announce(`Dusk. The day was worth $${world.state.dayTotal}. Press Space for day two.`);
  }

  function handleSounds(events) {
    if (events & EVENT_SPLASH) audio.splash();
    if (events & EVENT_NIBBLE) audio.nibble();
    if (events & EVENT_BITE) audio.bite();
    if (events & EVENT_HOOKED) audio.hook();
    if (events & EVENT_CAUGHT) audio.caught();
    if (events & EVENT_SNAPPED) audio.snap();
    if (events & EVENT_BUY) audio.buy();
    if (events & EVENT_DAY_END) endDay();
    if (events & EVENT_CAUGHT) {
      const c = world.state.lastCatch;
      if (c) announce(`Caught a ${c.species}, ${c.weight.toFixed(1)} pounds, worth $${c.value}.`);
    }
  }

  // One input read per frame, handed to every step the frame runs.
  function step(pressed) {
    if (screen === SCREEN_TITLE) {
      // The lake lives behind the title: drifters cruise, the sun climbs.
      const idle = { left: false, right: false, reel: false, aimX: 640, cast: false, shop: false, closeShop: false, buy: null };
      world.step(STEP, idle);
      return;
    }
    const events = world.step(STEP, pressed);
    handleSounds(events);
    // The world starts a new day from its day-end screen on Space; follow it.
    if (screen === SCREEN_OVER && world.state.phase !== 'dayend') screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const pressed = input.read();
    // Space or click starts from the title screen; that press is spent here,
    // so the game opens idle instead of casting at once.
    if (pressed.cast && screen === SCREEN_TITLE) {
      startGame();
      pressed.cast = false;
    }
    if (!paused && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(pressed);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_OVER) {
      // The day-end screen still listens for Space to start day two.
      step(pressed);
      accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden && screen === SCREEN_PLAY;
    if (paused) announce('Paused.');
  });

  announce('Dawnwater. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

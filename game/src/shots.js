// The screenshot scenes behind ?shot=start|play|shop|end. Each one stages the
// real world — the same casts, bites and fights a player would meet — from a
// fixed seed, so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { PHASE_FIGHT } from './world.js';

export function stageShot(name, world) {
  if (name === 'start') {
    world.stageCalm();
    return { screen: 'play' };
  }
  if (name === 'play') {
    world.stageFight();
    return { screen: 'play' };
  }
  if (name === 'shop') {
    world.stageShop();
    return { screen: 'play' };
  }
  if (name === 'end') {
    world.stageDusk();
    return { screen: 'over' };
  }
  world.stageCalm();
  return { screen: 'play' };
}

export { PHASE_FIGHT };

import type { Game } from '../../src/game';
import { advanceDialogue } from '../../src/systems/dialogue';
import { advancePhase } from '../../src/systems/phases';
import { performAction } from '../../src/systems/interactions';

/** Advances until no dialogue is active. */
export function finishDialogue(game: Game): void {
  let guard = 50;
  while (game.world.state.activeDialogue !== null) {
    if (guard-- <= 0) throw new Error('dialogue does not end');
    advanceDialogue(game.world);
  }
}

/** Plays day 1 from a new game up to all three customers paid, in phase 'day'. */
export function playFirstShift(game: Game): void {
  const { world } = game;
  if (world.state.activeDialogue?.id !== 'boss_welcome') throw new Error('welcome dialogue is not active');
  finishDialogue(game);
  performAction(world, 'fridge', 'check_stock');
  for (let i = 0; i < 3; i++) {
    performAction(world, 'grinder', 'grind_meat');
    performAction(world, 'grill', 'grill_patty');
  }
  performAction(world, 'cutting_board', 'slice_tomato');
  performAction(world, 'cutting_board', 'slice_tomato');
  advancePhase(world);
  if (world.state.phase !== 'day') throw new Error(`expected phase day, got ${world.state.phase}`);
  for (const customer of ['customer_1', 'customer_2', 'customer_3']) {
    performAction(world, customer, 'take_order');
    performAction(world, 'assembly_table', 'assemble_burger');
    performAction(world, customer, 'serve_order');
    performAction(world, customer, 'take_payment');
  }
  for (const customer of ['customer_1', 'customer_2', 'customer_3']) {
    if (world.state.entities[customer]?.state !== 'paid') throw new Error(`${customer} is not paid`);
  }
}

/** playFirstShift, close the truck and watch the closing conversation to its end. */
export function playToEvening(game: Game): void {
  playFirstShift(game);
  advancePhase(game.world);
  finishDialogue(game);
}

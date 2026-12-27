import type { PlanActions } from './actions';

/** Adds a piece and answers as soon as the server has it, so that the next name waits for nothing the page reads again after it. It throws the reason of a refusal. */
export const addNamed = (actions: PlanActions, piece: Parameters<PlanActions['addTask']>[0]) => new Promise<string>((added, refused) => void actions.addTask(piece, refused, added));

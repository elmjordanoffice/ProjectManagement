/** What the server answers while it makes other people's files, or takes theirs in, and has no room for one more. */
export const NO_ROOM = 503;
const MOMENT_MS = 5_000;
const TRIES = 3;

/** Asks again after a moment where the server has no room just now, a few times over. What it answers last is the answer. */
export async function onceThereIsRoom<Answer>(ask: () => Promise<Answer>, statusOf: (answer: Answer) => number, momentMs = MOMENT_MS): Promise<Answer> {
  for (let tried = 1; ; tried++) {
    const answer = await ask();
    if (statusOf(answer) !== NO_ROOM || tried === TRIES) return answer;
    await new Promise((resolve) => setTimeout(resolve, momentMs));
  }
}

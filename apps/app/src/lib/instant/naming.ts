/** What a step did is said beside its Undo (`useSaid`), and the step keeps those words: undoing it can then say what was undone. */
const names = new WeakMap<() => void, (words: string) => void>();

/** The press that undoes a step, which hears what the step is called. */
export function undoing(run: () => void, name: (words: string) => void): () => void {
  names.set(run, name);
  return run;
}

export const nameStep = (run: () => void, words: string): void => names.get(run)?.(words);

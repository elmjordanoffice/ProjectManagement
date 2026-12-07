/**
 * A step that runs once at a time for each key: a call made while the same key is still running
 * shares that run's answer instead of starting a second one. Nothing is kept once the run settles,
 * so the next call runs the step again; there is nothing to clear on sign-out.
 */
export function oneAtATime<T>(): (key: string, run: () => Promise<T>) => Promise<T> {
  const running = new Map<string, Promise<T>>();
  return (key, run) => {
    const current = running.get(key);
    if (current) return current;
    const started = Promise.resolve()
      .then(run)
      .finally(() => running.delete(key));
    running.set(key, started);
    return started;
  };
}

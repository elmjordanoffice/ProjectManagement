/** Test stand-ins for what a phone's system gives the app, so that the phones' own files (`*.native.ts`) can be read by a test. No page takes them. */

/** The safe: what is in it outlives the app. `broken`: it can't be read any more, as after a phone's lock was changed. */
export function safeStandIn() {
  const held = new Map<string, string>();
  const at = { broken: false };
  return {
    held,
    at,
    module: {
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
      getItemAsync: async (key: string) => {
        if (at.broken) throw new Error('the key is gone');
        return held.get(key) ?? null;
      },
      setItemAsync: async (key: string, value: string) => void held.set(key, value),
      deleteItemAsync: async (key: string) => void held.delete(key),
    },
  };
}

/** Whether the app is in front, and whoever listens for that. */
export function appStateStandIn() {
  const listeners = new Set<(state: string) => void>();
  const AppState = {
    currentState: 'active',
    addEventListener: (_: string, heard: (state: string) => void) => {
      listeners.add(heard);
      return { remove: () => void listeners.delete(heard) };
    },
  };
  return {
    AppState,
    listeners,
    goes(state: 'active' | 'inactive' | 'background') {
      AppState.currentState = state;
      for (const heard of [...listeners]) heard(state);
    },
  };
}

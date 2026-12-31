import { reloadAppAsync } from 'expo';

/** Starts the phone app again, as if it had been closed and opened. It opens where the person was last (`choice.ts`). */
export function loadAgain(_address?: string): void {
  void reloadAppAsync();
}

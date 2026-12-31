/** Loads the app again at this address, or another of its own. A person may ask for that at any time. The phones' is `loadAgain.native.ts`. */
export function loadAgain(address?: string): void {
  if (address === undefined) window.location.reload();
  else window.location.assign(address);
}

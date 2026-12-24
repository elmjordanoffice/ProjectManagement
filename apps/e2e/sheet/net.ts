/**
 * The way out to the network, for a story that plays the server itself. It is imported before everything else: the sign-in
 * library keeps the `fetch` it finds as it loads, so a story couldn't take its place later.
 */
type Fetch = typeof globalThis.fetch;

const real: Fetch = globalThis.fetch.bind(globalThis);
let played: Fetch | null = null;

globalThis.fetch = (asked, init) => (played ?? real)(asked, init);

/** From here on this answers every request. */
export const playServer = (answer: Fetch): void => {
  played = answer;
};

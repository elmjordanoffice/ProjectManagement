/**
 * How many things one request may ask the server at once. The app puts what a page asks for together in one request; its largest
 * page asks twenty-five, and what is more goes in a second one. A page that opens without an account asks one.
 */
export const CALLS_AT_ONCE = { person: 30, nobody: 5 } as const;

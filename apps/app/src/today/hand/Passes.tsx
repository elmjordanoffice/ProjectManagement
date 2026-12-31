import type { KeptProps, PassesProps } from './contract';

/** Holds the tiles of a page that goes on by itself. In the apps for phones each state is drawn as it stands. */
export const Passes = ({ children }: PassesProps) => <>{children}</>;

/** One thing of the page, by its own name. */
export const Kept = ({ children }: KeptProps) => <>{children}</>;

/** The same for a line in a tile. */
export const line = (_id: string): object => ({});

/** One part of the thing in hand that gives way to the next. */
export const scope = (_id: string): object => ({});

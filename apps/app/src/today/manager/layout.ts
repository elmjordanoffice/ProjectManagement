/** As many kinds of undated work as the tile shows; the rest are behind its button. */
const KINDS = 4;

/** What the tile of undated work shows of it. One kind more takes the place of the button to it, so nothing is ever alone behind that. */
export const kindsShown = <T>(rows: readonly T[]): readonly T[] => (rows.length > KINDS + 1 ? rows.slice(0, KINDS) : rows);

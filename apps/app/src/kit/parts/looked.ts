/** By these a part of the page is found. Only one may answer to them. */
export const NAMES = ['id', 'data-testid', 'data-go', 'data-tick', 'data-settles', 'data-deals', 'data-dealt'];

/** A part of the page as it looks now, in a browser, to be seen for a moment after the page has let go of it. */
export function asItLooked(node: HTMLElement): HTMLElement {
  const looked = node.cloneNode(true) as HTMLElement;
  for (const part of [looked, ...looked.querySelectorAll('*')]) for (const name of NAMES) part.removeAttribute(name);
  return looked;
}

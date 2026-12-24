/**
 * Whether an address is the page that is open with something else asked of it: Planning beside Stages, one month beside the
 * whole budget. The router would only change the page that is open, and the way back would then pass over it.
 */
export function isBeside(href: string, pathname: string, asked: Readonly<Record<string, string | string[] | undefined>>): boolean {
  const [path, asks = ''] = href.split('#')[0]!.split('?');
  if (path !== pathname) return false;
  const query = new URLSearchParams(asks);
  // What the open page was asked holds the parts of its path as well, such as the benefit it is about.
  const parts = pathname.split('/').map(decodeURIComponent);
  const now = Object.entries(asked).filter(([key, value]) => value !== undefined && !(typeof value === 'string' && !query.has(key) && parts.includes(value)));
  return now.length !== [...query.keys()].length || now.some(([key, value]) => query.get(key) !== String(value));
}

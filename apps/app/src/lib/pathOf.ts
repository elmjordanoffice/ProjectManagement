/** A page's address, without what is asked of it, out of the router's own name for the page and what it was opened with: `projects/[id]/index`. */
export function pathOf({ name, params }: { name: string; params?: object | undefined }): string {
  const given = (params ?? {}) as Record<string, string | string[] | undefined>;
  const parts = name.split('/').flatMap((part) => {
    if (part === 'index' || part.startsWith('(')) return [];
    const own = part === '+not-found' ? 'not-found' : /^\[(?:\.{3})?(.+)\]$/.exec(part)?.[1];
    return own === undefined ? [part] : (given[own] ?? []);
  });
  return `/${parts.join('/')}`;
}

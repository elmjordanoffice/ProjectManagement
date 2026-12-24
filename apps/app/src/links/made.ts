/** A link that was just made. The server keeps no copy of it, so it lives only as long as the page. */
export interface Made {
  id: string;
  url: string;
  until: string;
}

/** Whether a link just made still opens its paper, as far as the paper's links were read since. Anyone who leads the project may have stopped it, or approved the paper anew. */
export const stillOpens = (made: Made, links: readonly { id: string; state: string }[] | undefined): boolean => !links?.some((l) => l.id === made.id && l.state !== 'live');

/** What the sheet shows, kept in the page's address after the hash, so a view can be opened, reloaded and sent as it is. */
export interface View {
  /** `track/story`. */
  story: string;
  lang: 'en' | 'ar';
  look: 'light' | 'dark';
  /** The reader's text size, in hundredths of the usual. */
  text: number;
  width: number;
}

export const WIDTHS = [1440, 820, 390] as const;
export const TEXTS = [100, 130, 200] as const;

export function toHash(view: View, alone = false): string {
  return `#${new URLSearchParams({ ...(alone ? { alone: '1' } : {}), story: view.story, lang: view.lang, look: view.look, text: String(view.text), width: String(view.width) })}`;
}

export function fromHash(hash: string, first: string): { view: View; alone: boolean } {
  const given = new URLSearchParams(hash.slice(1));
  return {
    // Alone, the story has the window; otherwise it stands in a frame under the sheet's own line of choices.
    alone: given.has('alone'),
    view: {
      story: given.get('story') ?? first,
      lang: given.get('lang') === 'ar' ? 'ar' : 'en',
      look: given.get('look') === 'dark' ? 'dark' : 'light',
      text: Number(given.get('text')) || 100,
      width: Number(given.get('width')) || WIDTHS[0],
    },
  };
}

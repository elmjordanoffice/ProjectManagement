import { createContext, useContext, useLayoutEffect, type RefObject } from 'react';

/** The sheet a page is being drawn on, in points, while it is printed. Null on a screen. */
export interface OnPaper {
  sheet: { width: number; height: number } | null;
  /** How often the page was drawn in one go for a width that nothing has told its parts yet; nought until something is printed. */
  drawn: number;
}

export const ON_SCREEN: OnPaper = { sheet: null, drawn: 0 };

export const DrawnContext = createContext(0);

/**
 * For a part that keeps the width it was told. A browser tells a new one a few frames later, and a page that is being printed
 * has none: it is read again each time the page is drawn for its sheet.
 */
export function useWidthOnPaper(part: RefObject<unknown>, keep: (width: number) => void): void {
  const drawn = useContext(DrawnContext);
  useLayoutEffect(() => {
    if (drawn && part.current) keep((part.current as HTMLElement).offsetWidth);
  }, [drawn]);
}

import { createContext, useContext } from 'react';

export interface ShellControls {
  openPalette: () => void;
  deputyOpen: boolean;
  toggleDeputy: () => void;
  openAbout: () => void;
  /** The keyboard shortcuts sheet (UX-34). */
  openShortcuts: () => void;
  /** Scrolls the page to this offset from its top: the phone's outline opening on today's work (UX-09). */
  scrollPage: (y: number, animated?: boolean) => void;
  /** The New project sheet, over the current page (docs/delivery-and-agile.md section 4.2). */
  openNewProject: () => void;
}

export const ShellContext = createContext<ShellControls>({
  openPalette: () => undefined,
  deputyOpen: false,
  toggleDeputy: () => undefined,
  openAbout: () => undefined,
  openShortcuts: () => undefined,
  scrollPage: () => undefined,
  openNewProject: () => undefined,
});

export function useShell(): ShellControls {
  return useContext(ShellContext);
}

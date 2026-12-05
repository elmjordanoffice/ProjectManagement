import { createContext, useContext } from 'react';

export interface ShellControls {
  openPalette: () => void;
  deputyOpen: boolean;
  toggleDeputy: () => void;
  openAbout: () => void;
}

export const ShellContext = createContext<ShellControls>({
  openPalette: () => undefined,
  deputyOpen: false,
  toggleDeputy: () => undefined,
  openAbout: () => undefined,
});

export function useShell(): ShellControls {
  return useContext(ShellContext);
}

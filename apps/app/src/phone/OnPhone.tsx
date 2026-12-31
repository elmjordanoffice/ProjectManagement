import type { ReactNode } from 'react';

/** Stands round every page, for what only the phone app needs (`OnPhone.native.tsx`): in a browser there is nothing round them. */
export const OnPhone = ({ children }: { children: ReactNode }): ReactNode => children;

/** At sign-in, which server that is: in a browser its address is what opened the page. */
export const WhichServer = (): ReactNode => null;

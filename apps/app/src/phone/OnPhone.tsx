import type { ReactNode } from 'react';

/** Stands round every page, for what only the phone app needs (`OnPhone.native.tsx`): in a browser there is nothing round them. */
export const OnPhone = ({ children }: { children: ReactNode }): ReactNode => children;

/** Which server that is, at sign-in and where it doesn't answer: in a browser its address is what opened the page. */
export const WhichServer = (_: { at?: 'signIn' | 'trouble' }): ReactNode => null;

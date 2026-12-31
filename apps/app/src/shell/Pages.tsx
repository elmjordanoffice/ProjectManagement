import type { ReactNode } from 'react';
import { Navigator, Slot } from 'expo-router';

/** The page's place in the frame (`Shell`): here the frame has one, and in the apps every page brings its own. */
export { PageHost as PageRoom } from './PageHost';

/** What stands where a page would, and isn't one. */
export function NoPageOfItsOwn({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The router round the frame, which gets the page that is open: a page is left out while its code isn't here, and which page is open must not go with it. */
export function Pages({ children }: { children: (page: ReactNode) => ReactNode }) {
  return <Navigator>{children(<Slot />)}</Navigator>;
}

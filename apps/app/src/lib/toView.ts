import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import { ways } from '../kit/ways';
import { isWeb } from '../ui/web';

/**
 * To another view of a page, at an address of its own. On the web each is a step of the browser's way back, and is left for as a
 * link's page is, once its code is there: until then it would be a blank. In the apps the pages lie on each other, so the view
 * takes the place of the one it stood beside, and the way back still leaves the page.
 */
export function useToView(): (href: string) => void {
  const router = useRouter();
  return useCallback(
    (href) => {
      if (!isWeb) return router.replace(href as Href);
      ways.near(href, 'down');
      ways.go(href, (ready) => router.push(href as Href, { inTransition: ready }));
    },
    [router],
  );
}

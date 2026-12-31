import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import { isWeb } from '../ui/web';

/**
 * To another view of a page, at an address of its own. On the web each is a step of the browser's way back. In the apps the pages
 * lie on each other, so the view takes the place of the one it stood beside, and the way back still leaves the page.
 */
export function useToView(): (href: string) => void {
  const router = useRouter();
  return useCallback((href) => (isWeb ? router.push(href as Href) : router.replace(href as Href)), [router]);
}

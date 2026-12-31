/**
 * The address of the page that asks for it, and what is asked of that page. A browser holds one page at a time. In the apps the
 * page a person came from stays drawn under the one that is open, so that a finger can pull it back into sight, and it has to go
 * on reading its own address and not the open page's (`here.native.ts`). So nothing in this folder asks the router itself.
 */
export { useGlobalSearchParams, usePathname } from 'expo-router';

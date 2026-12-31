import { useSyncExternalStore, type ReactNode } from 'react';

/** Stands in for the app's router in the sheet. Where a press led is on the page's root, for whoever tests it: `data-went`. */
export const went = (href: unknown): void => {
  document.documentElement.dataset.went = String(href);
  const to = walks[String(href)];
  if (!to) return;
  const [path, asks] = to.split('?');
  place = { path: path!, params: Object.fromEntries(new URLSearchParams(asks)) };
  for (const tell of watching) tell();
};

/** Where the links of a story with several pages lead: each link's address, and the page that it opens. */
let walks: Readonly<Record<string, string>> = {};
export const walksTo = (pages: typeof walks): void => {
  walks = pages;
};

type Params = Record<string, string>;
interface Place {
  path: string;
  params: Params;
}

/** The address a story's page stands at. */
let place: Place = { path: '/', params: {} };
const watching = new Set<() => void>();
export const standAt = (path: string, params: Params = {}): void => {
  place = { path, params };
};
const usePlace = (): Place =>
  useSyncExternalStore(
    (tell) => {
      watching.add(tell);
      return () => watching.delete(tell);
    },
    () => place,
  );

/** What a page writes in its own address holds, as in the app: a panel that is opened by it closes when another takes its place. */
const setParams = (some: Record<string, unknown>): void => {
  const params = Object.fromEntries(Object.entries({ ...place.params, ...some }).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)]])));
  place = { ...place, params };
  for (const tell of watching) tell();
};

const router = { navigate: went, push: went, replace: went, back: () => went('back'), canGoBack: () => true, setParams };

export const useRouter = () => router;
export const usePathname = () => usePlace().path;
export const useLocalSearchParams = () => usePlace().params;
export const useGlobalSearchParams = () => usePlace().params;
export const useUnstableGlobalHref = () => {
  const { path, params } = usePlace();
  return Object.keys(params).length ? `${path}?${new URLSearchParams(params)}` : path;
};
export const useFocusEffect = () => undefined;
export function Redirect({ href }: { href: unknown }) {
  went(href);
  return null;
}
/** A story is one page: the frame's own code asks for the router round it (`shell/Pages`), and here there is none. */
export const Navigator = ({ children }: { children?: ReactNode }) => children;
export const Slot = () => null;

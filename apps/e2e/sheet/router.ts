/** Stands in for the app's router in the sheet. Where a press led is on the page's root, for whoever tests it: `data-went`. */
export const went = (href: unknown): void => {
  document.documentElement.dataset.went = String(href);
};

const router = { navigate: went, push: went, replace: went, back: () => went('back'), canGoBack: () => true, setParams: () => undefined };

/** The address a story's page stands at. */
let place: { path: string; params: Record<string, string> } = { path: '/', params: {} };
export const standAt = (path: string, params: Record<string, string> = {}): void => {
  place = { path, params };
};

export const useRouter = () => router;
export const usePathname = () => place.path;
export const useLocalSearchParams = () => place.params;
export const useGlobalSearchParams = () => place.params;
export const useUnstableGlobalHref = () => (Object.keys(place.params).length ? `${place.path}?${new URLSearchParams(place.params)}` : place.path);
export const useFocusEffect = () => undefined;
export function Redirect({ href }: { href: unknown }) {
  went(href);
  return null;
}

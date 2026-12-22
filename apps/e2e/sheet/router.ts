/** Stands in for the app's router in the sheet. Where a press led is on the page's root, for whoever tests it: `data-went`. */
const went = (href: unknown): void => {
  document.documentElement.dataset.went = String(href);
};

const router = { navigate: went, push: went, replace: went, back: () => went('back') };

export const useRouter = () => router;

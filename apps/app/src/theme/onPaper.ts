import { ON_SCREEN, type OnPaper } from './sheet';

/** Only a browser prints the page itself (`onPaper.web.ts`). */
export const useOnPaper = (): OnPaper => ON_SCREEN;

import { DIMS } from './carry';

/** What doesn't hang on the row under the thumb steps back this far, and can still be read. */
const BACK = 0.6;
const LINE = '[data-slides] [role=listitem]';

/** What a held row does to itself and to the rows that don't hang on it (`useSlide.ts`), said to the browser once: no row is drawn again for it. */
export function SlideStyle({ raised, shadow, still }: { raised: string; shadow: string; still: boolean }) {
  return (
    <style>{`${LINE} [data-row]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
${still ? '' : `${LINE}{transition:opacity ${DIMS}ms linear,translate 220ms cubic-bezier(.2,.9,.3,1),box-shadow ${DIMS}ms linear,background-color ${DIMS}ms linear,border-radius ${DIMS}ms linear}`}
[data-slides=on] [role=listitem]:not([data-lifted],[data-hangs]){opacity:${BACK}}
${LINE}[data-lifted]{content-visibility:visible!important;z-index:6;border-radius:24px;background-color:${raised};box-shadow:${shadow};translate:0 calc(var(--rises, 0px) - 3px)}
${LINE}[data-lifted]>[data-row]{border-radius:inherit}`}</style>
  );
}

import { DIMS, QUIET } from './carry';

const LINE = '[data-slides] [role=listitem]';

/** What a held row does to itself and to the bars that don't hang on it (`useSlide.ts`), said to the browser once: no row is drawn again for it. With more contrast every bar keeps its tone. */
export function SlideStyle({ raised, shadow, still, firm }: { raised: string; shadow: string; still: boolean; firm: boolean }) {
  const slowly = `${LINE}{transition:translate 220ms cubic-bezier(.2,.9,.3,1),box-shadow ${DIMS}ms linear,background-color ${DIMS}ms linear,border-radius ${DIMS}ms linear}
${LINE} [data-marks]{transition:opacity ${DIMS}ms linear}`;
  return (
    <style>{`${LINE} [data-row]{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
${still ? '' : slowly}
${firm ? '' : `[data-slides=on] [role=listitem]:not([data-lifted],[data-hangs]) [data-marks]{opacity:${QUIET}}`}
${LINE}[data-lifted]{content-visibility:visible!important;z-index:6;border-radius:24px;background-color:${raised};box-shadow:${shadow};translate:0 calc(var(--rises, 0px) - 3px)}
${LINE}[data-lifted]>[data-row]{border-radius:inherit}`}</style>
  );
}

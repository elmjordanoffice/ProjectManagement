import { useLayoutEffect, useState, type RefObject } from 'react';
import { bendKey, bendMap, bendOf, canBend, shelf, type PaneSize } from './bend';

/** How long a pane keeps its size before it is bent again. While it changes it has no bend. */
const SETTLED = 140;
const SVG = 'http://www.w3.org/2000/svg';

const bends = typeof navigator !== 'undefined' && canBend(navigator.userAgent);

function element(name: string, attributes: Record<string, string | number>, ...inside: Element[]): Element {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...inside);
  return node;
}

/** The drawing every filter of the page lives in. It shows nothing. */
let home: Element | null = null;
function filters(): Element {
  if (!home?.isConnected) {
    home = element('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
    document.body.append(home);
  }
  return home;
}

function picture(size: PaneSize): string {
  const map = bendMap(size);
  const canvas = document.createElement('canvas');
  canvas.width = map.width;
  canvas.height = map.height;
  canvas.getContext('2d')?.putImageData(new ImageData(map.data, map.width, map.height), 0, 0);
  return canvas.toDataURL();
}

const ONLY = { red: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', green: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', blue: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' };

/** What pulls the picture in by the map: at once, or each of its three colours a little more or less than the next, laid over one another again. */
function pulls(strength: number, parting: number): Element[] {
  const pull = (more: number, result: string) => element('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (strength * more).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result });
  if (!parting) return [pull(1, 'pulled')];
  const colours = ([['red', 1 + parting], ['green', 1], ['blue', 1 - parting]] as const).flatMap(([colour, more]) => [pull(more, `${colour}-all`), element('feColorMatrix', { in: `${colour}-all`, type: 'matrix', values: ONLY[colour], result: colour })]);
  return [...colours, element('feBlend', { in: 'red', in2: 'green', mode: 'screen', result: 'warm' }), element('feBlend', { in: 'warm', in2: 'blue', mode: 'screen' })];
}

/** The filter of a size, a corner and a parting. */
function filter(size: PaneSize) {
  const id = `bend-${bendKey(size)}`;
  const { strength } = bendOf(size);
  const href = picture(size);
  const box = { x: 0, y: 0, width: size.width, height: size.height };
  const node = element(
    'filter',
    { id, 'color-interpolation-filters': 'sRGB', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', ...box },
    element('feImage', { ...box, href, preserveAspectRatio: 'none', result: 'map' }),
    ...pulls(strength, size.parting),
  );
  filters().append(node);
  // A filter whose map isn't there yet would push everything aside, so a pane waits for it.
  const map = new Image();
  map.src = href;
  return { url: `url(#${id})`, node, ready: map.decode().catch(() => undefined) };
}

const made = shelf(filter, ({ node }) => node.remove());

const WHOLE = 'whole';

/**
 * What a blur as wide as a panel's goes through where nothing bends it, as a `url()`. Chromium's thins out near the edges of
 * a pane on a dense screen, and the page would show through there as it is: this makes every point of it solid again.
 */
export function useWhole(on: boolean): string | null {
  const needed = on && bends;
  useLayoutEffect(() => {
    if (!needed || document.getElementById(WHOLE)) return;
    filters().append(element('filter', { id: WHOLE, 'color-interpolation-filters': 'sRGB', x: 0, y: 0, width: 1, height: 1 }, element('feColorMatrix', { type: 'matrix', values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1' })));
  }, [needed]);
  return needed ? `url(#${WHOLE})` : null;
}

/** The bend for an element, as the `url()` its `backdrop-filter` asks for: null where there is none, or none yet. */
export function useBend(ref: RefObject<HTMLElement | null>, corner: number, parting: number | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const bent = parting !== null && bends;
  useLayoutEffect(() => {
    const node = ref.current;
    if (parting === null || !bends || !node) return;
    let size: PaneSize | null = null;
    let later: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const put = () => {
      if (size) made.give(size);
      size = null;
    };
    const build = (width: number, height: number) => {
      put();
      const now: PaneSize = { width, height, corner: Math.min(corner, width / 2, height / 2), parting };
      size = now;
      const bend = made.take(now);
      void bend.ready.then(() => {
        if (live && size === now) setUrl(bend.url);
      });
    };
    let first = true;
    // The size of its own box, so a pane that grows by a transform is measured once.
    const watch = new ResizeObserver(() => {
      const [width, height] = [Math.ceil(node.offsetWidth), Math.ceil(node.offsetHeight)];
      if (!width || !height || (size?.width === width && size.height === height)) return;
      clearTimeout(later);
      if (first) build(width, height);
      else {
        // The filter of another size would cut what is behind, or leave it short.
        setUrl(null);
        put();
        later = setTimeout(() => build(width, height), SETTLED);
      }
      first = false;
    });
    watch.observe(node);
    return () => {
      live = false;
      clearTimeout(later);
      watch.disconnect();
      put();
      setUrl(null);
    };
  }, [ref, corner, parting]);
  return bent ? url : null;
}

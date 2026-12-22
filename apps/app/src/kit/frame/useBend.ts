import { useLayoutEffect, useState, type RefObject } from 'react';
import { bendKey, bendMap, bendOf, canBend, PARTING, shelf, type PaneSize } from './bend';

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

/** The filter of a size and corner: each of the three colours is pulled in by the map a little more or less than the next, and they are laid over one another again. */
function filter(size: PaneSize) {
  const id = `bend-${bendKey(size)}`;
  const { strength } = bendOf(size);
  const href = picture(size);
  const box = { x: 0, y: 0, width: size.width, height: size.height };
  const pulled = ([['red', 1 + PARTING], ['green', 1], ['blue', 1 - PARTING]] as const).flatMap(([colour, more]) => [
    element('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (strength * more).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: `${colour}-all` }),
    element('feColorMatrix', { in: `${colour}-all`, type: 'matrix', values: ONLY[colour], result: colour }),
  ]);
  const node = element(
    'filter',
    { id, 'color-interpolation-filters': 'sRGB', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', ...box },
    element('feImage', { ...box, href, preserveAspectRatio: 'none', result: 'map' }),
    ...pulled,
    element('feBlend', { in: 'red', in2: 'green', mode: 'screen', result: 'warm' }),
    element('feBlend', { in: 'warm', in2: 'blue', mode: 'screen' }),
  );
  filters().append(node);
  // A filter whose map isn't there yet would push everything aside, so a pane waits for it.
  const map = new Image();
  map.src = href;
  return { url: `url(#${id})`, node, ready: map.decode().catch(() => undefined) };
}

const made = shelf(filter, ({ node }) => node.remove());

/** The bend for an element, as the `url()` its `backdrop-filter` asks for: null where there is none, or none yet. */
export function useBend(ref: RefObject<HTMLElement | null>, corner: number, on: boolean): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const bent = on && bends;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!bent || !node) return;
    let size: PaneSize | null = null;
    let later: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const put = () => {
      if (size) made.give(size);
      size = null;
    };
    const build = (width: number, height: number) => {
      put();
      const now: PaneSize = { width, height, corner: Math.min(corner, width / 2, height / 2) };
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
  }, [ref, corner, bent]);
  return bent ? url : null;
}

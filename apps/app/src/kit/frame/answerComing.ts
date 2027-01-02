/**
 * An answer has come, in a browser. It can be read and pressed from the first frame on. What it stands in grows with it, it
 * comes up into its place, and meanwhile a line is drawn under the words that answer, the way they are read, as fast as the eye
 * goes over them. What said that the question was being read goes out where it stood.
 */
import { movement } from '@almodeer/tokens';
import { asItLooked } from '../parts/looked';
import { Unfolding } from '../parts/unfolding';
import { inStep } from './inStep';
import { LEAVING } from './smooth';

const COMES = { from: 8, takes: 200 };
/** What said that it was being read is gone in this time, and the answer comes once it is nearly out, so that the two are never read over one another. */
const GOES = 75;
const NEARLY = 32;
/** Milliseconds for each point of the line, and how long after the answer it begins. */
const PACE = 1.3;
const AFTER = 80;

/** Something of this moment alone, over the answer and out of reach. */
function over(style: Partial<CSSStyleDeclaration>): HTMLElement {
  const layer = document.createElement('div');
  layer.setAttribute(LEAVING, '');
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  Object.assign(layer.style, { position: 'absolute', inset: '0', pointerEvents: 'none' }, style);
  return layer;
}

/** Seen in this order: the lines of each part, from its first word on. */
function linesIn(box: HTMLElement, parts: readonly HTMLElement[]): HTMLElement {
  const { x, y } = box.getBoundingClientRect();
  const layer = over({});
  for (const part of parts) {
    const { backgroundImage, backgroundSize, direction } = getComputedStyle(part);
    const high = parseFloat(backgroundSize.split(' ')[1]!);
    for (const { x: from, width, bottom } of part.getClientRects()) {
      const line = document.createElement('div');
      Object.assign(line.style, { position: 'absolute', inset: `${bottom - high - y}px auto auto ${from - x}px`, width: `${width}px`, height: `${high}px`, backgroundImage, transformOrigin: direction === 'rtl' ? '100% 0' : '0 0' });
      layer.append(line);
    }
  }
  return layer;
}

export class AnswerComing {
  /** What it stands in, on its way to its new size. */
  private readonly folding = new Unfolding();
  private playing: Animation[] = [];
  private layers: HTMLElement[] = [];
  private parts: { node: HTMLElement; size: string }[] = [];
  /** What stands there before the first answer: a line that says that the question is being read. */
  private first: HTMLElement | null = null;

  /** The page is about to draw something else there: the answer, where `reads` stood, or a question that is asked again. */
  changes(box: HTMLElement, reads: boolean): void {
    this.ends();
    if (!reads) return this.folding.changes(box);
    this.folding.widens(box);
    const { width } = box.getBoundingClientRect();
    this.first = over({ inset: '0 0 auto', width: `${width}px`, boxSizing: 'border-box', padding: getComputedStyle(box).padding });
    this.first.append(...asItLooked(box).children);
  }

  /** It has drawn it. */
  changed(box: HTMLElement, answered: boolean, still: boolean): void {
    const { first } = this;
    this.first = null;
    const words = [...box.children].filter((node): node is HTMLElement => node instanceof HTMLElement);
    if (still) {
      this.folding.clear();
      for (const node of words) this.plays(node, [{ opacity: 0 }, { opacity: 1 }], { duration: movement.reducedFade, easing: 'linear' });
      return this.last();
    }
    if (first) this.folding.wide();
    else this.folding.changed(box);
    if (first) {
      this.lays(box, first);
      this.plays(first, [{ opacity: 1 }, { opacity: 0 }], { duration: GOES, easing: 'linear', fill: 'forwards' });
    }
    if (!answered) {
      inStep(this.playing);
      return this.last();
    }
    const answers = [...box.querySelectorAll<HTMLElement>('[data-answers]')];
    const lines = linesIn(box, answers);
    this.parts = answers.map((node) => ({ node, size: node.style.backgroundSize }));
    for (const { node } of this.parts) node.style.backgroundSize = '0 0';
    this.lays(box, lines);
    for (const node of [...words, lines]) this.plays(node, [{ opacity: 0, transform: `translateY(${COMES.from}px)` }, { opacity: 1, transform: 'none' }], { delay: first ? NEARLY : 0, duration: COMES.takes, easing: 'ease-out', fill: 'backwards' });
    // The words come as the room for them does. The lines under them are drawn by themselves.
    inStep(this.playing);
    let at = AFTER;
    for (const line of lines.children as HTMLCollectionOf<HTMLElement>) {
      const takes = parseFloat(line.style.width) * PACE;
      this.plays(line, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { delay: at, duration: takes, easing: 'linear', fill: 'both' });
      at += takes;
    }
    this.last();
  }

  /** All of it stands as the page has it. */
  readonly ends = (): void => {
    window.removeEventListener('resize', this.ends);
    this.folding.clear();
    this.stops();
  };

  /** The answer alone is there. What it stands in may still be on its way. */
  private readonly stops = (): void => {
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
    for (const layer of this.layers) layer.remove();
    this.layers = [];
    for (const { node, size } of this.parts) node.style.backgroundSize = size;
    this.parts = [];
  };

  private lays(box: HTMLElement, layer: HTMLElement): void {
    box.append(layer);
    this.layers.push(layer);
  }

  private plays(node: HTMLElement, frames: Keyframe[], how: KeyframeAnimationOptions): void {
    this.playing.push(node.animate(frames, how));
  }

  /** It is over with the last of them. */
  private last(): void {
    const end = (one: Animation) => Number(one.effect!.getComputedTiming().endTime);
    const [last] = [...this.playing].sort((a, b) => end(b) - end(a));
    if (last) last.onfinish = this.stops;
    window.addEventListener('resize', this.ends);
  }
}

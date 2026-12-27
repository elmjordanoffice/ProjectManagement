/**
 * The days of a ruler on their way under the mark, in a browser. While they move the ruler is drawn with more of them past each
 * end, and what was drawn is only moved: all the days as one, and each of their words to where the layout has it for that part of
 * a day. When they stand it is drawn as it always is.
 */
import { rulerPitch, rulerWords, type RulerMoving } from '@almodeer/charts';
import { lasts, type Going } from '../../kit/frame/smooth';
import { roll, rolled, rolledAt, type Roll, type ROLLS } from './rolling';
import type { RulerDrawn } from './RulerDays';

/** So many days are ready past each end while a hand has them, and at least so many past where they are. */
const READY = 24;
const SPARE = 2;
/** A day further away than this many widths of the ruler is there at once: the days between would only be a blur. */
const FAR = 2;

/** The ruler as the page has it now. */
interface Stands {
  /** The day in the middle once they stand; null before the ruler has been measured. */
  to: number | null;
  width: number;
  still: boolean;
  rtl: boolean;
  today: string;
  moving: RulerMoving | null;
}

const covers = (moving: RulerMoving | null, ...days: number[]): moving is RulerMoving => !!moving && days.every((day) => Math.abs(day - moving.centre) <= moving.more - SPARE);

export class RulerRolls {
  private now: Stands | null = null;
  /** The day in the middle, while nothing is on its way by itself. */
  private way = 0;
  private held = false;
  /** How the hand let go of them, until they are on their way. */
  private letGo: { speed: number; how: keyof typeof ROLLS } | null = null;
  private run: { of: Roll; clock: Animation } | null = null;
  /** What moves them. It holds them where they came to until the page has drawn them there. */
  private playing: Animation[] = [];

  constructor(
    private readonly box: () => HTMLElement,
    private readonly drawn: () => RulerDrawn,
    private readonly show: (moving: RulerMoving | null) => void,
  ) {}

  takes(): number | null {
    if (!this.now || this.now.to === null) return null;
    this.held = true;
    this.way = this.going().way;
    this.stops();
    this.follows(this.way);
    return this.way;
  }

  follows(way: number): void {
    this.way = way;
    if (covers(this.now?.moving ?? null, way)) this.places();
    else this.show({ centre: Math.round(way), more: READY });
  }

  lets(speed: number, how: keyof typeof ROLLS): void {
    if (!this.held) return;
    this.held = false;
    this.letGo = { speed, how };
    // The page may have had this day all along, and then has nothing to say.
    const { moving } = this.now!;
    this.show(moving && { ...moving });
  }

  /** The page has drawn the ruler. What it holds is measured once more before it is seen, and moved then. */
  stands(now: Stands): void {
    const { now: was } = this;
    this.now = now;
    const { to, width, still, rtl, today } = now;
    if (to === null) return;
    const other = !was || was.to === null || was.width !== width || was.rtl !== rtl || was.today !== today;
    if (this.held && !other && !still) return queueMicrotask(this.places);
    if (other || still) this.held = false;
    if (other || still || Math.abs(to - this.going().way) * this.pitch() > FAR * width) return this.rests(to);
    this.goes(to);
  }

  /** They stand where the page has them, and nothing of this is left. */
  readonly ends = (): void => {
    this.stops();
    for (const node of this.nodes()) node.style.transform = node.style.opacity = '';
    const { days } = this;
    if (days) days.style.transform = '';
  };

  private rests(to: number): void {
    this.run = null;
    this.way = to;
    this.letGo = null;
    if (this.now!.moving) this.show(null);
    else this.ends();
  }

  private goes(to: number): void {
    const { moving } = this.now!;
    if (this.run?.of.to === to && !this.letGo) return;
    const { way, speed } = this.going();
    if (!this.run && !this.letGo && way === to) return this.rests(to);
    if (!covers(moving, way, to)) return this.show({ centre: Math.round((way + to) / 2), more: Math.ceil(Math.abs(to - way) / 2) + SPARE + 1 });
    const { letGo } = this;
    this.letGo = null;
    const of = roll({ way, speed: letGo?.speed ?? speed }, to, letGo?.how ?? 'given', this.pitch());
    queueMicrotask(() => {
      if (this.now?.moving === moving && !this.held) this.plays(of, moving);
    });
  }

  private plays(of: Roll, moving: RulerMoving): void {
    this.ends();
    const frames = rolled(of, this.pitch());
    const timing = { duration: lasts(frames.length), easing: 'linear', fill: 'both' } as const;
    const all = frames.map((way) => this.placesAt(way, moving));
    const words = this.nodes().map((node) => node.animate(all.map(({ words }) => words.get(node.dataset.word!) ?? { transform: 'none', opacity: '0' }), timing));
    const clock = this.days?.animate(all.map(({ days }) => ({ transform: days })), timing);
    this.playing = clock ? [clock, ...words] : words;
    if (!clock) return this.rests(of.to);
    clock.onfinish = () => this.rests(of.to);
    this.run = { of, clock };
  }

  private readonly places = (): void => {
    const { now, days } = this;
    if (!this.held || !now?.moving || !days) return;
    const at = this.placesAt(this.way, now.moving);
    days.style.transform = at.days;
    for (const node of this.nodes()) Object.assign(node.style, at.words.get(node.dataset.word!) ?? { opacity: '0' });
  };

  /** How far everything stands from where it is drawn, with this day in the middle. */
  private placesAt(way: number, moving: RulerMoving): { days: string; words: Map<string, { transform: string; opacity: string }> } {
    const { room, data } = this.drawn();
    const drawn = new Map(rulerWords(room, data, moving).map(({ key, s }) => [key, s]));
    const right = this.now!.rtl ? -1 : 1;
    return {
      days: `translateX(${((moving.centre - way) * this.pitch()).toFixed(2)}px)`,
      words: new Map(rulerWords(room, data, { ...moving, centre: way }).map(({ key, s, seen }) => [key, { transform: `translateX(${(right * (s - (drawn.get(key) ?? s))).toFixed(2)}px)`, opacity: seen.toFixed(3) }])),
    };
  }

  private going(): Going {
    const { run } = this;
    return run ? rolledAt(run.of, Number(run.clock.currentTime ?? 0)) : { way: this.way, speed: 0 };
  }

  private stops(): void {
    this.run = null;
    for (const one of this.playing) {
      one.onfinish = null;
      one.cancel();
    }
    this.playing = [];
  }

  private pitch(): number {
    return rulerPitch(this.drawn().room.scale);
  }
  /** The days as one: they are turned round with their picture where the page is read from the right. */
  private get days(): SVGElement | null {
    return this.box().querySelector('svg');
  }
  private nodes(): HTMLElement[] {
    return [...this.box().querySelectorAll<HTMLElement>('[data-word]')];
  }
}

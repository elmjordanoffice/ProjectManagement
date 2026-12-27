/** Answering the second opinion on a plan: what each press does to the plan's words and to the point, and how it is taken back. */
import { useMemo, useRef, useState } from 'react';
import { useLanding } from '../kit';
import { ofThisPress, type ThisPress } from '../lib/fromPanel';
import { pointCards, type PointCard } from './points';
import { withWords, type Put } from './putting';
import type { Desk } from './usePlan';
import { newItem } from './sheet/Lines';

/** Words that weren't kept settle nothing. */
const UNKEPT = new Error('notSaved');

export interface Points {
  cards: readonly PointCard[];
  open: number;
  /** The points of one card are being answered. */
  busy: string | null;
  failed: { card: string; error: unknown } | null;
  /** Puts a line in the section, or a further sentence in its words, and settles the point. Each of them says whether it was kept. */
  add: (card: PointCard, words: string) => Promise<boolean>;
  /** Writes the line, or the section's words, anew, and settles the point. */
  change: (card: PointCard, words: string) => Promise<boolean>;
  accept: (card: PointCard) => Promise<boolean>;
  refuse: (card: PointCard, reason: string) => Promise<boolean>;
  undo: (card: PointCard) => Promise<boolean>;
}

export function usePoints(desk: Desk): Points {
  const land = useLanding();
  const { page, version, answer, write, flush, leaveOpen } = desk;
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Points['failed']>(null);
  const put = useRef(new Map<string, Put>());
  // The cards keep the places that the plan as it was saved gives them, so none jumps while a line is typed.
  const cards = useMemo(() => pointCards(page.kind, version.content, page.points, page.fromRegister), [page.kind, version.content, page.points, page.fromRegister]);
  const { sections } = desk.content;

  const doing = async (card: PointCard, work: (own: ThisPress) => Promise<void>) => {
    if (busy) return false;
    const own = ofThisPress();
    setBusy(card.id);
    setFailed(null);
    try {
      await work(own);
      land(`note:${card.id}`);
      return true;
    } catch (error) {
      if (error === UNKEPT) own.stops(false);
      setFailed({ card: card.id, error });
      return false;
    } finally {
      setBusy(null);
    }
  };
  const settle = async (card: PointCard, own: ThisPress) => {
    if (!(await flush())) throw UNKEPT;
    await own.sends(() => answer.mutateAsync({ points: card.points.filter((p) => p.response === 'open'), response: 'accepted' }));
  };

  return {
    cards,
    open: cards.reduce((n, card) => n + card.open, 0),
    busy,
    failed,
    accept: (card) => doing(card, (own) => settle(card, own)),
    add: (card, words) =>
      doing(card, async (own) => {
        const next = withWords(card.section, sections[card.section], words, newItem, put.current.get(card.id));
        if (next) write(card.section, next.value);
        if (next?.put) put.current.set(card.id, next.put);
        await settle(card, own);
      }),
    change: (card, words) =>
      doing(card, async (own) => {
        const value = sections[card.section];
        // Changed again because the answer wasn't kept: taking it back leads to what it said before the first time.
        const before = put.current.get(card.id);
        const was = before && 'was' in before ? before.was : null;
        if (value?.block === 'text') {
          put.current.set(card.id, { section: card.section, id: '', was: was ?? value.text });
          write(card.section, { ...value, text: words });
        } else if (value?.block === 'list') {
          const item = value.items.find((i) => i.id === card.entryId);
          if (item) {
            put.current.set(card.id, { section: card.section, id: item.id, was: was ?? item.text });
            write(card.section, { ...value, items: value.items.map((i) => (i.id === item.id ? { ...i, text: words } : i)) });
          }
        }
        await settle(card, own);
      }),
    refuse: (card, reason) =>
      doing(card, async () => {
        await answer.mutateAsync({ points: card.points.filter((p) => p.response === 'open'), response: 'dismissed', reason });
      }),
    undo: (card) =>
      doing(card, async (own) => {
        const of = put.current.get(card.id);
        const value = of ? sections[of.section] : undefined;
        if (of && value?.block === 'list' && 'id' in of) {
          write(of.section, { ...value, items: 'was' in of ? value.items.map((i) => (i.id === of.id ? { ...i, text: of.was } : i)) : value.items.filter((i) => i.id !== of.id) });
        } else if (of && value?.block === 'text') {
          if ('was' in of) write(of.section, { ...value, text: of.was });
          else if ('words' in of && value.text.endsWith(of.words)) write(of.section, { ...value, text: value.text.slice(0, -of.words.length) });
        }
        put.current.delete(card.id);
        leaveOpen(card.points);
        await flush();
        await own.sends(() => answer.mutateAsync({ points: card.points.filter((p) => p.response !== 'open'), response: 'open' }));
      }),
  };
}

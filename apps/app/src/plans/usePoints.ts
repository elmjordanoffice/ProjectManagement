/** Answering the second opinion on a plan: what each press does to the plan's words and to the point, and how it is taken back. */
import { useMemo, useRef, useState } from 'react';
import { useLanding } from '../kit';
import { pointCards, type PointCard } from './points';
import type { Desk } from './usePlan';
import { newItem } from './sheet/Lines';

/** What a press put into the plan, so that taking it back takes that out too. */
type Put = { section: string; id: string } | { section: string; words: string } | { section: string; id: string; was: string };

export interface Points {
  cards: readonly PointCard[];
  open: number;
  /** The points of one card are being answered. */
  busy: string | null;
  failed: { card: string; error: unknown } | null;
  /** Puts a line in the section, or a further sentence in its words, and settles the point. */
  add: (card: PointCard, words: string) => Promise<void>;
  /** Writes the line, or the section's words, anew, and settles the point. */
  change: (card: PointCard, words: string) => Promise<void>;
  accept: (card: PointCard) => Promise<void>;
  refuse: (card: PointCard, reason: string) => Promise<void>;
  undo: (card: PointCard) => Promise<void>;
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

  const doing = async (card: PointCard, work: () => Promise<void>) => {
    if (busy) return;
    setBusy(card.id);
    setFailed(null);
    try {
      await work();
      land(`note:${card.id}`);
    } catch (error) {
      setFailed({ card: card.id, error });
    } finally {
      setBusy(null);
    }
  };
  const settle = async (card: PointCard) => {
    // Words that weren't kept settle nothing: the page says why beside them.
    if (await flush()) await answer.mutateAsync({ points: card.points.filter((p) => p.response === 'open'), response: 'accepted' });
  };

  return {
    cards,
    open: cards.reduce((n, card) => n + card.open, 0),
    busy,
    failed,
    accept: (card) => doing(card, () => settle(card)),
    add: (card, words) =>
      doing(card, async () => {
        const value = sections[card.section];
        if (value?.block === 'list') {
          const item = newItem(words);
          write(card.section, { ...value, items: [...value.items, item] });
          put.current.set(card.id, { section: card.section, id: item.id });
        } else if (value?.block === 'text') {
          const added = value.text.trim() ? ` ${words}` : words;
          write(card.section, { ...value, text: `${value.text.trimEnd()}${added}` });
          put.current.set(card.id, { section: card.section, words: added });
        }
        await settle(card);
      }),
    change: (card, words) =>
      doing(card, async () => {
        const value = sections[card.section];
        if (value?.block === 'text') {
          put.current.set(card.id, { section: card.section, id: '', was: value.text });
          write(card.section, { ...value, text: words });
        } else if (value?.block === 'list') {
          const item = value.items.find((i) => i.id === card.entryId);
          if (item) {
            put.current.set(card.id, { section: card.section, id: item.id, was: item.text });
            write(card.section, { ...value, items: value.items.map((i) => (i.id === item.id ? { ...i, text: words } : i)) });
          }
        }
        await settle(card);
      }),
    refuse: (card, reason) =>
      doing(card, async () => {
        await answer.mutateAsync({ points: card.points.filter((p) => p.response === 'open'), response: 'dismissed', reason });
      }),
    undo: (card) =>
      doing(card, async () => {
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
        await answer.mutateAsync({ points: card.points.filter((p) => p.response !== 'open'), response: 'open' });
      }),
  };
}

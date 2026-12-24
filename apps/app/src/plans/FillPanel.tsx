/** Filling the gaps that a check found, each at its own name, with the contract's words for it where the contract has any. */
import { useState } from 'react';
import { View } from 'react-native';
import { GAP_CELLS, LIMITS } from '@almodeer/domain';
import { clausePlace, interpolate, partsWords, planPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Field, Go, NotSaved, Panel, Quote, useLook, Words } from '../kit';
import type { Point } from './data';
import { sectionWordsIn } from './parts';
import { wordsFor, type Acceptance, type PointCard } from './points';
import { clauseIn } from './refLabel';
import type { Desk } from './usePlan';

interface Given {
  words: string;
  /** Why it is left out; nothing while it isn't. */
  out: string | null;
}

export function FillPanel({ card, desk, why, onClose, onDone }: { card: PointCard; desk: Desk; why: (error: unknown) => string; onClose: () => void; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = planPageWords(locale).fill;
  const column = card.code ? GAP_CELLS[card.code] : undefined;
  const open = card.points.filter((p) => p.response === 'open' && p.entryId);
  const value = desk.content.sections[card.section];
  const cellOf = (p: Point) => (value?.block === 'table' && column ? (value.rows.find((r) => r.id === p.entryId)?.cells[column] ?? '') : '');
  const [given, setGiven] = useState<Record<string, Given>>(() => Object.fromEntries(open.map((p) => [p.id, { words: cellOf(p), out: null }])));
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const put = (p: Point, next: Partial<Given>) => setGiven((was) => ({ ...was, [p.id]: { ...was[p.id]!, ...next } }));
  const filled = open.filter((p) => given[p.id]?.out === null && given[p.id]?.words.trim());
  const left = open.filter((p) => given[p.id]?.out?.trim());
  // The page keeps what was typed, and says why the server hasn't got it.
  const failed = error ?? desk.written.failed;
  if (value?.block !== 'table' || !column) return null;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (filled.length) {
        desk.write(card.section, { ...value, rows: value.rows.map((r) => ({ ...r, cells: { ...r.cells, [column]: given[filled.find((p) => p.entryId === r.id)?.id ?? '']?.words.trim() ?? r.cells[column] ?? '' } })) });
        if (!(await desk.flush())) return;
        await desk.answer.mutateAsync({ points: filled, response: 'accepted' });
      }
      for (const p of left) await desk.answer.mutateAsync({ points: [p], response: 'dismissed', reason: given[p.id]!.out!.trim() });
      onDone();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={pluralise(locale, planPageWords(locale).point.fill, open.length)}
      foot={
        <>
          <Acts>
            <Go waiting={busy} notYet={filled.length + left.length ? null : w.first} onPress={() => void save()}>
              {w.keep}
            </Go>
          </Acts>
          {failed ? <NotSaved error={failed} why={why(failed)} /> : null}
        </>
      }
    >
      <View style={{ rowGap: 28 }}>
        {open.map((p, i) => (
          <One
            key={p.id}
            point={p}
            label={sectionWordsIn(locale, desk.page.kind, card.section).columns?.[column] ?? m.planChecks[p.code!]}
            first={i === 0}
            given={given[p.id]!}
            offered={column === 'acceptance' ? wordsFor(p.subject, desk.page.acceptance) : []}
            language={desk.content.language}
            onPut={(next) => put(p, next)}
          />
        ))}
      </View>
    </Panel>
  );
}

function One({ point, label, first, given, offered, language, onPut }: { point: Point; label: string; first: boolean; given: Given; offered: readonly Acceptance[]; language: 'en' | 'ar'; onPut: (next: Partial<Given>) => void }) {
  const { locale, m } = useLook();
  const w = planPageWords(locale);
  const [asked, setAsked] = useState(false);
  const out = given.out !== null;
  return (
    <View style={{ rowGap: 10 }}>
      <Words weight="600" heading={3} record="whole" balance={false}>
        {point.subject ?? label}
      </Words>
      {out ? (
        <Field label={w.point.refuse.label} kind="lines" focused help={w.point.refuse.help} error={asked && !given.out!.trim() ? m.secondOpinion.reasonRequired : null} onLeave={() => setAsked(true)} value={given.out!} onChange={(said) => onPut({ out: said.slice(0, 1000) })} />
      ) : (
        <Field label={label} kind="lines" focused={first} value={given.words} onChange={(said) => onPut({ words: said.slice(0, LIMITS.longCell) })} />
      )}
      {out || given.words.trim()
        ? null
        : offered.slice(0, 2).map((a) => {
            const at = clauseIn(a.label);
            const place = at && clausePlace(locale, at.clause, at.title);
            return (
              <View key={a.id}>
                <Words as="note" tone="mute">
                  {place ? `${w.fill.from}${locale === 'ar' ? '، ' : ', '}${place}` : w.fill.from}
                </Words>
                <Quote of={{ before: '', key: a.text, after: '', language }} />
                <Acts>
                  <Act small said={interpolate(`${w.fill.use}: {name}`, { name: point.subject ?? label })} onPress={() => onPut({ words: a.text })}>
                    {w.fill.use}
                  </Act>
                </Acts>
              </View>
            );
          })}
      <Acts>
        <Act small said={`${out ? partsWords(locale).undo : w.fill.skip}: ${point.subject ?? label}`} onPress={() => onPut({ out: out ? null : '' })}>
          {out ? partsWords(locale).undo : w.fill.skip}
        </Act>
      </Acts>
    </View>
  );
}

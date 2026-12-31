/** Filling the gaps that a check found, each at its own name, with the contract's words for it where the contract has any. */
import { useState } from 'react';
import { View } from 'react-native';
import { GAP_CELLS, LIMITS } from '@almodeer/domain';
import { clausePlace, correctionWords, interpolate, partsWords, planPageWords, pluralise } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Field, Go, NotSaved, Panel, Quote, useLook, Words } from '../kit';
import { ofThisPress } from '../lib/fromPanel';
import { useStands } from '../registers/Stands';
import { useCorrections, type Correction } from '../registers/useCorrection';
import type { Point } from './data';
import { sectionWordsIn } from './parts';
import { wordsFor, type Acceptance, type PointCard } from './points';
import { clauseIn } from './refLabel';
import { BothStand } from './SectionPanel';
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
  const forms = useCorrections<Given>('planPoint', `${desk.page.kind} ${card.id}`, open.map((p) => ({ id: p.id, version: desk.version.rowVersion, now: { words: cellOf(p), out: null } })));
  const given = Object.fromEntries(open.map((p) => [p.id, forms.of(p.id).draft]));
  const label = (column && sectionWordsIn(locale, desk.page.kind, card.section).columns?.[column]) ?? (card.code ? m.planChecks[card.code] : '');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  /** One that is filled by now is settled already, by whoever filled it. */
  const waits = (p: Point) => desk.page.points.some((q) => q.id === p.id && q.response === 'open');
  const filled = open.filter((p) => given[p.id]?.out === null && given[p.id]?.words.trim());
  const left = open.filter((p) => given[p.id]?.out?.trim());
  // The page keeps what was typed, and says why the server hasn't got it.
  const failed = error ?? desk.written.failed;
  // One table is one thing to save. What somebody else wrote in it stays, and stands under a gap that both have filled.
  const both = open.filter((p) => forms.of(p.id).clashes.length > 0);
  const changed = open.some((p) => forms.of(p.id).news) ? correctionWords(locale).changed({ both: both.map((p) => p.subject ?? label), theirs: [] }) : undefined;
  const section = sectionWordsIn(locale, desk.page.kind, card.section).title;
  if (value?.block !== 'table' || !column) return null;

  const save = async () => {
    // What somebody else wrote in a gap is shown to whoever fills it before it is written over.
    const late = filled.find((p) => forms.of(p.id).version < desk.version.rowVersion);
    if (late) return forms.of(late.id).refused();
    const own = ofThisPress();
    setBusy(true);
    setError(null);
    try {
      if (filled.length) {
        desk.write(card.section, { ...value, rows: value.rows.map((r) => ({ ...r, cells: { ...r.cells, [column]: given[filled.find((p) => p.entryId === r.id)?.id ?? '']?.words.trim() ?? r.cells[column] ?? '' } })) });
        if (!(await desk.flush())) {
          if (desk.now().meanwhile?.section === card.section) {
            desk.keep('theirs');
            const mine = filled.find((p) => forms.of(p.id).changed.words);
            if (mine) forms.of(mine.id).refused();
          }
          // The table may read differently by now, so it is filled again from what stands there then.
          return own.stops(false);
        }
        if (filled.some(waits)) await own.sends(() => desk.answer.mutateAsync({ points: filled.filter(waits), response: 'accepted' }));
      }
      for (const p of left.filter(waits)) await own.sends(() => desk.answer.mutateAsync({ points: [p], response: 'dismissed', reason: given[p.id]!.out!.trim() }));
      forms.done();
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
            <Go waiting={busy} notYet={desk.written.meanwhile?.section === card.section ? interpolate(planPageWords(locale).edit.meanwhile, { section }) : filled.length + left.length ? null : w.first} onPress={() => void save()}>
              {w.keep}
            </Go>
          </Acts>
          {failed ? <NotSaved error={failed} why={why(failed)} /> : changed ? <NotSaved error={null} why={changed} /> : null}
        </>
      }
    >
      <View style={{ rowGap: 28 }}>
        <BothStand of={desk} section={card.section} title={section} />
        <Brought of={forms} changed={both.length > 0} />
        {open.map((p, i) => (
          <One
            key={p.id}
            point={p}
            label={label}
            first={i === 0}
            form={forms.of(p.id)}
            offered={column === 'acceptance' ? wordsFor(p.subject, desk.page.acceptance) : []}
            language={desk.content.language}
          />
        ))}
      </View>
    </Panel>
  );
}

function One({ point, label, first, form, offered, language }: { point: Point; label: string; first: boolean; form: Correction<Given>; offered: readonly Acceptance[]; language: 'en' | 'ar' }) {
  const { locale, m } = useLook();
  const w = planPageWords(locale);
  const [asked, setAsked] = useState(false);
  const { draft: given, stands, set: onPut } = form;
  const { under } = useStands(form, { words: { label: point.subject ?? label, said: stands.words || null }, out: { label: w.point.refuse.label, said: null } });
  const out = given.out !== null;
  return (
    <View style={{ rowGap: 10 }}>
      <Words weight="600" heading={3} record="whole" balance={false}>
        {point.subject ?? label}
      </Words>
      {out ? (
        <Field label={w.point.refuse.label} kind="lines" focused help={w.point.refuse.help} error={asked && !given.out!.trim() ? m.secondOpinion.reasonRequired : null} onLeave={() => setAsked(true)} value={given.out!} onChange={(said) => onPut({ out: said.slice(0, 1000) })} />
      ) : (
        <View>
          <Field label={label} kind="lines" focused={first} value={given.words} onChange={(said) => onPut({ words: said.slice(0, LIMITS.longCell) })} />
          {under('words')}
        </View>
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

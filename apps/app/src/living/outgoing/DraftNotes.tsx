/**
 * What stands beside a draft before it is approved: where the request comes from, what must be settled first, and the one
 * thing that a person adds to it, a note to the client. A card asks; plain words are only worth knowing.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { interpolate, ofHundred, outgoingPageWords, personName, sumWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Answers, Field, NotSaved, Second, useLanding, useLook, useTell, Words, type PartNote, type TextNode } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { usePlace } from '../../kit/parts/landing';
import { useWrittenOver } from '../../registers/Stands';
import { PAGE_HREF } from '../../shell/nav';
import type { ManagerPage } from '../data';
import type { Steps } from './useOutgoingPage';

const MOST = 2000;

/** The parts of the sheet that must be settled before the request is approved, in its own order. */
export function waitingParts(page: ManagerPage): string[] {
  if (page.status !== 'draft') return [];
  const waits = new Set<string>(page.sources.filter((s) => s.state !== 'current').map((s) => s.under));
  if (page.methodChoice && !page.methodChoice.chosen) waits.add('amount');
  return page.doc.sections.flatMap((s) => (s.key && waits.has(s.key) ? [s.key] : []));
}

/** What became of what a part was written from. */
function stateAt(page: ManagerPage, key: string): 'gone' | 'changed' | null {
  const states = page.sources.filter((s) => s.under === key).map((s) => s.state);
  return (['gone', 'changed'] as const).find((state) => states.includes(state)) ?? null;
}

/** Whether a card offers to compose it again, and says how that went. */
export const offersAgain = (page: ManagerPage): boolean => page.sources.some((s) => stateAt(page, s.under) === 'changed');

export function useDraftNotes({ page, steps, isManager, manager, readOnly }: { page: ManagerPage; steps: Steps; isManager: boolean; manager: string | null; readOnly: boolean }): (key: string) => PartNote | undefined {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).note;
  const [writing, setWriting] = useState(false);
  if (page.status !== 'draft' || readOnly) return () => undefined;
  const from = page.doc.sections.find((s) => s.key === 'basis' || s.key === 'milestone')?.key;
  return (key) => {
    const state = stateAt(page, key);
    if (state === 'gone') return { asks: true, words: <Gone id={key} /> };
    if (state === 'changed') return { asks: true, words: <Changed id={key} steps={steps} /> };
    if (key === 'amount' && page.methodChoice) return { asks: true, words: <TwoSums choice={page.methodChoice} steps={steps} isManager={isManager} manager={manager} /> };
    if (key === from)
      return {
        words: (
          <Words as="note" tone="mute">
            {w.from}
          </Words>
        ),
      };
    // A note stands in the request itself, so the way to change it is beside it. Until there is one, the way to add it is beside the end.
    if (key === (page.note ? 'note' : 'signature')) {
      const line = <OwnNote page={page} steps={steps} writing={writing} onWrite={() => setWriting(true)} />;
      const form = <NoteForm page={page} steps={steps} onDone={() => setWriting(false)} />;
      return { words: <InPlace open={writing} form={form} line={line} />, ...(writing ? { over: form } : {}) };
    }
    return undefined;
  };
}

/** With no column beside the sheet, what opens takes the place of the line it opened from. */
function InPlace({ open, form, line }: { open: boolean; form: ReactNode; line: ReactNode }) {
  return useSheet().gap === null && open ? form : line;
}

function Card({ id, title, body, children }: { id: string; title: string; body: string; children: ReactNode }) {
  // The way through what must be settled leads to its name, and Tab goes on to its answer.
  const node = usePlace<TextNode>(`note:${id}`);
  return (
    <View>
      <Words as="note" weight="600" heading={3} landing ref={node}>
        {title}
      </Words>
      <Words as="note" tone="mute" style={{ marginBottom: 8 }}>
        {body}
      </Words>
      {children}
    </View>
  );
}

function Changed({ id, steps: { again, why } }: { id: string; steps: Steps }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  return (
    <Card id={id} title={w.note.changed.title} body={w.note.changed.body}>
      <Acts>
        <Second small waiting={again.isPending} onPress={() => again.mutate(undefined, { onSuccess: () => tell(w.told.again) })}>
          {w.note.changed.go}
        </Second>
      </Acts>
      {again.error ? <NotSaved error={again.error} why={why(again.error)} /> : null}
    </Card>
  );
}

function Gone({ id }: { id: string }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).note.gone;
  return (
    <Card id={id} title={w.title} body={w.body}>
      <Acts>
        <Act small href={`${PAGE_HREF.documents}/review`}>
          {w.go}
        </Act>
      </Acts>
    </Card>
  );
}

/** The share and the sum that the contract gives don't agree. Which one is asked for is the project manager's to say. */
function TwoSums({ choice, steps: { edit, why }, isManager, manager }: { choice: NonNullable<ManagerPage['methodChoice']>; steps: Steps; isManager: boolean; manager: string | null }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).note.two;
  const uses = (minor: string | null) => (minor === null ? {} : { does: interpolate(w.uses, { sum: sumWords(locale, minor, choice.digits, choice.currency) }) });
  return (
    <Card id="amount" title={w.title} body={isManager ? w.body : manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}>
      {isManager ? (
        <Answers
          label={w.body}
          answers={[
            { id: 'percentage' as const, words: interpolate(w.percentage, { percent: ofHundred(locale, choice.percent) }), ...uses(choice.percentage) },
            { id: 'amount' as const, words: w.amount, ...uses(choice.amount) },
          ]}
          chosen={edit.isPending ? (edit.variables?.method ?? choice.chosen) : choice.chosen}
          onAnswer={(method) => edit.mutate({ method })}
        />
      ) : null}
      {edit.error && edit.variables.method ? <NotSaved error={edit.error} why={why(edit.error)} /> : null}
    </Card>
  );
}

function OwnNote({ page, steps: { edit, why }, writing, onWrite }: { page: ManagerPage; steps: Steps; writing: boolean; onWrite: () => void }) {
  const { letters, locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  // An action is taller than a line of words, and its own words are what stands level with the part.
  const beside = useSheet().gap !== null;
  const write = () => {
    onWrite();
    land('note:write');
  };
  return (
    <View style={{ marginTop: beside ? Math.min(0, (letters('note').lineHeight - 44) / 2) : 0 }}>
      <Acts>
        <Act small onPress={write} landing="note:own">
          {page.note ? w.note.own.change : w.note.add}
        </Act>
        {page.note ? (
          <Act
            small
            onPress={() => {
              land('note:own');
              edit.mutate({ note: '' }, { onSuccess: () => tell(w.told.out) });
            }}
          >
            {w.note.own.out}
          </Act>
        ) : null}
      </Acts>
      {/* While it is being written, the form says what became of it. */}
      {edit.error && edit.variables.note === '' && !writing ? <NotSaved error={edit.error} why={why(edit.error)} /> : null}
    </View>
  );
}

function NoteForm({ page, steps: { edit, why }, onDone }: { page: ManagerPage; steps: Steps; onDone: () => void }) {
  const { locale, m } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const form = useWrittenOver('paper', `${page.id} note`, page.version, { note: page.note }, { note: { label: w.note.field, said: page.note || null } });
  const words = form.draft.note;
  const done = () => {
    onDone();
    land('note:own');
  };
  const save = () =>
    edit.mutate(
      { note: words.trim(), version: form.version },
      {
        onSuccess: () => {
          form.done();
          tell(words.trim() ? w.told.saved : w.told.out);
          done();
        },
        onError: form.failed,
      },
    );
  return (
    <View style={{ gap: 12 }}>
      <Brought of={form} changed={form.clashes.length > 0} />
      <View>
        <Field label={w.note.field} kind="lines" focused help={form.help('note')} value={words} onChange={(said) => form.set({ note: said.slice(0, MOST) })} />
        {form.under('note', true)}
      </View>
      <Acts>
        <Second small waiting={edit.isPending} onPress={() => (words.trim() || page.note ? save() : done())}>
          {w.note.keep}
        </Second>
        <Act small onPress={done}>
          {m.common.cancel}
        </Act>
      </Acts>
      {edit.error ? <NotSaved error={edit.error} why={form.why ?? why(edit.error)} /> : null}
    </View>
  );
}

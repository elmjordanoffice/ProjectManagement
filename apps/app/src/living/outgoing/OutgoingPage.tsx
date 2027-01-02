/**
 * A payment request as the client reads it (docs/ui/pages/paper.md, "What the papers share"): the sheet, what must be
 * settled before it is approved, then giving it to the client and what came of it. Only the project manager approves it.
 * A shared document of another kind, such as a change request, is the same sheet to read, and so is a request for word,
 * which is approved and sent from Not heard yet.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { contractPaperWords, interpolate, outgoingPageWords, paperNamed, paperState, personName, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { useSaidPanel } from '../../conversation/SaidOf';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Field, Go, NotSaved, Panel, Paper, Second, useInFrame, useLanding, useLook, useTell, Words, type MenuWay } from '../../kit';
import { PaperComing, PaperMore, type PaperStep, PaperSteps, useSpots } from '../../kit/sheet';
import { ApproveGo, SendsNothing } from '../../links/ApproveGo';
import { InLanguage } from '../../links/InLanguage';
import { ExportPanel } from '../../registers/ExportPanel';
import { useWrittenOver } from '../../registers/Stands';
import { PAGE_HREF } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import type { ManagerPage, OutgoingPage as Served } from '../data';
import { offersAgain, useDraftNotes, waitingParts } from './DraftNotes';
import { Given } from './Given';
import { RequestSheet } from './RequestSheet';
import { DayPanel } from './DayPanels';
import { useOpenedPaper, usePaperOut, useProjectManager, useSignedCopy, useSteps, type RecordedDay, type Steps } from './useOutgoingPage';

const useBack = () => ({ words: useLook().m.nav.documents, href: PAGE_HREF.documents });

export function OutgoingPage({ id }: { id: string }) {
  const { locale, m } = useLook();
  const back = useBack();
  const { read, language, setLanguage } = usePaperOut(id);
  const page = read.data;
  useInFrame({ name: page ? paperNamed(locale, page) : m.nav.documents, back, wide: true, quiet: true, alone: true });
  if (!page || !language) return <PaperComing name={m.nav.documents} back={back} read={read} />;
  const shown = { language, onLanguage: setLanguage };
  return page.view === 'manager' ? <Managed key={page.id} page={page} {...shown} /> : <ToRead page={page} {...shown} />;
}

/** A request is written in both languages. */
const BOTH = ['en', 'ar'] as const satisfies readonly Locale[];

interface Shown {
  language: Locale;
  onLanguage: (language: Locale) => void;
}

/** Someone it was given to reads it: the same sheet, and its signed copy where there is one. */
function ToRead({ page, ...shown }: { page: Extract<Served, { view: 'shared' }> } & Shown) {
  const { locale, m } = useLook();
  const w = outgoingPageWords(locale);
  useOpenedPaper(page.id);
  const signed = useSignedCopy(page.id);
  const from = page.kind === 'word_request' && page.status !== 'sent';
  const talk = useSaidPanel({ type: 'outgoing', id: page.id });
  return (
    <>
      <Paper
        name={paperNamed(locale, page)}
        state={paperState({ locale, today: page.today }, page)}
        back={useBack()}
        language={page.doc.language}
        end={
          <>
            <InLanguage label={w.read} languages={BOTH} {...shown} />
            <PaperMore groups={[talk.ways]} />
          </>
        }
        aside={
          signed.id || signed.lost || from ? (
            <>
              {signed.id || from ? (
                <Acts>
                  {signed.id ? <Act href={`${PAGE_HREF.documents}/${signed.id}`}>{w.has.signed}</Act> : null}
                  {from ? <Act href={PAGE_HREF.notHeard}>{interpolate(w.inNotHeard, { page: m.notHeard.title })}</Act> : null}
                </Acts>
              ) : null}
              {signed.lost}
            </>
          ) : undefined
        }
      >
        <RequestSheet page={page} />
      </Paper>
      {talk.panel}
    </>
  );
}

function stepsOf(locale: Locale, page: ManagerPage): PaperStep[] {
  const w = outgoingPageWords(locale).steps;
  const on = (day: string | null) => day && slipDay({ locale, today: page.today }, day, true);
  const sent = page.status === 'sent';
  const approved = sent || page.status === 'approved';
  const paid = page.outcome === 'paid';
  // What the client does with it comes into the line once they have it.
  return [
    { words: w.prepared, is: 'done' },
    approved ? { words: w.approved, is: 'done', on: on(page.approvedOn) } : { words: w.approve, is: 'now' },
    sent ? { words: w.sent, is: 'done', on: on(page.sentOn) } : { words: w.send, is: approved ? 'now' : 'next' },
    ...(paid ? [{ words: w.paid, is: 'done' as const, on: on(page.outcomeOn) }] : sent ? [{ words: w.payment, is: 'now' as const }] : []),
  ];
}

function Managed({ page, ...shown }: { page: ManagerPage } & Shown) {
  const { locale, layout, scale } = useLook();
  const w = outgoingPageWords(locale);
  const phone = layout === 'phone';
  // With larger letters a phone's bar has room for the request's name and one more thing.
  const tight = phone && scale > 1.4;
  const { project, projectRole } = useSession();
  const readOnly = !!project?.archivedOn;
  const manager = useProjectManager();
  const signed = useSignedCopy(page.id);
  const steps = useSteps(page);
  const spots = useSpots();
  const land = useLanding();
  const [open, setOpen] = useState<'name' | 'cancel' | 'download' | RecordedDay | null>(null);
  const talk = useSaidPanel({ type: 'outgoing', id: page.id });
  // Only what was taken as it stands now counts: a reopened request starts again.
  const [taken, setTaken] = useState<number | null>(null);
  const noteOf = useDraftNotes({ page, steps, isManager: projectRole === 'manager', manager, readOnly });
  const draft = page.status === 'draft';
  const shut = useShut(open, setOpen);
  const sends = page.actions.approve && !readOnly ? <SendsNothing /> : null;
  // Composed again from the page's menu.
  const failed = steps.again.error && !offersAgain(page) ? <NotSaved error={steps.again.error} why={steps.why(steps.again.error)} /> : null;
  const head = sends || failed ? <View style={{ gap: 8 }}>{sends}{failed}</View> : undefined;

  return (
    <>
      <Paper
        name={paperNamed(locale, page)}
        state={paperState({ locale, today: page.today }, page)}
        steps={page.status === 'cancelled' ? undefined : <PaperSteps label={w.steps.label} of={stepsOf(locale, page)} />}
        back={useBack()}
        language={page.doc.language}
        end={
          <>
            {tight ? null : <InLanguage label={w.read} languages={BOTH} {...shown} />}
            <More page={page} steps={steps} readOnly={readOnly} language={tight ? shown : null} talk={talk.ways} onOpen={setOpen} />
            {draft && !phone ? <Approve page={page} steps={steps} manager={manager} readOnly={readOnly} onSettle={settle} /> : null}
          </>
        }
        aside={draft ? head : <Given page={page} steps={steps} language={shown.language} manager={manager} signed={signed} readOnly={readOnly} taken={taken === page.version} onTaken={() => setTaken(page.version)} onDownload={() => setOpen('download')} />}
        foot={draft && phone && !readOnly ? <Approve page={page} steps={steps} manager={manager} readOnly={readOnly} onSettle={settle} /> : undefined}
      >
        <RequestSheet page={page} noteOf={noteOf} spot={spots.spot} />
      </Paper>
      {open === 'name' ? <Rename page={page} steps={steps} onClose={shut} /> : null}
      {open === 'cancel' ? <Cancel page={page} steps={steps} onClose={shut} /> : null}
      {open === 'invoice' || open === 'paid' ? <CorrectDay key={open} which={open} page={page} steps={steps} onClose={shut} /> : null}
      {talk.panel}
      <ExportPanel
        open={open === 'download'}
        onClose={shut}
        title={w.give.downloadTitle}
        formats={['pdf', 'docx']}
        language={shown.language}
        link={async ({ format, language }) => {
          const link = await steps.link({ format: format === 'pdf' ? 'pdf' : 'docx', language });
          setTaken(page.version);
          return link;
        }}
      />
    </>
  );

  function settle(key: string) {
    spots.goTo(key);
    land(`note:${key}`);
  }
}

/** What is rarely needed. Once the request was sent, only what was said of it is left. */
function More({ page, steps, readOnly, language, talk, onOpen }: { page: ManagerPage; steps: Steps; readOnly: boolean; /** The sheet's language, where the bar has no room for it. */ language: Shown | null; talk: readonly MenuWay[]; onOpen: (panel: 'name' | 'cancel' | RecordedDay) => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const { edit, composeAgain, reopen, cancel, correct } = page.actions;
  const spoken = language ? (['en', 'ar'] as const).map((id) => ({ words: w.languages[id], on: language.language === id, onPress: () => language.onLanguage(id) })) : [];
  const ways = readOnly ? [] : [
    ...(composeAgain ? [{ words: w.menu.again, onPress: () => steps.again.mutate(undefined, { onSuccess: () => tell(w.told.again) }) }] : []),
    ...(edit ? [{ words: w.menu.name, onPress: () => onOpen('name') }] : []),
    ...(reopen ? [{ words: w.menu.reopen, onPress: () => steps.reopen.mutate(undefined, { onSuccess: () => tell(w.told.reopened) }) }] : []),
    ...(correct.invoice ? [{ words: w.menu.invoice, onPress: () => onOpen('invoice') }] : []),
    ...(correct.paid ? [{ words: w.menu.paid, onPress: () => onOpen('paid') }] : []),
  ];
  const last = cancel && !readOnly ? [{ words: w.menu.cancel, onPress: () => onOpen('cancel') }] : [];
  return <PaperMore groups={[spoken, ways, talk, last]} />;
}

/** The one action of a draft: what must be settled first, one after the other, and then approving it. */
function Approve({ page, steps: { approve, why }, manager, readOnly, onSettle }: { page: ManagerPage; steps: Steps; manager: string | null; readOnly: boolean; onSettle: (key: string) => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const waits = waitingParts(page);
  if (readOnly) return null;
  return (
    <ApproveGo
      waits={page.actions.approve ? null : manager ? interpolate(w.go.waits, { name: personName(locale, manager) }) : w.go.waitsAnyone}
      settle={waits.length ? { words: pluralise(locale, contractPaperWords(locale).go.settle, waits.length), to: { onPress: () => onSettle(waits[0]!) } } : null}
      words={w.go}
      approve={approve}
      why={why}
      onApprove={() =>
        approve.mutate(undefined, {
          onSuccess: () => {
            tell(w.told.approved);
            land('download');
          },
        })
      }
    />
  );
}

/** Another day for the invoice or for the payment, where the one that was recorded is wrong. The request itself stays as it was sent. */
function CorrectDay({ which, page, steps: { correct, why }, onClose }: { which: RecordedDay; page: ManagerPage; steps: Steps; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const from = which === 'paid' ? page.sentOn : null;
  const was = which === 'paid' ? page.outcomeOn : page.invoiceReceivedOn;
  const save = (on: string) =>
    on === was
      ? onClose()
      : correct.mutate(
          { which, on },
          {
            onSuccess: ({ dueOn }) => {
              // When it is due says nothing of one that was paid.
              tell(dueOn && page.outcome !== 'paid' ? interpolate(w.told.due, { date: date(dueOn) }) : w.told.corrected);
              onClose();
            },
          },
        );
  return (
    <DayPanel
      title={which === 'paid' ? w.due.ask : w.invoice.ask}
      about={page.title}
      within={{ today: page.today, from }}
      early={from ? interpolate(w.due.early, { date: date(from) }) : ''}
      was={was}
      saving={correct.of(which).isPending}
      error={correct.of(which).error}
      why={why(correct.of(which).error)}
      onClose={onClose}
      onSave={save}
    />
  );
}

/** The line under its name in Documents: what it asks payment of. The sheet keeps its own words. */
function Rename({ page, steps: { edit, why }, onClose }: { page: ManagerPage; steps: Steps; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const form = useWrittenOver('paper', `${page.id} name`, page.version, { title: page.title }, { title: { label: w.name.label, said: page.title } });
  const name = form.draft.title;
  const { error } = edit.of('name');
  const save = () =>
    edit.mutate(
      { part: 'name', set: { title: name.trim() }, version: form.version },
      {
        onSuccess: () => {
          form.done();
          tell(w.told.saved);
          onClose();
        },
        onError: form.failed,
      },
    );
  return (
    <Panel
      open
      onClose={onClose}
      title={w.name.title}
      about={page.title}
      foot={
        <>
          <Acts>
            <Go waiting={edit.isPending} notYet={name.trim() ? null : w.name.first} onPress={save}>
              {w.name.save}
            </Go>
          </Acts>
          {error ? <NotSaved error={error} why={form.why ?? why(error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 12 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        <View>
          <Field
            label={w.name.label}
            help={form.help('title') ?? interpolate(w.name.help, { name: paperNamed(locale, page) })}
            focused
            value={name}
            onChange={(said) => form.set({ title: said.slice(0, 300) })}
            onSubmit={name.trim() ? save : undefined}
          />
          {form.under('title', true)}
        </View>
      </View>
    </Panel>
  );
}

function Cancel({ page, steps: { cancel, why }, onClose }: { page: ManagerPage; steps: Steps; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  return (
    <Panel
      open
      onClose={onClose}
      title={w.cancel.title}
      about={page.title}
      foot={
        <>
          <Acts>
            <Second
              waiting={cancel.isPending}
              onPress={() =>
                cancel.mutate(undefined, {
                  onSuccess: () => {
                    tell(w.told.cancelled);
                    onClose();
                  },
                })
              }
            >
              {w.cancel.go}
            </Second>
            <Act onPress={onClose}>{w.cancel.keep}</Act>
          </Acts>
          {cancel.error ? <NotSaved error={cancel.error} why={why(cancel.error)} /> : null}
        </>
      }
    >
      <Words>{w.cancel.body}</Words>
    </Panel>
  );
}

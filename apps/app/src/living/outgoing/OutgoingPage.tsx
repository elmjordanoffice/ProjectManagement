/**
 * A payment request as the client reads it (docs/ui/pages/paper.md, "What the papers share"): the sheet, what must be
 * settled before it is approved, then giving it to the client and what came of it. Only the project manager approves it.
 * A shared document of another kind, such as a change request, is the same sheet to read, and so is a request for word,
 * which is approved and sent from Not heard yet.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { contractPaperWords, interpolate, outgoingPageWords, paperNamed, paperState, personName, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { Act, Acts, BackTo, Brief, Field, Filter, Go, Loading, NotLoaded, NotSaved, NotShared, Panel, Paper, Second, useInFrame, useLanding, useLook, useTell, Words } from '../../kit';
import { OnFoot, PaperMore, PaperSteps, useSpots, type PaperStep } from '../../kit/sheet';
import { errorCode } from '../../lib/trpc';
import { ExportPanel } from '../../registers/ExportPanel';
import { PAGE_HREF } from '../../shell/nav';
import { useSession } from '../../state/session';
import type { ManagerPage, OutgoingPage as Served } from '../data';
import { useDraftNotes, waitingParts } from './DraftNotes';
import { Given } from './Given';
import { RequestSheet } from './RequestSheet';
import { usePaperOut, useProjectManager, useSignedCopy, useSteps, type Steps } from './useOutgoingPage';

const useBack = () => ({ words: useLook().m.nav.documents, href: PAGE_HREF.documents });

export function OutgoingPage({ id }: { id: string }) {
  const { locale, m } = useLook();
  const back = useBack();
  const { read, language, setLanguage } = usePaperOut(id);
  const page = read.data;
  useInFrame({ name: page ? paperNamed(locale, page) : m.nav.documents, back, wide: !read.error, quiet: !read.error, alone: !read.error });
  if (!page || !language) {
    if (read.isPending) {
      return (
        <Paper name={m.nav.documents} back={back}>
          <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
        </Paper>
      );
    }
    return <Brief name={m.nav.documents} back={<BackTo {...back} />} top={errorCode(read.error) === 'notFound' ? <NotShared back={back} /> : <NotLoaded error={read.error} onRetry={() => void read.refetch()} />} />;
  }
  const shown = { language, onLanguage: setLanguage };
  return page.view === 'manager' ? <Managed key={page.id} page={page} {...shown} /> : <ToRead page={page} {...shown} />;
}

interface Shown {
  language: Locale;
  onLanguage: (language: Locale) => void;
}

/** The sheet's own language. A phone has room for the other one's name alone. */
function InLanguage({ language, onLanguage }: Shown) {
  const { layout, locale } = useLook();
  const { read: label, languages } = outgoingPageWords(locale);
  const other: Locale = language === 'en' ? 'ar' : 'en';
  if (layout === 'phone')
    return (
      <Act small onPress={() => onLanguage(other)}>
        {languages[other]}
      </Act>
    );
  return <Filter small label={label} kinds={(['en', 'ar'] as const).map((id) => ({ id, words: languages[id] }))} chosen={language} onChoose={onLanguage} />;
}

/** Someone it was given to reads it: the same sheet, and its signed copy where there is one. */
function ToRead({ page, ...shown }: { page: Extract<Served, { view: 'shared' }> } & Shown) {
  const { locale, m } = useLook();
  const w = outgoingPageWords(locale);
  const signed = useSignedCopy(page.id);
  const from = page.kind === 'word_request' && page.status !== 'sent';
  return (
    <Paper
      name={paperNamed(locale, page)}
      state={paperState({ locale, today: page.today }, page)}
      back={useBack()}
      language={page.doc.language}
      end={<InLanguage {...shown} />}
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
  const [open, setOpen] = useState<'name' | 'cancel' | 'download' | null>(null);
  // Only what was taken as it stands now counts: a reopened request starts again.
  const [taken, setTaken] = useState<number | null>(null);
  const noteOf = useDraftNotes({ page, steps, isManager: projectRole === 'manager', manager, readOnly });
  const draft = page.status === 'draft';
  const shut = () => setOpen(null);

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
            {tight ? null : <InLanguage {...shown} />}
            <More page={page} steps={steps} readOnly={readOnly} language={tight ? shown : null} onOpen={setOpen} />
            {draft && !phone ? <Approve page={page} steps={steps} manager={manager} readOnly={readOnly} onSettle={settle} /> : null}
          </>
        }
        aside={draft ? undefined : <Given page={page} steps={steps} language={shown.language} manager={manager} signed={signed} readOnly={readOnly} taken={taken === page.version} onTaken={() => setTaken(page.version)} onDownload={() => setOpen('download')} />}
        foot={draft && phone && !readOnly ? <Approve page={page} steps={steps} manager={manager} readOnly={readOnly} onSettle={settle} /> : undefined}
      >
        <RequestSheet page={page} noteOf={noteOf} spot={spots.spot} />
      </Paper>
      {open === 'name' ? <Rename page={page} steps={steps} onClose={shut} /> : null}
      {open === 'cancel' ? <Cancel steps={steps} onClose={shut} /> : null}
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

/** What is rarely needed. Nothing is left in it once the request was sent. */
function More({ page, steps, readOnly, language, onOpen }: { page: ManagerPage; steps: Steps; readOnly: boolean; /** The sheet's language, where the bar has no room for it. */ language: Shown | null; onOpen: (panel: 'name' | 'cancel') => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const { edit, composeAgain, reopen, cancel } = page.actions;
  const spoken = language ? (['en', 'ar'] as const).map((id) => ({ words: w.languages[id], on: language.language === id, onPress: () => language.onLanguage(id) })) : [];
  const ways = readOnly ? [] : [
    ...(composeAgain ? [{ words: w.menu.again, onPress: () => steps.again.mutate(undefined, { onSuccess: (ok) => ok && tell(w.told.again) }) }] : []),
    ...(edit ? [{ words: w.menu.name, onPress: () => onOpen('name') }] : []),
    ...(reopen ? [{ words: w.menu.reopen, onPress: () => steps.reopen.mutate(undefined, { onSuccess: () => tell(w.told.reopened) }) }] : []),
  ];
  const last = cancel && !readOnly ? [{ words: w.menu.cancel, onPress: () => onOpen('cancel') }] : [];
  return <PaperMore groups={[spoken, ways, last]} />;
}

/** The one action of a draft: what must be settled first, one after the other, and then approving it. */
function Approve({ page, steps: { approve, why }, manager, readOnly, onSettle }: { page: ManagerPage; steps: Steps; manager: string | null; readOnly: boolean; onSettle: (key: string) => void }) {
  const { locale, layout } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const waits = waitingParts(page);
  if (readOnly) return null;
  const wide = layout === 'phone';
  if (!page.actions.approve) {
    const said = (
      <Words as="note" tone="mute">
        {manager ? interpolate(w.go.waits, { name: personName(locale, manager) }) : w.go.waitsAnyone}
      </Words>
    );
    return wide ? <OnFoot>{said}</OnFoot> : said;
  }
  if (waits.length)
    return (
      <Go wide={wide} landing="approve" onPress={() => onSettle(waits[0]!)}>
        {pluralise(locale, contractPaperWords(locale).go.settle, waits.length)}
      </Go>
    );
  const failed = approve.error ? <NotSaved error={approve.error} why={why(approve.error)} /> : null;
  return (
    <View style={wide ? { rowGap: 10 } : { flexShrink: 1, flexDirection: 'row', alignItems: 'center', columnGap: 14 }}>
      {failed && wide ? <OnFoot message>{failed}</OnFoot> : failed}
      <Go
        wide={wide}
        landing="approve"
        waiting={approve.isPending}
        onPress={() =>
          approve.mutate(undefined, {
            onSuccess: () => {
              tell(w.told.approved);
              land('download');
            },
          })
        }
      >
        {approve.isPending ? w.go.approving : w.go.approve}
      </Go>
    </View>
  );
}

/** The line under its name in Documents: what it asks payment of. The sheet keeps its own words. */
function Rename({ page, steps: { edit, why }, onClose }: { page: ManagerPage; steps: Steps; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const [name, setName] = useState(page.title);
  const save = () =>
    edit.mutate(
      { title: name.trim() },
      {
        onSuccess: (ok) => {
          if (!ok) return;
          tell(w.told.saved);
          onClose();
        },
      },
    );
  return (
    <Panel
      open
      onClose={onClose}
      title={w.name.title}
      foot={
        <>
          <Acts>
            <Go waiting={edit.isPending} notYet={name.trim() ? null : w.name.first} onPress={save}>
              {w.name.save}
            </Go>
          </Acts>
          {edit.error ? <NotSaved error={edit.error} why={why(edit.error)} /> : null}
        </>
      }
    >
      <Field label={w.name.label} help={interpolate(w.name.help, { name: paperNamed(locale, page) })} focused value={name} onChange={(said) => setName(said.slice(0, 300))} onSubmit={name.trim() ? save : undefined} />
    </Panel>
  );
}

function Cancel({ steps: { cancel, why }, onClose }: { steps: Steps; onClose: () => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  return (
    <Panel
      open
      onClose={onClose}
      title={w.cancel.title}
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

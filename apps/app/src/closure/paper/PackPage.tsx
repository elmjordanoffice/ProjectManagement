/**
 * A closure pack (docs/ui/pages/paper.md, section 3): what was delivered, what is handed over and the certificate to sign on. A
 * manager settles what must be settled and the project manager approves it; then it is given to the party and never changes. The
 * party reads the same sheet, with one question beside it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { closurePaperWords, interpolate, isolateName, messages, personName, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { useForm } from '../../drafts/useDraft';
import { BackTo, Brief, Go, Loading, NotLoaded, NotSaved, NotShared, Paper, Tool, useInFrame, useLanding, useLook, useTell, Words } from '../../kit';
import { PaperMore, PaperSteps, useSpots, type PaperStep } from '../../kit/sheet';
import { Menu } from '../../kit/parts/Menu';
import type { MenuWay } from '../../kit/parts/contract';
import { SignedPanel } from '../../documents/SignedPanel';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { errorCode } from '../../lib/trpc';
import { ApproveGo, SendsNothing } from '../../links/ApproveGo';
import { copied } from '../../links/giving';
import { InLanguage } from '../../links/InLanguage';
import { stillOpens, type Made } from '../../links/made';
import { useProjectManager } from '../../living/outgoing/useOutgoingPage';
import { REPORTS_PAGE } from '../../reports/page/hrefs';
import { useNav } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { DotsThreeIcon } from '../../ui/icons';
import { lostOf } from '../../ui/untilHere';
import { usePack, usePackLinks, usePackOffers, type ManagerPack, type SharedPack } from '../data';
import { ItemChanged, usePackRefusal } from '../refusals';
import { Answering, type Typed } from './Answering';
import { lineName, MadeFrom, spotOf, useDraftNotes, useInOrOut, useReturned, useToSettle, type ToSettle } from './DraftNotes';
import { packName, partOf, shortName, type SheetItem } from './facts';
import { Given, LinksPanel, packHref, STAGES } from './Given';
import { downloadProblem } from './fileProblem';
import { PackSheet, type PackSheetProps } from './PackSheet';
import { AddPanel, ByPanel, CancelPanel, DownloadPanel, EntriesPanel, RecordPanel, WhyPanel, WordsPanel } from './panels';
import { usePackSteps, type PackSteps } from './usePackSteps';

export function PackPage({ id }: { id: string }) {
  const { locale, m } = useLook();
  const { projectRole, todayHref } = useSession();
  const read = usePack(id);
  const pack = read.data;
  // Whoever leads the project finds its packs with its stages; anyone else found this one among the reports they were sent.
  const leads = pack ? pack.view === 'manager' : projectRole === 'manager' || projectRole === 'co_manager';
  // A reader without reports of their own has no such page.
  const reports = useNav().pages.some((p) => p.key === 'reports');
  const back = leads ? { words: m.nav.stages, href: STAGES } : reports ? { words: m.reports.page.title, href: REPORTS_PAGE } : { words: m.nav.overview, href: todayHref };
  const name = packName(locale, pack?.number ?? 1);
  useInFrame({ name, back, wide: !read.error, quiet: !read.error, alone: !read.error });
  const [chosen, setChosen] = useState<Locale | null>(null);
  if (!pack) {
    if (read.isPending)
      return (
        <Paper name={name} back={back}>
          <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
        </Paper>
      );
    return <Brief name={name} back={<BackTo {...back} />} waiting top={errorCode(read.error) === 'notFound' ? <NotShared back={back} words={closurePaperWords(locale).notHere} /> : <NotLoaded error={read.error} onRetry={() => void read.refetch()} />} />;
  }
  const languages = pack.documents.map((d) => d.language as Locale);
  const language = languages.find((l) => l === (chosen ?? locale)) ?? languages[0]!;
  const shown = { name, back, language, languages, onLanguage: setChosen };
  return pack.view === 'manager' ? <Managed key={pack.id} pack={pack} {...shown} /> : <ToRead key={pack.id} pack={pack} {...shown} />;
}

interface Shown {
  name: string;
  back: { words: string; href: string };
  language: Locale;
  languages: readonly Locale[];
  onLanguage: (language: Locale) => void;
}

const letterOf = (pack: ManagerPack | SharedPack, language: Locale): string[] => (pack.documents.find((d) => d.language === language) ?? pack.documents[0])?.letter.sentences.map((s) => s.text) ?? [];
const approvalOf = (pack: ManagerPack | SharedPack) => (pack.approvedBy && pack.approvedOn ? { by: pack.approvedBy, on: pack.approvedOn } : null);

const NOTHING_SAID: Typed = { choice: null, exceptions: '', reason: '' };

/** Whoever it was given to: the sheet as it was approved, its files to take, and the one question to whoever answers it. */
function ToRead({ pack, name, back, language, languages, onLanguage }: { pack: SharedPack } & Shown) {
  const { locale, layout, m } = useLook();
  const words = closurePaperWords(locale);
  const spots = useSpots();
  const land = useLanding();
  const form = useForm('packAnswer', pack.id, NOTHING_SAID);
  const { choice, exceptions } = form.written;
  const [failed, setFailed] = useState<Record<string, string>>({});
  const take = useMutation({
    meta: asksForFile,
    mutationFn: ({ url }: { id: string; url: string }) => openFileLink(url),
    onMutate: ({ id }) => setFailed(({ [id]: _again, ...rest }) => rest),
    onError: (error, { id }) => setFailed((was) => ({ ...was, [id]: downloadProblem(locale, error, pack.organisation) })),
  });
  const organisation = isolateName(locale, pack.organisation);
  const asks = pack.canAnswer;
  // On a phone the question is over the sheet. Its button is there once the question has gone out of sight, so it is never asked twice at once.
  const [tall, setTall] = useState(Infinity);
  const [past, setPast] = useState(false);
  return (
    <Paper
      onScroll={(e) => setPast(e.nativeEvent.contentOffset.y > tall)}
      name={name}
      state={asks ? m.closure.awaitingYou : words.states[pack.state]}
      back={back}
      language={language}
      label={messages(language).closure.document.heading}
      end={<InLanguage label={words.language} language={language} languages={languages} onLanguage={onLanguage} />}
      follows
      aside={
        <View ref={spots.spot('question')} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
          <Answering pack={pack} language={language} form={form} />
        </View>
      }
      foot={
        asks && !choice && past && layout === 'phone' ? (
          <Go
            wide
            onPress={() => {
              spots.goTo('question');
              land('question');
            }}
          >
            {words.answer.label}
          </Go>
        ) : undefined
      }
    >
      <PackSheet
        sheet={pack.sheet}
        logo={pack.logo}
        covers={pack.covers}
        language={language}
        letter={letterOf(pack, language)}
        answer={pack.answer}
        approval={approvalOf(pack)}
        signing={asks && pack.me && choice !== 'return' ? { ...pack.me, exceptions } : null}
        file={(item) => {
          const held = pack.items.find((i) => i.record === item.id);
          if (!held || held.state !== 'ready') return { to: null, waits: interpolate(held?.state === 'changed' ? words.open.changed : words.open.gone, { organisation }) };
          return { to: { onPress: () => take.mutate({ id: item.id, url: held.url }) }, waits: failed[item.id] ?? null };
        }}
      />
    </Paper>
  );
}

function stepsOf(locale: Locale, pack: ManagerPack): PaperStep[] {
  const w = closurePaperWords(locale).steps;
  const on = (day: string | null | undefined) => (day ? slipDay({ locale, today: pack.today }, day, true) : null);
  const { answer } = pack;
  const sent = !!pack.sentOn;
  const approved = sent || pack.state === 'approved';
  const answered = answer ? (answer.outcome !== 'signed' ? w.returned : answer.via === 'app' ? w.accepted : w.signed) : null;
  return [
    { words: w.prepared, is: 'done' },
    approved ? { words: w.approved, is: 'done', on: on(pack.approvedOn) } : { words: w.approve, is: 'now' },
    sent ? { words: w.given, is: 'done', on: on(pack.sentOn) } : { words: w.give, is: approved ? 'now' : 'next' },
    answered ? { words: answered, is: 'done', on: on(answer?.on) } : { words: interpolate(w.answer, { date: on(pack.answerBy)! }), is: sent ? 'now' : 'next' },
  ];
}

/** Where a file's own record is. A file that stands on a task has no page of its own. */
function recordOf(item: SheetItem, changes: Record<string, string>): string | null {
  switch (item.type) {
    case 'source':
    case 'file':
      return `/plan/documents/${item.id}`;
    case 'plan':
      return `/plan/plans/${item.kind}`;
    case 'task_file':
      return null;
    case 'outgoing':
      if (item.kind === 'report') return `/report/reports/${item.id}`;
      return item.kind === 'change_request' && changes[item.id] ? `/plan/scope/changes/${changes[item.id]}` : `/plan/documents/outgoing/${item.id}`;
  }
}

type Open = { is: 'words' | 'why' | 'add' | 'entries' | 'by' | 'download' | 'links' | 'record' | 'cancel' | 'signed' } | { is: 'copy'; item: SheetItem };

function Managed({ pack, name, back, language, languages, onLanguage }: { pack: ManagerPack } & Shown) {
  const { locale, layout, scale } = useLook();
  const words = closurePaperWords(locale);
  const router = useRouter();
  const phone = layout === 'phone';
  // With larger letters a phone's bar has room for the pack's name and one more thing.
  const tight = phone && scale > 1.4;
  const { projectRole } = useSession();
  const manager = useProjectManager();
  const steps = usePackSteps(pack);
  const spots = useSpots();
  const land = useLanding();
  const tell = useTell();
  const inOrOut = useInOrOut(steps);
  const [open, setOpen] = useState<Open | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const links = usePackLinks(pack.id, !!made).data?.links;
  // Only a file taken as it stands now counts: a reopened pack starts again.
  const [taken, setTaken] = useState<number | null>(null);
  const edits = pack.actions.edit;
  const draft = pack.state === 'draft';
  // Opening the pack again stops its links, so approving it anew starts with none.
  if (made && (draft || !stillOpens(made, links))) setMade(null);
  const offers = usePackOffers(pack.id, edits);
  const settling = useToSettle(pack, language);
  const returned = useReturned(pack);
  const shut = useShut(open, setOpen);
  const notes = useDraftNotes({
    pack,
    language,
    steps,
    settling,
    returned,
    offers: offers.data?.offers ?? null,
    offersLost: lostOf(offers),
    onWords: () => setOpen({ is: 'words' }),
    onAdd: () => setOpen({ is: 'add' }),
    onWhy: () => setOpen({ is: 'why' }),
    onBy: () => setOpen({ is: 'by' }),
    onCopy: (item) => setOpen({ is: 'copy', item }),
  });

  const link = async (days = 30): Promise<boolean> => {
    if (made && open?.is !== 'links') return copyIt(made.url);
    try {
      // Asked for and promised to the clipboard in one press: a browser won't copy once the answer is here.
      const coming = steps.link.mutateAsync(days);
      const ok = await copyIt(coming.then((link) => link.url));
      const { linkId, url, expiresOn } = await coming;
      setMade({ id: linkId, url, until: slipDay({ locale, today: pack.today }, expiresOn) });
      return ok;
    } catch {
      // The step says itself why it failed.
      return true;
    }
  };
  async function copyIt(url: string | Promise<string>): Promise<boolean> {
    const ok = await copied(url);
    if (ok) tell(words.give.copied);
    return ok;
  }
  const settle = (key: string) => {
    spots.goTo(spotOf(settling, key));
    land(`note:${key}`);
  };
  const rest = offers.data?.offers.filter((o) => !o.picked).length ?? 0;
  // While what could go with it isn't here, there is something to add for all anyone knows; the panel for it says how that stands.
  const some = rest > 0 || (edits && !offers.data);
  const empty = pack.sheet.items.length === 0;
  const approve = () =>
    steps.approve.mutate(pack.flagged.length > 0, {
      onSuccess: () => {
        tell(words.told.approved);
        land('link');
      },
    });
  const go = <Approve pack={pack} steps={steps} settling={settling} manager={manager} first={!empty ? null : some ? { words: words.menu.add, to: { onPress: () => setOpen({ is: 'add' }) } } : { words: words.empty.documents, to: { href: '/plan/documents' } }} onSettle={settle} onApprove={approve} />;
  const menuOf: PackSheetProps['menuOf'] = (part, heading) => {
    const lines = part === 'payments' ? partOf(pack.sheet.payments).shown : part === 'open' ? partOf(pack.sheet.open).shown : [];
    const label = interpolate(words.menu.more, { part: heading });
    const groups: MenuWay[][] = [
      part === 'open' ? [{ words: words.menu.entry, onPress: () => setOpen({ is: 'entries' }) }] : [],
      lines.map((l) => ({ words: interpolate(words.menu.out, { what: lineName(locale, l) }), onPress: () => inOrOut.line(l.id, lineName(locale, l), false) })),
    ].filter((g) => g.length);
    return groups.length ? <Menu label={label} button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={label} opens={opens} onPress={onPress} />} groups={groups} /> : null;
  };
  const more = (
    <PaperMore
      groups={[
        tight && languages.length > 1 ? (['en', 'ar'] as const).map((id) => ({ words: words.languages[id], on: language === id, onPress: () => onLanguage(id) })) : [],
        [
          ...(edits
            ? [
                { words: words.menu.add, onPress: () => setOpen({ is: 'add' }) },
                { words: words.menu.entry, onPress: () => setOpen({ is: 'entries' }) },
                { words: words.menu.by, onPress: () => setOpen({ is: 'by' }) },
                { words: words.menu.fresh, onPress: () => steps.fresh.mutate(undefined, { onSuccess: () => tell(words.told.fresh) }) },
              ]
            : []),
          ...(empty && pack.actions.approve ? [{ words: words.go.approve, onPress: approve }] : []),
          ...(draft || pack.state === 'cancelled' ? [] : [{ words: words.menu.links, onPress: () => setOpen({ is: 'links' }) }]),
          ...(pack.actions.reopen ? [{ words: words.menu.reopen, onPress: () => steps.reopen.mutate(undefined, { onSuccess: ({ composed }) => tell(composed ? words.told.reopened : words.told.reopenedAsItWas) }) }] : []),
        ],
        pack.actions.cancel ? [{ words: words.menu.cancel, onPress: () => setOpen({ is: 'cancel' }) }] : [],
      ]}
    />
  );
  const failed = [steps.fresh, steps.reopen].find((s) => s.error)?.error;
  return (
    <>
      <Paper
        name={name}
        state={words.states[pack.state]}
        steps={pack.state === 'cancelled' ? undefined : <PaperSteps label={words.steps.label} of={stepsOf(locale, pack)} />}
        back={back}
        language={language}
        label={messages(language).closure.document.heading}
        end={
          <>
            {tight ? null : <InLanguage label={words.language} language={language} languages={languages} onLanguage={onLanguage} />}
            {more}
            {draft && !phone ? go : null}
          </>
        }
        follows={!draft}
        aside={
          draft ? (
            <Beside pack={pack} returned={returned} bare={empty && !some} failed={failed} />
          ) : (
            <Given
              pack={pack}
              steps={steps}
              manager={manager}
              leads={projectRole === 'manager'}
              made={made}
              taken={!!made || taken === pack.version}
              onLink={link}
              onDownload={() => setOpen({ is: 'download' })}
              onLinks={() => setOpen({ is: 'links' })}
              onRecord={() => setOpen({ is: 'record' })}
              onCopy={() => setOpen({ is: 'signed' })}
              onPrepared={(id) => router.push(packHref(id))}
            />
          )
        }
        foot={draft && phone ? go : undefined}
      >
        <PackSheet
          sheet={pack.sheet}
          logo={pack.logo}
          covers={pack.covers}
          language={language}
          letter={letterOf(pack, language)}
          answer={pack.answer}
          approval={approvalOf(pack)}
          file={(item) => {
            const href = recordOf(item, pack.changeRequests);
            return { to: href ? { href } : null, leave: edits ? () => inOrOut.files([{ type: item.type, id: item.id }], shortName(locale, item), false) : undefined };
          }}
          notes={notes.parts}
          noteOfFile={notes.file}
          noteOfLine={notes.line}
          noteOfGone={notes.gone}
          menuOf={edits ? menuOf : undefined}
          spot={spots.spot}
        />
      </Paper>
      {open?.is === 'words' ? <WordsPanel pack={pack} steps={steps} language={language} onClose={shut} /> : null}
      {open?.is === 'why' ? <WhyPanel pack={pack} steps={steps} onClose={shut} /> : null}
      {open?.is === 'add' ? <AddPanel pack={pack} steps={steps} offers={offers} onAdded={(id) => settling.settle(id)} onClose={shut} /> : null}
      {open?.is === 'entries' ? <EntriesPanel pack={pack} steps={steps} onClose={shut} /> : null}
      {open?.is === 'by' ? <ByPanel pack={pack} steps={steps} onClose={shut} /> : null}
      {open?.is === 'download' ? <DownloadPanel pack={pack} steps={steps} language={language} onClose={shut} onTaken={() => setTaken(pack.version)} /> : null}
      {open?.is === 'links' ? <LinksPanel pack={pack} steps={steps} made={made} onLink={link} onStopped={(id) => setMade((was) => (was?.id === id ? null : was))} onClose={shut} /> : null}
      {open?.is === 'record' ? <RecordPanel pack={pack} steps={steps} onClose={shut} /> : null}
      {open?.is === 'cancel' ? <CancelPanel pack={pack} steps={steps} onClose={shut} /> : null}
      {open?.is === 'signed' ? <SignedPanel id={pack.id} name={name} onDone={() => void steps.refresh().then(shut)} onClose={shut} /> : null}
      {/* The pack reads from the records that the copy is here now. */}
      {open?.is === 'copy' ? <SignedPanel key={open.item.id} id={open.item.id} name={shortName(locale, open.item)} onDone={() => steps.fresh.mutate(undefined, { onSettled: shut })} onClose={shut} /> : null}
    </>
  );
}

/** At the head of a draft's column: what approving does, and whose the notes are. */
function Beside({ pack, returned, bare, failed }: { pack: ManagerPack; returned: ReturnType<typeof useReturned>; /** No file is in it, and none is there to add. */ bare: boolean; failed: unknown }) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const refused = usePackRefusal(pack.party);
  return (
    <View style={{ gap: 8 }}>
      {bare ? (
        <View>
          <Words as="note" weight="600">
            {words.empty.title}
          </Words>
          <Words as="note" tone="mute">
            {words.empty.body}
          </Words>
        </View>
      ) : null}
      {pack.actions.approve ? <SendsNothing /> : null}
      <Words as="note" tone="mute">
        {interpolate(words.note.yours, { party: isolateName(locale, pack.party) })}
      </Words>
      {returned ? <MadeFrom returned={returned} /> : null}
      {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
    </View>
  );
}

/** The one action of a draft: what it lacks, what must be settled, and then approving it. */
function Approve({ pack, steps: { approve }, settling, manager, first, onSettle, onApprove }: { pack: ManagerPack; steps: PackSteps; settling: ToSettle; manager: string | null; first: Parameters<typeof ApproveGo>[0]['settle']; onSettle: (key: string) => void; onApprove: () => void }) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.go;
  const refused = usePackRefusal(pack.party);
  if (pack.archived) return null;
  const { waits, onlyFiles } = settling;
  // Before it is approved, what changed is brought in by putting the pack together again.
  const why = (error: unknown) => {
    const item = error instanceof ItemChanged ? error.called(locale) : null;
    return item ? `${interpolate(words.note.changed.title, { name: item })}. ${words.note.changed.body}` : refused(error);
  };
  return (
    <ApproveGo
      waits={pack.actions.approve ? null : manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}
      settle={first ?? (waits.length ? { words: pluralise(locale, onlyFiles ? w.settle.files : w.settle.things, waits.length), to: { onPress: () => onSettle(waits[0]!) } } : null)}
      words={w}
      approve={approve}
      why={why}
      onApprove={onApprove}
    />
  );
}

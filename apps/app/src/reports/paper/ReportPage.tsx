/**
 * A report (docs/ui/pages/paper.md, sections 1 and 2): the sheet its reader gets, and what is said about it beside it. A manager
 * settles what must be settled and the project manager approves it; then it is given to whoever it is for and never changes.
 * Whoever got it reads the same sheet with nothing beside it but the day it came.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { dayNumber, isoOfDay } from '@almodeer/charts';
import type { ReportPaper } from '@almodeer/domain';
import { daysLate, deputyDoneWords, formatDate, interpolate, personName, pluralise, reportPaperWords, slipDay, slipLateness, type Locale } from '@almodeer/i18n';
import { Act, Acts, Loading, NotLoaded, NotSaved, Panel, Paper, Tool, useInFrame, useLanding, useLook, useTell, Words } from '../../kit';
import { BesideCards, PaperComing, PaperMore, type PaperStep, PaperSteps, useSpots } from '../../kit/sheet';
import { Menu } from '../../kit/parts/Menu';
import type { MenuWay } from '../../kit/parts/contract';
import { useSaidPanel } from '../../conversation/SaidOf';
import { useShut } from '../../state/goOn';
import { DotsThreeIcon } from '../../ui/icons';
import { useOpenedPaper, useProjectManager } from '../../living/outgoing/useOutgoingPage';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useSession } from '../../state/session';
import { Talk } from '../../status/Talk';
import { useReport, useReportLive, type LaidFigure, type LaidReport, type ManagedReport, type ReportPage as Served } from '../data';
import { useReportLinks } from '../delivery/data';
import { sourceTarget } from '../figures';
import { AGAIN, REPORTS_PAGE, reportPage } from '../page/hrefs';
import { useReportRefusal } from '../page/refusals';
import { reportNamed } from '../page/words';
import { useDraftNotes, useInOrOut, useToSettle, type DraftNotesProps } from './DraftNotes';
import { ApproveGo, SendsNothing } from '../../links/ApproveGo';
import { copied } from '../../links/giving';
import { InLanguage } from '../../links/InLanguage';
import { stillOpens, type Made } from '../../links/made';
import { BeforeCard, SetUpCard } from './Before';
import { Given, LinksPanel } from './Given';
import { AddPanel, CancelPanel, DownloadPanel, FigurePanel, FiguresPanel, WordsPanel } from './panels';
import { ApprovePanel, Meanwhile } from './Meanwhile';
import { ReportSheet, type Opens } from './ReportSheet';
import { useTakeGiven } from './takeFile';
import { useReportSteps, type BlockKey, type LinksThen, type ReportSteps } from './useReportSteps';

/** The same report with today's figures has an address of its own, so going back leads to the copy. */
const TODAY = 'live';
const todays = (id: string) => `${reportPage(id)}?view=${TODAY}`;

const useBack = () => ({ words: useLook().m.reports.page.title, href: REPORTS_PAGE });

export function ReportPage({ id }: { id: string }) {
  const { locale, m } = useLook();
  const back = useBack();
  const read = useReport(id, locale);
  const page = read.data;
  const [chosen, setChosen] = useState<Locale | null>(null);
  const params = useLocalSearchParams<{ view?: string; asked?: string }>();
  const today = params.view === TODAY;
  const name = page ? reportNamed(locale, { title: page.title, kind: page.kind, occursOn: page.view === 'manager' ? page.occursOn : null, period: { to: page.view === 'manager' ? page.period.to : page.sentOn } }).name : m.reports.page.title;
  useInFrame({ name, back, wide: true, quiet: true, alone: true });
  if (!page) return <PaperComing name={name} back={back} read={read} />;
  const laid = page.laid.find((l) => l.language === (chosen ?? locale)) ?? page.laid[0]!;
  if (today && page.status === 'sent' && (page.view === 'manager' || page.live))
    return <Todays id={page.id} name={name} sentOn={page.sentOn ? slipDay({ locale, today: page.today }, page.sentOn) : null} language={laid.language} languages={page.laid.map((l) => l.language)} onLanguage={setChosen} />;
  const shown = { name, laid, paper: page.papers.find((p) => p.language === laid.language)!, languages: page.laid.map((l) => l.language), onLanguage: setChosen };
  return page.view === 'manager' ? <Managed key={page.id} page={page} again={params.asked === AGAIN} {...shown} /> : <ToRead page={page} {...shown} />;
}

interface Shown {
  name: string;
  laid: LaidReport;
  paper: ReportPaper;
  languages: readonly Locale[];
  onLanguage: (language: Locale) => void;
}

const figuresOf = (laid: Pick<LaidReport, 'blocks'>): Map<string, LaidFigure> => new Map(laid.blocks.flatMap((b) => b.figures.map((f) => [f.key, f] as const)));

/** With larger letters a phone's bar has room for the report's name and one more thing: its languages are then behind the dots. */
const isTight = (layout: ReturnType<typeof useLook>['layout'], scale: number) => layout === 'phone' && scale > 1.4;
const inLanguages = (locale: Locale, { language, languages, onLanguage }: { language: Locale } & Pick<Shown, 'languages' | 'onLanguage'>): MenuWay[] =>
  languages.length > 1 ? (['en', 'ar'] as const).map((id) => ({ words: reportPaperWords(locale).languages[id], on: language === id, onPress: () => onLanguage(id) })) : [];

/** Whoever it was given to: the copy as it was approved, and, for our own side, what the records say today. */
function ToRead({ page, name, laid, paper, languages, onLanguage }: { page: Extract<Served, { view: 'shared' }> } & Shown) {
  const { locale, layout, scale } = useLook();
  const words = reportPaperWords(locale);
  const tight = isTight(layout, scale);
  const { org, project, projectRole } = useSession();
  const tasks = useTaskSheet();
  const [talk, setTalk] = useState(false);
  const take = useTakeGiven(project?.id ?? '', page.id);
  useOpenedPaper(page.id);
  const conversation = useSaidPanel({ type: 'outgoing', id: page.id });
  const date = slipDay({ locale, today: page.today }, page.sentOn);
  const figures = figuresOf(laid);
  const taskOf = (key: string) => {
    const target = sourceTarget(figures.get(key)?.source as never);
    return target?.kind === 'task' ? target.taskId : null;
  };
  // Whoever reads the schedule opens a task from its date; nothing else of the project is theirs to open from here.
  const opens: Opens | undefined = projectRole === 'team' || projectRole === 'sponsor' ? { can: (key) => taskOf(key) !== null, open: (key) => { const task = taskOf(key); if (task) tasks.open(task); } } : undefined;
  const speaks = page.commentReaders.team || page.commentReaders.sponsor;
  const file = () => take.mutate(laid.language);
  return (
    <>
      <Paper
        name={name}
        back={useBack()}
        language={laid.language}
        label={paper.title}
        end={
          <>
            {layout === 'phone' ? null : (
              <Act waiting={take.isPending} onPress={file}>
                {take.isPending ? words.download.preparing : words.menu.download}
              </Act>
            )}
            {tight ? null : <InLanguage label={words.language} language={laid.language} languages={languages} onLanguage={onLanguage} />}
            <PaperMore groups={[tight ? inLanguages(locale, { language: laid.language, languages, onLanguage }) : [], [...(layout === 'phone' ? [{ words: words.menu.download, onPress: file }] : []), ...(speaks && opens ? [{ words: words.menu.talk, onPress: () => setTalk(true) }] : []), ...conversation.ways]]} />
          </>
        }
        above={take.error ? <NotSaved asked="file" error={take.error} /> : undefined}
        aside={
          <View>
            <Words as="name" weight="600" heading={2}>
              {words.readers.title}
            </Words>
            <Words as="note" tone="mute">
              {[interpolate(words.readers.on, { date }), page.live ? words.readers.live : null].filter(Boolean).join(' ')}
            </Words>
            {page.live ? (
              <Acts>
                <Act href={todays(page.id)}>{words.menu.today}</Act>
              </Acts>
            ) : null}
          </View>
        }
      >
        <ReportSheet paper={paper} from={org.name} logo={page.logo} project={project?.name ?? ''} foot={reportPaperWords(laid.language).sheet.copy} opens={opens} />
      </Paper>
      {talk && project ? (
        <Panel open onClose={() => setTalk(false)} title={words.talk}>
          <Talk target={{ projectId: project.id, subjectType: 'report', subjectId: page.id, readers: { kind: 'report', ...page.commentReaders } }} />
        </Panel>
      ) : null}
      {conversation.panel}
    </>
  );
}

/** The same report with what the records say now, under the reader's own access. */
function Todays({ id, name, sentOn, language, languages, onLanguage }: { id: string; name: string; sentOn: string | null; language: Locale; languages: readonly Locale[]; onLanguage: (language: Locale) => void }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).todays;
  const { org, project } = useSession();
  const live = useReportLive(id, language, true);
  const back = { words: w.copy, href: reportPage(id) };
  return (
    <Paper
      name={name}
      state={w.title}
      back={back}
      language={language}
      end={<InLanguage label={reportPaperWords(locale).language} language={language} languages={languages} onLanguage={onLanguage} />}
      aside={
        <View>
          <Words as="name" weight="600" heading={2} landing>
            {w.title}
          </Words>
          <Words as="note" tone="mute">
            {sentOn ? interpolate(w.body, { date: sentOn }) : w.bodyNone}
          </Words>
          <Acts>
            <Act href={reportPage(id)}>{w.back}</Act>
          </Acts>
        </View>
      }
    >
      {live.data ? (
        <ReportSheet paper={live.data.paper} from={org.name} project={project?.name ?? ''} foot={reportPaperWords(language).sheet.todays} />
      ) : live.isPending ? (
        <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
      ) : (
        <NotLoaded error={live.error} onRetry={() => void live.refetch()} />
      )}
    </Paper>
  );
}

function stepsOf(locale: Locale, page: ManagedReport): PaperStep[] {
  const w = reportPaperWords(locale).steps;
  const on = (day: string | null) => day && slipDay({ locale, today: page.today }, day, true);
  const sent = page.status === 'sent';
  const approved = sent || page.status === 'approved';
  return [
    { words: w.prepared, is: 'done' },
    approved ? { words: w.approved, is: 'done', on: on(page.approvedOn) } : { words: w.approve, is: 'now' },
    sent ? { words: w.given, is: 'done', on: on(page.sentOn) } : { words: w.give[page.audience], is: approved ? 'now' : 'next' },
  ];
}

/** How far it has come, in a word: what a phone says under its name. */
function stateOf(locale: Locale, page: ManagedReport): string {
  const { statuses } = useLook().m.reports.page;
  const late = page.late && page.occursOn ? daysLate(page.occursOn, page.today) : 0;
  return late > 0 ? `${statuses[page.status]}${locale === 'ar' ? '، ' : ', '}${slipLateness(locale, late)}` : statuses[page.status];
}

type Open = { is: 'words' | 'add' | 'parts' | 'download' | 'links' | 'talk' | 'cancel' | 'approve' } | { is: 'figure'; key: string } | { is: 'figures'; of: readonly string[]; name: string };

function Managed({ page, again, name, laid, paper, languages, onLanguage }: { page: ManagedReport; again: boolean } & Shown) {
  const { locale, layout, scale } = useLook();
  const words = reportPaperWords(locale);
  const { org, project, projectRole } = useSession();
  const phone = layout === 'phone';
  const tight = isTight(layout, scale);
  const readOnly = !!project?.archivedOn;
  const manager = useProjectManager();
  const steps = useReportSteps(page);
  const spots = useSpots();
  const land = useLanding();
  const tell = useTell();
  const inOrOut = useInOrOut(steps);
  const conversation = useSaidPanel({ type: 'outgoing', id: page.id });
  const [open, setOpen] = useState<Open | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const links = useReportLinks(page.id, !!made).data?.links;
  // Only a file taken as it stands now counts: a reopened report starts again.
  const [taken, setTaken] = useState<number | null>(null);
  const settling = useToSettle(page, laid, paper);
  const draft = page.status === 'draft';
  // A link shows whatever is approved last, so one that was made here is still the one to give once a reopened report is approved again.
  if (made && !stillOpens(made, links)) setMade(null);
  const edits = draft && page.actions.edit && !readOnly;
  const notes: DraftNotesProps = { page, laid, paper, steps, settling, onWords: () => setOpen({ is: 'words' }), onAdd: () => setOpen({ is: 'add' }), onOut: (change, part) => inOrOut(change, part, false) };
  const noteOf = useDraftNotes(notes);
  const setUp = (beside: boolean) => <SetUpCard {...notes} beside={beside} readOnly={readOnly} onParts={() => setOpen({ is: 'parts' })} />;
  const figures = figuresOf(laid);
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const shut = useShut(open, setOpen);

  const link = async (days = 30): Promise<boolean> => {
    if (made && open?.is !== 'links') return copyIt(made.url);
    try {
      // Asked for and promised to the clipboard in one press: a browser won't copy once the answer is here.
      const coming = steps.link.mutateAsync(days);
      const ok = await copyIt(coming.then((link) => link.url));
      const { linkId, url } = await coming;
      setMade({ id: linkId, url, until: date(isoOfDay(dayNumber(page.today) + days)) });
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
    spots.goTo(key);
    land(`note:${key}`);
  };
  const approve = (then?: LinksThen) =>
    steps.approve.mutate(
      { includeOnPurpose: page.flagged.blocks.length + page.flagged.entries.length > 0, links: then },
      {
        onSuccess: () => {
          shut();
          tell(words.told.approved);
          land('link');
        },
      },
    );
  // Where whoever has a link would see this version at once, that is said and chosen before it is approved.
  const { meanwhile } = page;
  const asks = !!meanwhile && open?.is === 'approve';
  const go = <Approve page={page} approve={asks ? null : steps.approve} waits={settling.waits} manager={manager} readOnly={readOnly} onSettle={settle} onApprove={meanwhile ? () => setOpen({ is: 'approve' }) : () => approve()} />;
  const listed = open?.is === 'figures' ? open : null;
  const figure = open?.is === 'figure' ? figures.get(open.key) : undefined;
  const figuresIn = (of: readonly string[]) => [...figuresOf({ ...laid, blocks: laid.blocks.filter((b) => of.includes(b.key)) }).values()];
  /** What may be done with a part of the sheet. One that holds several of the report's parts, or half of one, names each that it leaves out. */
  const heads = ({ blocks, heading }: { blocks: readonly string[]; heading: string }) => {
    const alone = blocks.length === 1 && paper.parts.filter((p) => p.blocks.includes(blocks[0]!)).length === 1;
    const nameOf = (key: string) => (alone ? heading : (laid.blocks.find((b) => b.key === key)?.heading ?? heading));
    const label = interpolate(words.menu.more, { part: heading });
    return (
      <Menu
        label={label}
        button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={label} opens={opens} onPress={onPress} />}
        groups={[
          figuresIn(blocks).length ? [{ words: words.menu.figures, onPress: () => setOpen({ is: 'figures', of: blocks, name: heading }) }] : [],
          blocks.map((key) => ({ words: alone ? words.menu.out : interpolate(words.menu.outOf, { part: nameOf(key) }), onPress: () => inOrOut({ of: 'block', key: key as BlockKey }, nameOf(key), false) })),
        ].filter((g) => g.length)}
      />
    );
  };
  const more = (
    <PaperMore
      groups={[
        tight ? inLanguages(locale, { language: laid.language, languages, onLanguage }) : [],
        [
          ...(edits ? [{ words: words.menu.add, onPress: () => setOpen({ is: 'add' }) }, { words: words.menu.fresh, onPress: () => steps.fresh.mutate(undefined, { onSuccess: () => tell(words.told.fresh) }) }] : []),
          ...(page.actions.deliver ? [{ words: words.menu.links, onPress: () => setOpen({ is: 'links' }) }] : []),
          { words: words.menu.talk, onPress: () => setOpen({ is: 'talk' }) },
          ...conversation.ways,
          ...(page.actions.reopen && !readOnly ? [{ words: words.menu.reopen, onPress: () => steps.reopen.mutate(undefined, { onSuccess: () => tell(words.told.reopened) }) }] : []),
        ],
        page.actions.cancel && !readOnly ? [{ words: words.menu.cancel, onPress: () => setOpen({ is: 'cancel' }) }] : [],
      ]}
    />
  );
  const failed = [steps.fresh, steps.reopen].find((s) => s.error)?.error;
  return (
    <>
      <Paper
        name={name}
        state={stateOf(locale, page)}
        steps={page.status === 'cancelled' ? undefined : <PaperSteps label={words.steps.label} of={stepsOf(locale, page)} />}
        back={useBack()}
        language={laid.language}
        label={paper.title}
        end={
          <>
            {tight ? null : <InLanguage label={words.language} language={laid.language} languages={languages} onLanguage={onLanguage} />}
            {more}
            {draft && !phone ? go : null}
          </>
        }
        cards
        aside={(beside, width) =>
          draft ? (
            <Beside page={page} steps={steps} approves={!readOnly && page.actions.approve} failed={failed} setUp={beside ? setUp(true) : null} before={beside && page.actions.edit ? <BeforeCard {...notes} spot={spots.spot} /> : null} />
          ) : (
            <Given
              page={page}
              again={again}
              width={width}
              onTaken={() => setTaken(page.version)}
              steps={steps}
              manager={manager}
              isManager={projectRole === 'manager'}
              readOnly={readOnly}
              made={made}
              taken={!!made || taken === page.version}
              onLink={link}
              onDownload={() => setOpen({ is: 'download' })}
              onLinks={() => setOpen({ is: 'links' })}
              today={todays(page.id)}
            />
          )
        }
        foot={draft && phone && !readOnly ? go : undefined}
        below={(beside) =>
          draft ? (
            <View style={{ gap: 20 }}>
              {edits ? (
                <Acts>
                  <Act onPress={() => setOpen({ is: 'add' })} landing="add">
                    {words.menu.add}
                  </Act>
                </Acts>
              ) : null}
              {beside ? null : setUp(false)}
            </View>
          ) : null
        }
      >
        <ReportSheet
          paper={paper}
          from={org.name}
          logo={page.logo}
          project={project?.name ?? ''}
          foot={page.approvedBy && page.approvedOn ? interpolate(reportPaperWords(laid.language).sheet.approved, { name: personName(laid.language, page.approvedBy), date: formatDate(laid.language, page.approvedOn, 'long') }) : reportPaperWords(laid.language).sheet.draft}
          opens={{ can: (key) => figures.has(key), open: (key) => setOpen({ is: 'figure', key }) }}
          noteOf={noteOf}
          headOf={edits ? heads : undefined}
          heldOf={draft ? (key) => (settling.waits.includes(key) ? (settling.asides.get(key) ?? null) : null) : undefined}
          asideKeys={draft ? [...laid.blocks.filter((b) => b.leftOut).map((b) => b.key), ...page.removed.map((r) => r.key)] : []}
          spot={spots.spot}
          carded={draft}
        />
      </Paper>
      {asks && meanwhile ? <ApprovePanel page={page} open={meanwhile} steps={steps} onApprove={approve} onClose={shut} /> : null}
      {open?.is === 'words' ? <WordsPanel page={page} steps={steps} language={laid.language} words={page.words[laid.language]} onClose={shut} /> : null}
      {open?.is === 'add' || open?.is === 'parts' ? <AddPanel key={open.is} page={page} steps={steps} held={open.is === 'parts' ? laid.blocks : null} onClose={shut} /> : null}
      {open?.is === 'cancel' ? <CancelPanel steps={steps} onClose={shut} /> : null}
      {open?.is === 'links' ? <LinksPanel page={page} steps={steps} made={made} onLink={link} onStopped={(id) => setMade((was) => (was?.id === id ? null : was))} onClose={shut} /> : null}
      {open?.is === 'download' ? <DownloadPanel id={page.id} language={laid.language} onClose={shut} onTaken={() => setTaken(page.version)} /> : null}
      {open?.is === 'talk' ? (
        <Panel open onClose={shut} title={words.talk}>
          <Talk target={{ projectId: page.projectId, subjectType: 'report', subjectId: page.id, readers: { kind: 'report', ...page.commentReaders } }} />
        </Panel>
      ) : null}
      {figure ? <FigurePanel key={figure.key} page={page} steps={steps} figure={figure} onClose={shut} /> : null}
      {listed ? <FiguresPanel key={listed.of.join()} page={page} steps={steps} name={listed.name} figures={figuresIn(listed.of)} onClose={shut} /> : null}
      {conversation.panel}
    </>
  );
}

/**
 * Beside a draft: what its reader sees meanwhile, how it is set up, what is settled or known first, what approving does and whose
 * these notes are. With no column for them the set-up stands under the sheet, the notes under their parts, and the day its figures
 * are from and the day it is due are said here.
 */
function Beside({ page, steps, approves, failed, setUp, before }: { page: ManagedReport; steps: ReportSteps; approves: boolean; failed: unknown; setUp: ReactNode; before: ReactNode }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).note;
  const refused = useReportRefusal();
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const days = setUp ? [] : [page.composedOn < page.today ? interpolate(w.from, { date: date(page.composedOn) }) : null, page.occursOn ? interpolate(page.occursOn < page.today ? w.due.was : w.due.on, { date: date(page.occursOn) }) : null];
  return (
    <BesideCards>
      {page.meanwhile ? <Meanwhile page={page} open={page.meanwhile} steps={steps} stops={approves} /> : null}
      {setUp}
      {before}
      <View style={{ gap: 8, paddingHorizontal: setUp ? 4 : 0 }}>
        {approves ? <SendsNothing writing={page.drafting ? deputyDoneWords(locale).report.approve : null} shows={!!page.meanwhile} /> : null}
        <Words as="note" tone="mute">
          {[setUp ? w.yours.beside : w.yours.between, ...days].filter(Boolean).join(' ')}
        </Words>
        {failed ? <NotSaved error={failed} why={refused(failed)} /> : null}
      </View>
    </BesideCards>
  );
}

/** `approve`: what became of the last press; nothing while a panel says it. */
function Approve({ page, approve, waits, manager, readOnly, onSettle, onApprove }: { page: ManagedReport; approve: ReportSteps['approve'] | null; waits: readonly string[]; manager: string | null; readOnly: boolean; onSettle: (key: string) => void; onApprove: () => void }) {
  const { locale } = useLook();
  const words = reportPaperWords(locale);
  const w = words.go;
  const refused = useReportRefusal();
  if (readOnly) return null;
  return (
    <ApproveGo
      waits={page.actions.approve ? null : manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone}
      settle={waits.length ? { words: pluralise(locale, w.settle, waits.length), to: { onPress: () => onSettle(waits[0]!) } } : null}
      words={w}
      approve={approve ?? { isPending: false, error: null }}
      why={refused}
      onApprove={onApprove}
    />
  );
}

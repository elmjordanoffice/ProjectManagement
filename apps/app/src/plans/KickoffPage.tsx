/**
 * The two papers for the kick-off: the outline of its slides, and the first email to the client. The app sends neither:
 * the page says how far each is, a manager takes the words along, and the project manager says when the email went.
 * Once the kick-off was held they are a record: the page says the day it was held, and asks for nothing.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { deputyDoneWords, interpolate, isolate, kickoffHeld, kickoffPageWords, kickoffStands, partsWords, personName, planPageWords, plansPageWords, slipDay, type Locale } from '@almodeer/i18n';
import { ClauseSources } from '../contract/clauses';
import { Act, Acts, BackTo, Brief, ByHand, Demo, Go, Loading, NotLoaded, NotSaved, NotShared, Panel, Paper, Part, Second, useEnded, useInFrame, useLanding, useLook, useTell, Views, Words, type LineNote, type MenuWay } from '../kit';
import { Letterhead, OnFoot, PaperMore, SheetTitle, useSpots } from '../kit/sheet';
import { copied as copies } from '../lib/copied';
import { InLanguage } from '../links/InLanguage';
import { ofThisPress } from '../lib/fromPanel';
import { ForClient } from '../living/outgoing/ForClient';
import { useProjectManager } from '../living/outgoing/useOutgoingPage';
import { usePlanLive } from '../plan/data';
import { PAGE_HREF } from '../shell/nav';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { isRunning, runErrorText, useKickoff } from './data';
import { Head, Say } from './Head';
import { letterOf, plainText, slidesOf } from './kickoffContent';
import { NotHere } from './NotHere';
import { SaveState, saysMore } from './PlanLine';
import { NoteName, Ways } from './PointNote';
import { BothStand } from './SectionPanel';
import { CitesList, ClausesFrom, useCites } from './sheet/Cites';
import { Letter } from './sheet/Letter';
import { Slides } from './sheet/Slides';
import { EmailPanel, SlidePanel, useLacks } from './SlidePanel';
import { useClauses } from './useClauses';
import { useKickoffChanges, useKickoffDesk, type Draft, type KickoffChanges, type KickoffDesk, type KickoffDraft, type KickoffKind, type KickoffPages } from './useKickoffPaper';

/** Two presses this close together are one: the button that was pressed has become another. */
const TWICE = 400;

/** Back to the plans, or to Plan for whoever isn't shown the kick-off: they may not be shown the plans either. */
const useBack = (shown = true) => {
  const { m } = useLook();
  return shown ? { words: m.plans.title, href: PAGE_HREF.plans } : { words: m.nav.spaces.plan, href: '/plan' as const };
};

export function KickoffPage({ email = false }: { /** The address opens the email. */ email?: boolean }) {
  const { locale } = useLook();
  const w = kickoffPageWords(locale);
  const read = useKickoff();
  usePlanLive();
  const { project } = useSession();
  const state = read.data;
  const back = useBack(!state || state.visible);
  const papers = state?.visible && (state.charterApproved || state.drafts.some((d) => d.draft)) ? state : null;
  const paper = !!papers || read.isPending;
  const held = state?.visible ? kickoffHeld({ locale, today: state.today }, state.started) : null;
  useInFrame({ name: w.name, back, wide: paper, quiet: paper, alone: paper });
  if (papers) return <Papers of={papers} email={email} />;
  if (read.isPending) {
    return (
      <Paper name={w.name} back={back}>
        <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
      </Paper>
    );
  }
  const says = () => {
    if (!state) return <NotLoaded error={read.error} onRetry={() => void read.refetch()} />;
    if (!state.visible) return <NotShared back={back} />;
    const open = !project?.archivedOn;
    const { minutes } = w.record;
    if (held) return <NotHere words={held} known={open ? `${w.record.none.both} ${state.ai.available ? minutes.read : minutes.words}` : w.record.none.both} start={open ? { words: minutes.go, href: `${PAGE_HREF.documents}?add=minutes` } : undefined} />;
    if (!state.ai.available) return <NotHere words={w.off} known={open ? w.elsewhere.words : null} start={open ? { words: w.elsewhere.go, href: `${PAGE_HREF.documents}?add=1` } : undefined} />;
    return <NotHere words={w.needs.words} start={!open ? undefined : { words: w.needs.go, href: `${PAGE_HREF.plans}/charter` }} />;
  };
  return <Brief name={w.name} back={<BackTo {...back} />} waiting={!state?.visible} top={says()} />;
}

interface PaperOf {
  of: KickoffPages;
  /** The one that is shown. */
  one: KickoffDraft;
  changes: KickoffChanges;
  /** The way to the other of the two. */
  which: ReactNode;
  readOnly: boolean;
}

function Papers({ of, email }: { of: KickoffPages; email: boolean }) {
  const { locale } = useLook();
  const words = kickoffPageWords(locale);
  const w = words.which;
  const router = useRouter();
  const { project } = useSession();
  const changes = useKickoffChanges();
  const [kind, setKind] = useState<KickoffKind>(email ? 'client_email' : 'kickoff_outline');
  useEffect(() => setKind(email ? 'client_email' : 'kickoff_outline'), [email]);
  const choose = (next: KickoffKind) => {
    setKind(next);
    router.setParams({ draft: next === 'client_email' ? 'email' : undefined });
  };
  const which = (
    <Views
      at="line"
      label={w.label}
      of={[
        { id: 'kickoff_outline', words: w.outline },
        { id: 'client_email', words: w.email },
      ]}
      shown={kind}
      onShow={choose}
    />
  );
  const one = of.drafts.find((d) => d.kind === kind);
  useEnded(isRunning(one?.run?.status), one?.run?.status === 'failed' ? words.failed.title : deputyDoneWords(locale).paper, kind);
  if (!one) return null;
  const all = { of, one, changes, which, readOnly: !!project?.archivedOn };
  return one.draft ? <Written key={kind} {...all} draft={one.draft} /> : <Unwritten key={kind} {...all} />;
}

function Unwritten({ of, one: { kind, run }, changes: { have, why }, which, readOnly }: PaperOf) {
  const { locale, layout, m } = useLook();
  const w = kickoffPageWords(locale);
  const tell = useTell();
  const { org, project } = useSession();
  const held = kickoffHeld({ locale, today: of.today }, of.started);
  const names = plansPageWords(locale).kickoff;
  const phone = layout === 'phone';
  const at = kind === 'client_email' ? 'email' : 'outline';
  const running = isRunning(run?.status);
  const failed = run?.status === 'failed';
  const others = of.drafts.filter((d) => d.kind !== kind && !d.draft && !isRunning(d.run?.status)).map((d) => d.kind);
  const ask = (kinds: readonly KickoffKind[]) => have.mutate({ kinds }, { onSuccess: () => tell(kinds.length > 1 ? w.told.writingBoth : w.told.writing) });
  const both = others.length > 0 && !failed;
  const go = both ? w.none.both : failed ? w.failed.go : w.none.go;
  const askAll = () => ask(both ? ['kickoff_outline', 'client_email'] : [kind]);
  // Asked for on the page of the other one, for that one alone, it is said there.
  const problem = have.error && have.variables.kinds.includes(kind) ? <NotSaved error={have.error} why={why(have.error)} /> : null;
  // After the kick-off it may still be wanted among the project's papers, but nothing asks for it.
  const late: MenuWay[] = held && of.ai.available && !readOnly && !running ? [{ words: go, onPress: askAll }, ...(both ? [{ words: w.none.only[at], onPress: () => ask([kind]) }] : [])] : [];
  const says = (): ReactNode => {
    if (running) return <Loading blocks={[{ kind: 'words', count: 4 }]} />;
    if (held && !failed) {
      return (
        <>
          <Words tone="mute">{w.record.none[at]}</Words>
          {problem}
        </>
      );
    }
    return (
      <>
        <Words as="name">{failed ? w.failed.title : names.none}</Words>
        <Words tone="mute" style={{ marginTop: 6 }}>
          {failed ? runErrorText(m, run?.errorCode ?? null) : w.none[at]}
        </Words>
        {readOnly ? null : held ? (
          problem
        ) : of.ai.available ? (
          <View style={{ marginTop: 18 }}>
            <Acts>
              <Go waiting={have.isPending} onPress={askAll}>
                {go}
              </Go>
              {both ? <Act onPress={() => ask([kind])}>{w.none.only[at]}</Act> : null}
            </Acts>
            {problem}
          </View>
        ) : (
          <Words style={{ marginTop: 18 }}>{w.off}</Words>
        )}
      </>
    );
  };
  return (
    <Paper
      name={w.name}
      back={useBack()}
      state={held ?? undefined}
      label={at === 'email' ? names.email : names.outline}
      version={which}
      end={late.length ? <PaperMore groups={[late]} /> : undefined}
      above={phone ? <View style={{ alignItems: 'flex-start' }}>{which}</View> : undefined}
      aside={
        running ? (
          <Head title={w.drafting.title} deputy>
            <Say>{w.drafting.body}</Say>
          </Head>
        ) : held && !phone ? (
          <Head title={held} />
        ) : undefined
      }
    >
      <Part first>
        <Letterhead from={org.name} project={project?.name ?? ''} />
        <SheetTitle>{at === 'email' ? names.email : names.outline}</SheetTitle>
      </Part>
      <Part>{says()}</Part>
    </Paper>
  );
}

type Opened = { is: 'slide'; id: string } | { is: 'email' } | { is: 'again'; language: Locale } | { is: 'sent' };

function Written({ of, one, changes, which, readOnly, draft }: PaperOf & { draft: Draft }) {
  const { locale, layout, m, scale } = useLook();
  const w = kickoffPageWords(locale);
  const { org, project } = useSession();
  const desk = useKickoffDesk({ ...one, draft });
  const clausesOf = useClauses(true);
  const spots = useSpots();
  const tell = useTell();
  const land = useLanding();
  const lacks = useLacks(desk);
  const held = kickoffHeld({ locale, today: of.today }, of.started);
  /** A record is read as it stands, until someone asks to change it. */
  const [changing, setChanging] = useState(false);
  const [open, setOpen] = useState<Opened | null>(null);
  // Only for the words as they stand now: once they change, what was opened in the person's own email is an older letter.
  const [mailed, setMailed] = useState<string | null>(null);
  const since = useRef(0);
  /** The words that were last copied, or that couldn't be. */
  const [took, setTook] = useState<{ words: string; done: boolean } | null>(null);
  const phone = layout === 'phone';
  const shut = useShut(open, setOpen);
  const { kind, kept, language } = desk;
  const editable = desk.editable && (!held || changing);
  const isEmail = kind === 'client_email';
  const inPlace = editable && layout === 'desktop';
  const text = plainText(desk.of, kept, (n) => interpolate(kickoffPageWords(language).outline.slide, { number: String(n) }));
  const state = kickoffStands({ locale, today: of.today }, { kind, charterApproved: true, run: one.run?.status ?? null, written: true, sentOn: draft.sentOn, held: !!held });
  const opened = mailed === text;
  const copied = took?.words === text ? took.done : null;
  const marks = isEmail && desk.editable && of.canMarkSent;
  const sends = marks && !held;

  const copy = () => {
    setTook(null);
    void copies(text).then((done) => {
      setTook({ words: text, done });
      if (!done) return;
      tell(w.told.copied);
      if (held) land('about');
    });
  };
  const mail = () => {
    const { subject, body } = letterOf(kept);
    since.current = Date.now();
    setMailed(text);
    tell(w.email.opened);
    void Linking.openURL(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replaceAll('\n', '\r\n'))}`).catch(() => undefined);
  };
  const mark = () => {
    if (Date.now() - since.current > TWICE) setOpen({ is: 'sent' });
  };
  const toBoth = () => spots.goTo('both');

  const unverified = (draft.outline ?? draft.email)?.unverified ?? [];
  const noteOf = (values: readonly string[]): LineNote[] => values.map((value) => ({ key: value, asks: true, words: <Check value={value} /> }));
  const inWords = (words: string) => (desk.editable && !held ? unverified.filter((v) => words.includes(v)) : []);

  const change = () => {
    // A phone and a tablet open the email to change it. A slide is chosen on the sheet first.
    if (isEmail && layout !== 'desktop') return setOpen({ is: 'email' });
    setChanging(true);
    const first = slidesOf(kept)[0]?.id ?? 'add';
    land(isEmail ? 'email:body' : layout === 'desktop' ? `slide:${first}` : `pencil:${first}`);
  };
  const rewrites = desk.editable && of.ai.available && of.charterApproved;
  const anew: MenuWay[] = rewrites ? [{ words: w.again.menu, onPress: () => setOpen({ is: 'again', language }) }] : [];
  // It stands in one language at a time, so the other one is asked for first. With large text a phone's bar has no room for the switch.
  const other: Locale = language === 'en' ? 'ar' : 'en';
  const inOther = () => setOpen({ is: 'again', language: other });
  const tight = phone && scale > 1.4;
  if (tight && rewrites) anew.push({ words: w.other[other].title, onPress: inOther });
  const speaks = rewrites && !tight ? <InLanguage label={w.language} language={language} languages={['en', 'ar']} onLanguage={(to) => to !== language && inOther()} /> : null;
  const ways: MenuWay[][] = held
    ? [
        [{ words: isEmail ? w.email.copy : w.outline.copy, onPress: copy }],
        [...(desk.editable && !changing ? [{ words: isEmail ? w.edit.email : w.record.slides, onPress: change }] : []), ...anew],
      ]
    : [anew];
  const action = held ? (
    changing ? (
      <Second
        small
        wide={phone}
        onPress={() => {
          setChanging(false);
          land('about');
        }}
      >
        {planPageWords(locale).edit.done}
      </Second>
    ) : null
  ) : isEmail ? (
    sends ? (
      <Go wide={phone} landing="mail" onPress={opened ? mark : mail}>
        {opened ? w.sent.menu : partsWords(locale).message.open}
      </Go>
    ) : null
  ) : isRunning(one.run?.status) ? null : (
    <View style={{ rowGap: 10 }}>
      {phone && copied === false ? (
        <OnFoot message>
          <ByHand words={text} />
        </OnFoot>
      ) : null}
      <Go wide={phone} landing="copy" onPress={copy}>
        {copied ? w.told.copied : w.outline.copy}
      </Go>
    </View>
  );
  const saves = editable && (layout === 'desktop' || saysMore(desk)) ? <SaveState desk={desk} needs={lacks} onBoth={toBoth} /> : null;
  const refs = draft.email?.refs ?? [];
  // A note about a value stands level with it, so what is only worth knowing leaves the column to it.
  const under = layout !== 'desktop' || (isEmail && inWords(text).length > 0);
  const more = refs.length ? <Stands refs={refs} /> : null;
  const hand = draft.handWritten ? (
    <Words as="note" tone="mute">
      {m.plans.withDeputy} <Demo />
    </Words>
  ) : null;

  return (
    <ClausesFrom value={clausesOf}>
      <ClauseSources>
        <Paper
          name={w.name}
          state={held ?? state}
          version={
            <>
              {which}
              {saves}
            </>
          }
          back={useBack()}
          language={language}
          across={!isEmail}
          label={isEmail ? plansPageWords(locale).kickoff.email : plansPageWords(locale).kickoff.outline}
          above={
            phone ? (
              <View style={{ rowGap: 10, alignItems: 'flex-start' }}>
                {which}
                {saves}
              </View>
            ) : undefined
          }
          end={
            ways.some((g) => g.length) || speaks || (action && !phone) ? (
              <>
                {speaks}
                <PaperMore groups={ways} />
                {phone ? null : action}
              </>
            ) : undefined
          }
          foot={phone && action ? action : undefined}
          aside={
            <View style={{ rowGap: 24 }}>
              <About desk={desk} one={one} state={state} held={held} sent={draft.sentOn ? slipDay({ locale, today: of.today }, draft.sentOn) : null} text={{ copy, copied, words: text, mail, opened, marks, sends }} readOnly={readOnly} onAgain={() => setOpen({ is: 'again', language })} onSent={() => setOpen({ is: 'sent' })} />
              {under ? null : more}
            </View>
          }
          below={
            (under && more) || hand ? (
              <View style={{ rowGap: 20 }}>
                {under ? more : null}
                {hand}
              </View>
            ) : undefined
          }
        >
          {desk.written.meanwhile ? (
            <View ref={spots.spot('both')}>
              {isEmail ? (
                <>
                  <BothStand of={desk} section="subject" title={w.email.subject} />
                  <BothStand of={desk} section="body" title={w.email.text} />
                </>
              ) : (
                <BothStand of={desk} section="slides" title={w.edit.slides} />
              )}
            </View>
          ) : null}
          {isEmail ? (
            <Letter desk={desk} inPlace={inPlace} onOpen={editable && !inPlace ? () => setOpen({ is: 'email' }) : undefined} marked={inWords(text)} notes={noteOf(inWords(text))} />
          ) : (
            <Slides
              desk={desk}
              from={org.name}
              project={project?.name ?? ''}
              inPlace={inPlace}
              onOpen={editable ? (id) => setOpen({ is: 'slide', id }) : undefined}
              marked={inWords(text)}
              asks={(slide) => {
                // A value that stands on two slides is asked about under the first.
                const asked = inWords(text).filter((v) => slidesOf(kept).find((s) => [s.title, ...s.points].some((p) => p.includes(v)))?.id === slide.id);
                return asked.length ? asked.map((value) => <Check key={value} value={value} />) : null;
              }}
            />
          )}
        </Paper>
        {open?.is === 'slide' ? <SlidePanel key={open.id} slide={open.id} desk={desk} why={changes.why} onClose={shut} /> : null}
        {open?.is === 'email' ? <EmailPanel desk={desk} why={changes.why} onClose={shut} /> : null}
      </ClauseSources>
      {open?.is === 'again' ? <Again key={open.language ?? 'own'} desk={desk} language={open.language} changes={changes} onClose={shut} /> : null}
      {open?.is === 'sent' ? <Sent desk={desk} changes={changes} lacks={lacks} to={held ? 'about' : 'copy'} onClose={shut} /> : null}
    </ClausesFrom>
  );
}

/** A value in the words that Deputy found nowhere. It goes once the words no longer have it. */
function Check({ value }: { value: string }) {
  const { locale } = useLook();
  const w = kickoffPageWords(locale).check;
  return (
    <View>
      <NoteName id={`check:${value}`}>{interpolate(w.title, { value: isolate(value) })}</NoteName>
      <Words as="note" style={{ marginTop: 4 }}>
        {w.body}
      </Words>
    </View>
  );
}

function Stands({ refs }: { refs: NonNullable<Draft['email']>['refs'] }) {
  const { locale } = useLook();
  const cites = useCites()(refs);
  if (!cites.length) return null;
  return (
    <View style={{ rowGap: 8 }}>
      <Words as="note" weight="600" heading={3}>
        {kickoffPageWords(locale).stands}
      </Words>
      <CitesList refs={refs} across />
    </View>
  );
}

interface AboutProps {
  desk: KickoffDesk;
  one: KickoffDraft;
  state: string;
  /** The day the kick-off was held, once it was: the paper is a record then. */
  held: string | null;
  /** The day the email was marked as sent. */
  sent: string | null;
  text: { copy: () => void; /** Whether the words as they stand were copied, or couldn't be. */ copied: boolean | null; words: string; mail: () => void; opened: boolean; /** Whoever reads this may say that it went. */ marks: boolean; sends: boolean };
  readOnly: boolean;
  onAgain: () => void;
  onSent: () => void;
}

/** Beside the sheet: how far it is, who takes it to the client, and the ways that aren't the page's one action. */
function About({ desk, one, state, held, sent, text: { copy, copied, words, mail, opened, marks, sends }, readOnly, onAgain, onSent }: AboutProps) {
  const { layout, locale, m } = useLook();
  const w = kickoffPageWords(locale);
  const manager = useProjectManager();
  const { draft } = desk;
  const isEmail = desk.kind === 'client_email';
  if (isRunning(one.run?.status)) {
    return (
      <Head title={w.drafting.title} deputy landing="about">
        <Say>{w.drafting.body}</Say>
      </Head>
    );
  }
  // Beside a sheet the button that was pressed says it was copied; a menu has closed by then.
  const tellsCopied = held ? copied !== null : copied === false && (isEmail || layout !== 'phone');
  const took = !tellsCopied ? null : copied ? (
    <Words as="note" weight="600" style={{ marginTop: 8 }}>
      {w.told.copied}
    </Words>
  ) : (
    <View style={{ marginTop: 8 }}>
      <ByHand words={words} />
    </View>
  );
  if (held) {
    const says = () => {
      if (!isEmail) return w.record.outline;
      if (!sent) return w.record.email;
      return draft.sentBy ? interpolate(w.record.sent, { date: sent, name: personName(locale, draft.sentBy) }) : interpolate(w.record.sentOn, { date: sent });
    };
    return (
      <Head title={layout === 'phone' ? null : held} landing="about">
        {sent ? <ForClient /> : null}
        <Say>{says()}</Say>
        {marks ? (
          <Ways>
            <Act small landing="other" onPress={onSent}>
              {w.sent.menu}
            </Act>
          </Ways>
        ) : null}
        {took}
      </Head>
    );
  }
  const failed =
    one.run?.status === 'failed' && desk.editable ? (
      <Head title={w.failed.title} deputy>
        <Say>{runErrorText(m, one.run.errorCode)}</Say>
        <Ways>
          <Second small onPress={onAgain}>
            {w.failed.go}
          </Second>
        </Ways>
      </Head>
    ) : null;
  const says = (): string | null => {
    if (!isEmail) return w.outline.body;
    if (draft.sentOn) return draft.sentBy ? interpolate(w.email.by, { name: personName(locale, draft.sentBy) }) : w.email.stays;
    if (readOnly) return null;
    if (sends) return opened ? w.email.opened : w.email.body;
    return manager ? interpolate(w.email.byManager, { name: personName(locale, manager) }) : w.email.byAnyone;
  };
  const said = says();
  return (
    <>
      {failed}
      {/* A phone's bar says how far it is, just over this. */}
      <Head title={layout === 'phone' ? null : state} landing="about">
        {isEmail ? <ForClient /> : null}
        {said ? (
          <View style={{ marginTop: isEmail ? 6 : 0 }}>
            <Say>{said}</Say>
          </View>
        ) : null}
        {isEmail ? (
          <Ways>
            <Act small landing="copy" onPress={copy}>
              {copied ? w.told.copied : w.email.copy}
            </Act>
            {sends ? (
              <Act small landing="other" onPress={opened ? mail : onSent}>
                {opened ? partsWords(locale).message.again : w.sent.menu}
              </Act>
            ) : null}
          </Ways>
        ) : null}
        {took}
      </Head>
    </>
  );
}

/** Having it written again, or in the other language. What stands there now goes either way. */
function Again({ desk, language, changes: { have, why }, onClose }: { desk: KickoffDesk; language: Locale; changes: KickoffChanges; /** Whether it was still open. */ onClose: () => boolean }) {
  const { locale } = useLook();
  const w = kickoffPageWords(locale);
  const says = language === desk.language ? { ...w.again, title: w.again.menu } : w.other[language];
  const tell = useTell();
  const land = useLanding();
  const write = async () => {
    const own = ofThisPress();
    // What is on its way would come back as a change to the new one.
    await desk.flush();
    own.sends(() =>
      have.mutate({ kinds: [desk.kind], language }, {
        onSuccess: () => {
          tell(w.told.writing);
          if (onClose()) land('about');
        },
      }),
    );
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={says.title}
      foot={
        <>
          <Acts>
            <Go waiting={have.isPending} onPress={() => void write()}>
              {says.go}
            </Go>
            <Act onPress={onClose}>{w.goBack}</Act>
          </Acts>
          {have.error && have.variables.kinds.includes(desk.kind) ? <NotSaved error={have.error} why={why(have.error)} /> : null}
        </>
      }
    >
      <Words>{says.body}</Words>
    </Panel>
  );
}

function Sent({ desk, changes: { sent, why }, lacks, to, onClose }: { desk: KickoffDesk; changes: KickoffChanges; lacks: string | null; /** Where the keyboard lands once it is marked: the way to mark it is gone then. */ to: string; /** Whether it was still open. */ onClose: () => boolean }) {
  const { locale } = useLook();
  const w = kickoffPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const [unkept, setUnkept] = useState(false);
  const mark = async () => {
    const own = ofThisPress();
    // It is frozen with the words that stand here now, so what was typed is kept first.
    const kept = await desk.flush();
    setUnkept(!kept);
    if (!kept) return own.stops();
    own.sends(() =>
      sent.mutate(desk.rowVersion(), {
        onSuccess: () => {
          tell(w.told.sent);
          if (onClose()) land(to);
        },
      }),
    );
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.sent.title}
      foot={
        <>
          <Acts>
            <Go waiting={sent.isPending} notYet={lacks} onPress={() => void mark()}>
              {w.sent.menu}
            </Go>
            <Act onPress={onClose}>{w.goBack}</Act>
          </Acts>
          {unkept ? (
            <Words as="note" weight="600">
              {planPageWords(locale).unsaved}
            </Words>
          ) : sent.error ? (
            <NotSaved error={sent.error} why={why(sent.error)} />
          ) : null}
        </>
      }
    >
      <View style={{ rowGap: 12 }}>
        <Words>{w.sent.body}</Words>
        <Words tone="mute">{w.sent.after}</Words>
      </View>
    </Panel>
  );
}

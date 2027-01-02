/**
 * Bringing a Jira export into the backlog (docs/delivery-and-agile.md section 16.3), for the managers. A file, CSV or XML, is
 * read first and shown as it would come in: its issues by kind, then what is chosen (a column for each status, a release
 * for each fix version, what becomes of the due dates), then the people found and those not, what is left out, counted, and
 * the first items. What still needs a choice is said at the head, and the action waits for it. It comes in as one change
 * that one undo takes back out.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatNumber, interpolate, isolateName, jiraAlreadyHereText, jiraChoicesLeft, jiraChoicesLeftText, jiraImportedText, jiraImportLabel, jiraIssuesFoundText, jiraLeftOutText, jiraList, names, pluralise, type JiraChoicesLeft } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { Ground } from '../kit/Ground';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Drop, Go, Loading, Menu, NotSaved, Panel, Second, Tool, useTell } from '../kit/parts';
import { Facts } from '../kit/parts/Rows';
import { Words } from '../kit/Words';
import { pickDocument } from '../lib/files';
import { kept, keptKey } from '../lib/kept';
import { whyNotTaken } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useSession } from '../state/session';
import { XIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { sprintsErrorText, useRefreshSprints } from './data';
import { JIRA_FILE_TYPES, MAX_JIRA_ISSUES, MAX_JIRA_MB, sendJiraFile, type JiraChoices, type JiraPreview, type JiraReadError, type JiraStoredFile } from './jiraFiles';
import { useSprintWords } from './useWork';
import { columnLabel, jiraUndoRefusal, releaseLabel } from './words';

type Step = { at: 'choose' } | { at: 'reading' } | { at: 'failed'; error: JiraReadError | 'noSprintPhase'; refused?: unknown } | { at: 'preview'; file: JiraStoredFile; preview: JiraPreview };

const NO_CHOICES: JiraChoices = { statuses: {}, versions: {}, types: {}, dueDates: false };

/** Where the first row of each kind that still waits for a choice is found. */
const FIRST = { statuses: 'jira-first-status', types: 'jira-first-type', versions: 'jira-first-version' } as const;

/** What is still to be chosen, by kind. */
const undecided = (p: JiraPreview, c: JiraChoices): JiraChoicesLeft => ({
  statuses: p.statuses.filter((s) => !s.columnId && !c.statuses[s.name]).length,
  types: p.types.filter((ty) => !c.types[ty.name]).length,
  versions: p.versions.filter((v) => !v.releaseId && !c.versions[v.name]).length,
});

/** Brings a row into sight and puts the keyboard on its choice. */
function jumpTo(id: string): void {
  if (!isWeb) return;
  const row = document.getElementById(id);
  row?.scrollIntoView({ block: 'center' });
  row?.querySelector<HTMLElement>('button, [role="button"]')?.focus({ preventScroll: true });
}

export function JiraPanel({ onClose }: { onClose: () => void }) {
  const { locale, m, layout } = useLook();
  const w = m.jira;
  const client = useTRPCClient();
  const trpc = useTRPC();
  const queries = useQueryClient();
  const refresh = useRefreshSprints();
  const tell = useTell();
  const { project } = useSession();
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [choices, setChoices] = useState<JiraChoices>(NO_CHOICES);

  const choose = async () => {
    if (!project) return;
    const picked = await pickDocument(JIRA_FILE_TYPES);
    if (!picked) return;
    setStep({ at: 'reading' });
    const sent = await sendJiraFile(project.id, picked);
    if (!sent.ok) return setStep({ at: 'failed', error: sent.error, refused: sent.refused });
    try {
      const preview = await client.jira.preview.query({ projectId: project.id, file: sent.file, choices: NO_CHOICES });
      setChoices(NO_CHOICES);
      setStep({ at: 'preview', file: sent.file, preview });
    } catch (e) {
      const code = errorCode(e);
      setStep({ at: 'failed', error: code === 'noSprintPhase' || code === 'unreadable' ? code : 'failed', refused: e });
    }
  };
  const bringIn = useMutation({
    mutationFn: async () => {
      if (step.at !== 'preview' || !project) throw new Error('nothingToImport');
      return client.jira.importIssues.mutate({ projectId: project.id, file: step.file, choices });
    },
    // The backlog says what came in and offers to undo it, until that is dismissed.
    onSuccess: async ({ imported }) => {
      await Promise.all([refresh(), queries.invalidateQueries(trpc.jira.latest.pathFilter())]);
      onClose();
      tell(pluralise(locale, w.imported, imported));
    },
  });
  const limit = { size: formatNumber(locale, MAX_JIRA_MB), max: formatNumber(locale, MAX_JIRA_ISSUES) };
  const preview = step.at === 'preview' ? step.preview : null;
  const left = preview ? undecided(preview, choices) : null;
  const waits = !!left && jiraChoicesLeftText(locale, left) !== '';
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      sub={
        preview ? undefined : (
          <Words as="note" tone="mute">
            {w.body}
          </Words>
        )
      }
      step={step.at}
      fills
      foot={
        !preview ? (
          <Go wide={layout === 'phone'} waiting={step.at === 'reading'} onPress={() => void choose()}>
            {step.at === 'failed' ? w.chooseAnother : w.choose}
          </Go>
        ) : preview.issues ? (
          <>
            {bringIn.isError ? <NotSaved why={sprintsErrorText({ m }, bringIn.error)} /> : null}
            <Go wide={layout === 'phone'} waiting={bringIn.isPending} notYet={waits ? w.choicesWait : null} onPress={() => bringIn.mutate()}>
              {jiraImportLabel(locale, preview.issues)}
            </Go>
          </>
        ) : (
          <Second wide={layout === 'phone'} onPress={onClose}>
            {m.common.close}
          </Second>
        )
      }
    >
      {step.at === 'preview' ? (
        <View style={{ gap: 26 }}>
          <Preview step={step} choices={choices} onChoices={setChoices} onAnother={() => void choose()} undecided={left!} />
        </View>
      ) : step.at === 'reading' ? (
        <View style={{ gap: 16 }}>
          <View role="status">
            <Words tone="mute">{w.reading}</Words>
          </View>
          <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 5 }]} />
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          {step.at === 'failed' ? (
            <View role="alert">
              <Words weight="600" tone="riskInk">
                {interpolate(whyNotTaken(m, w.errors, step.error, step.refused), limit)}
              </Words>
            </View>
          ) : null}
          <Words as="note" tone="mute">
            {interpolate(w.limits, limit)}
          </Words>
        </View>
      )}
    </Panel>
  );
}

function Part({ title, note, children }: { title: string; note?: string | null; children?: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Words weight="600" heading={3}>
        {title}
      </Words>
      {note ? (
        <Words as="note" tone="mute">
          {note}
        </Words>
      ) : null}
      {children}
    </View>
  );
}

interface Choice {
  name: string;
  issues: number;
  /** What it goes to; nothing while that waits to be chosen. */
  value: string | null;
  /** The words that ask for it. */
  ask: string;
  /** What is heard before the choice that was made. */
  chosen: string;
  options: { id: string; words: string }[];
  at: string | null;
}

/** What Jira names, one under the other, each with what it becomes here. */
function Matched({ label, rows, first, onChoose, testID }: { label: string; rows: readonly Choice[]; /** Where the first that waits is found. */ first: string; onChoose: (name: string, id: string) => void; testID?: string }) {
  const { c, locale, m } = useLook();
  const next = rows.findIndex((r) => r.value === null);
  return (
    <View role="list" aria-label={label}>
      {rows.map(({ name, issues, value, ask, chosen, options, at }, i) => (
        <View key={name} role="listitem" testID={testID} nativeID={i === next ? first : undefined} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14, rowGap: 6, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
            <Words as="note" weight="600" record="whole">
              {name}
            </Words>
            <Words as="small" tone="mute">
              {pluralise(locale, m.jira.issues, issues)}
            </Words>
          </View>
          <View style={[{ borderRadius: corners.field, maxWidth: '100%' }, edge(value === null ? c.ink : c.hair)]}>
            <Menu
              label={ask}
              button={(way) => (
                <Drop {...(value === null ? { said: `${ask}: ${name}` } : { label: chosen })} {...way}>
                  {value ?? ask}
                </Drop>
              )}
              groups={[options.map(({ id, words }) => ({ words, on: id === at, onPress: () => onChoose(name, id) }))]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

function Preview({ step, choices, onChoices, onAnother, undecided: still }: { step: Extract<Step, { at: 'preview' }>; choices: JiraChoices; onChoices: (c: JiraChoices) => void; onAnother: () => void; undecided: JiraChoicesLeft }) {
  const { locale, m, c, layout } = useLook();
  const w = m.jira;
  const { jira: mine } = useSprintWords('').backlog;
  const p = step.preview;
  /** Names as the file has them, each a piece of its own in the line. */
  const list = (all: readonly string[]) => jiraList(locale, all.map((name) => isolateName(locale, name)));
  const waits = jiraChoicesLeft(locale, still);
  const small = layout !== 'phone';
  const note = (words: string, id?: string) => (
    <View key={words} testID={id}>
      <Words as="note" tone={id === 'jira-not-in-team' ? 'ink' : 'mute'}>
        {words}
      </Words>
    </View>
  );
  const head = (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
        <Words weight="600" heading={3} record="whole" style={{ flexShrink: 1 }}>
          {interpolate(w.foundIn, { file: step.file.name })}
        </Words>
        <Act small onPress={onAnother}>
          {w.chooseAnother}
        </Act>
      </View>
      {p.issues ? (
        <View testID="jira-found">
          <Words>{jiraIssuesFoundText(locale, p.issues, p.kinds)}</Words>
        </View>
      ) : null}
      {p.alreadyHere ? (
        <View testID="jira-already-here">
          <Words weight={p.issues ? '400' : '600'}>{jiraAlreadyHereText(locale, p.alreadyHere)}</Words>
        </View>
      ) : null}
      {note(p.issues ? w.where : w.allHere)}
    </View>
  );
  if (!p.issues) return <View testID="jira-preview">{head}</View>;

  const statuses = p.statuses.map((s): Choice => {
    const at = choices.statuses[s.name] ?? s.columnId;
    const column = p.columns.find((x) => x.id === at);
    return { name: s.name, issues: s.issues, at: at ?? null, value: column ? columnLabel(locale, column) : null, ask: w.chooseColumn, chosen: interpolate(w.columnFor, { status: s.name }), options: p.columns.map((x) => ({ id: x.id, words: columnLabel(locale, x) })) };
  });
  const types = p.types.map((ty): Choice => {
    const at = choices.types[ty.name] ?? null;
    return { name: ty.name, issues: ty.issues, at, value: at ? m.agile.kinds[at] : null, ask: w.chooseKind, chosen: interpolate(w.kindFor, { type: ty.name }), options: (['story', 'task'] as const).map((id) => ({ id, words: m.agile.kinds[id] })) };
  });
  const versions = p.versions.map((v): Choice => {
    const at = choices.versions[v.name] ?? v.releaseId;
    const others = [{ id: 'create', words: w.createRelease }, { id: 'none', words: w.leaveWithout }];
    const options = [...p.releases.map((r) => ({ id: r.id, words: releaseLabel(locale, r) })), ...others];
    return { name: v.name, issues: v.issues, at: at ?? null, value: options.find(({ id }) => id === at)?.words ?? null, ask: w.chooseRelease, chosen: interpolate(w.releaseFor, { version: v.name }), options };
  });
  const { warnings: x } = p;
  const counted = (words: Parameters<typeof pluralise>[1], n: number) => (n > 0 ? pluralise(locale, words, n) : null);
  const warnings = [
    x.estimates.length ? interpolate(w.estimates, { list: list(x.estimates.map((e) => `${e.key} (${e.value})`)) }) : null,
    ...x.otherLinks.map((l) => pluralise(locale, w.otherLinks, l.count, { type: l.type })),
    counted(w.linksMissing, x.linksMissing),
    counted(w.linksEpics, x.linksEpics),
    counted(w.linksLooping, x.linksLooping),
    counted(w.parentsMissing, x.parentsMissing),
    counted(w.moreVersions, x.moreVersions),
    ...x.delivered.map((d) => pluralise(locale, w.delivered, d.items, { release: releaseLabel(locale, p.releases.find((r) => r.id === d.releaseId)!) })),
    x.unreadableDates > 0 ? pluralise(locale, w.unreadableDates, x.unreadableDates, { example: x.unreadableExample ?? '' }) : null,
    counted(w.skipped, p.skipped),
  ].filter((words) => words !== null);
  return (
    <View testID="jira-preview" style={{ gap: 28 }}>
      {head}
      {waits ? (
        <Ground of="quiet" testID="jira-choose-first" style={{ borderRadius: corners.field, paddingVertical: 10, paddingHorizontal: 14, gap: 2 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View>
              <Heard>{jiraChoicesLeftText(locale, still)}</Heard>
              <View aria-hidden={isWeb || undefined}>
                <Words as="note" weight="600">
                  {waits.head}
                </Words>
              </View>
            </View>
            {waits.parts.map(({ kind, text }) => (
              <Act key={kind} small={small} said={`${mine.jump}: ${text}`} onPress={() => jumpTo(FIRST[kind])}>
                {text}
              </Act>
            ))}
          </View>
          {note(w.chooseFirst)}
        </Ground>
      ) : null}
      <Part title={w.statusesTitle} note={w.statusesLine}>
        <Matched label={w.statusesTitle} rows={statuses} first={FIRST.statuses} testID="jira-status" onChoose={(name, id) => onChoices({ ...choices, statuses: { ...choices.statuses, [name]: id } })} />
      </Part>
      {types.length ? (
        <Part title={w.typesTitle} note={w.typesLine}>
          <Matched label={w.typesTitle} rows={types} first={FIRST.types} onChoose={(name, id) => onChoices({ ...choices, types: { ...choices.types, [name]: id as 'story' | 'task' } })} />
        </Part>
      ) : null}
      <Part title={w.versionsTitle} note={versions.length ? w.versionsLine : w.noVersions}>
        {versions.length ? <Matched label={w.versionsTitle} rows={versions} first={FIRST.versions} testID="jira-version" onChoose={(name, id) => onChoices({ ...choices, versions: { ...choices.versions, [name]: id } })} /> : null}
      </Part>
      <Part title={w.dueTitle} note={p.dueDates > 0 ? pluralise(locale, w.dueCount, p.dueDates) : w.dueNone}>
        {p.dueDates > 0 ? (
          <View style={{ gap: 8, paddingTop: 6 }}>
            <Answers
              snug
              label={w.dueSwitch}
              answers={[
                { id: 'left', words: mine.dates.left },
                { id: 'deadlines', words: mine.dates.deadlines },
              ]}
              chosen={choices.dueDates ? 'deadlines' : 'left'}
              onAnswer={(id) => onChoices({ ...choices, dueDates: id === 'deadlines' })}
            />
            {note(w.dueLine)}
          </View>
        ) : null}
      </Part>
      <Part title={w.sprintsTitle} note={p.sprints.length ? w.sprintsLine : w.noSprints}>
        {p.sprints.length ? <Words as="note">{list(p.sprints)}</Words> : null}
      </Part>
      <Part title={w.peopleTitle} note={p.people.found.length + p.people.notFound.length ? null : w.noPeople}>
        {p.people.found.length ? note(interpolate(w.inTeam, { names: names(locale, p.people.found) })) : null}
        {p.people.notFound.length ? note(interpolate(w.notInTeam, { names: names(locale, p.people.notFound) }), 'jira-not-in-team') : null}
      </Part>
      <Part title={w.leftOutTitle}>
        <View testID="jira-left-out">
          <Words as="note">{jiraLeftOutText(locale, p.leftOut)}</Words>
        </View>
        {Object.values(p.leftOut).some((n) => n > 0) ? note(w.leftOutWhy) : null}
        {warnings.map((words) => note(words))}
      </Part>
      <Part title={w.itemsTitle}>
        <View role="list" aria-label={w.itemsTitle}>
          {p.rows.map((r, i) => (
            <View key={r.key} role="listitem" testID="jira-item" style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
              <Words as="note" weight="600" record="whole">
                {r.name}
              </Words>
              <Facts of={[r.key, r.kind ? m.agile.kinds[r.kind] : r.type, r.epic, r.estimate === null ? null : pluralise(locale, m.agile.phrases.points, r.estimate), r.status, r.owner]} />
            </View>
          ))}
        </View>
        {p.more > 0 ? note(pluralise(locale, w.moreItems, p.more)) : null}
      </Part>
    </View>
  );
}

/** Kept for the person on this device, under the project, and forgotten at sign-out with the rest of what is kept. */
const dismissedKey = (userId: string, projectId: string, importId: string) => keptKey(userId, projectId, `jiraBanner.dismissed.${importId}`);

/** After an import, over the backlog: what came in, with Undo, until it is dismissed on this device or undone. */
export function JiraBanner({ projectId }: { projectId: string }) {
  const { locale, m } = useLook();
  const w = m.jira;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const queries = useQueryClient();
  const say = useSaid();
  const refresh = useRefreshSprints();
  const latest = useQuery(trpc.jira.latest.queryOptions({ projectId }));
  const importId = latest.data?.importId ?? null;
  const { me } = useSession();
  // Kept at once where it is written, so that a reload straight after finds it.
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  const undo = useMutation({
    mutationFn: () => client.jira.undo.mutate({ projectId, importId: importId! }),
    onSuccess: async () => {
      await Promise.all([refresh(), queries.invalidateQueries(trpc.jira.latest.pathFilter())]);
      say.success(w.undone);
    },
    onError: async (e) => {
      await queries.invalidateQueries(trpc.jira.latest.pathFilter());
      say.error(jiraUndoRefusal(m, errorCode(e)));
    },
  });
  if (!latest.data || !importId || dismissed[importId] || kept.get(dismissedKey(me.user.id, projectId, importId)) === '1') return null;
  return (
    <Ground of="quiet" testID="jira-banner" style={{ borderRadius: corners.field, paddingVertical: 4, paddingStart: 16, paddingEnd: 6, marginTop: 8, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Words weight="600">{pluralise(locale, w.imported, latest.data.imported)}</Words>
        <Words as="note" tone="mute">
          {jiraImportedText(locale, latest.data)}
        </Words>
      </View>
      <Acts>
        <Act waiting={undo.isPending} onPress={() => undo.mutate()}>
          {m.plan.undo}
        </Act>
      </Acts>
      <Tool
        icon={XIcon}
        label={w.bannerDismiss}
        onPress={() => {
          kept.set(dismissedKey(me.user.id, projectId, importId), '1');
          setDismissed({ ...dismissed, [importId]: true });
        }}
      />
    </Ground>
  );
}

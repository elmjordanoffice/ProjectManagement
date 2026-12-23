/**
 * Plan → Backlog's "Import from Jira" (docs/delivery-and-agile.md section 16.3), for the managers. The
 * manager chooses a file exported from Jira, CSV or XML, recognised by what it holds; the preview shows
 * its issues by kind, each status matched to a column or waiting for a choice, the sprints found, each
 * fix version matched to a release or waiting for "Create a release" or "Leave without a release", the
 * people found on the team and those not, the first items as they would sit in the backlog, the switch
 * for Jira's due dates, and what is left out, counted. "Import {n} items" is offered once every status,
 * fix version and other type has its choice, and brings them in as one change that one undo takes back
 * out. On a phone the sheet is a full page, each choice opens as an action sheet, and the main action
 * sits at the foot. Deputy has no part in it.
 */
import { Fragment, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  formatNumber,
  interpolate,
  jiraAlreadyHereText,
  jiraChoicesLeft,
  jiraChoicesLeftText,
  jiraImportLabel,
  jiraIssuesFoundText,
  jiraLeftOutText,
  jiraList,
  pluralise,
  type JiraChoicesLeft,
} from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { pickDocument } from '../lib/files';
import { kept, keptKey } from '../lib/kept';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Divider, Icon, IconButton, MenuItem, MenuSection, Popover, Press, Sheet, Skeleton, Switch, Text, useToast, type PressRef } from '../ui';
import { CaretUpDownIcon, UploadSimpleIcon, XIcon } from '../ui/icons';
import { sprintsErrorText, useRefreshSprints } from './data';
import { JIRA_FILE_TYPES, MAX_JIRA_ISSUES, MAX_JIRA_MB, sendJiraFile, type JiraChoices, type JiraPreview, type JiraReadError, type JiraStoredFile } from './jiraFiles';
import { columnLabel, jiraUndoRefusal, releaseLabel } from './words';

type Step = { at: 'choose' } | { at: 'reading' } | { at: 'failed'; error: JiraReadError | 'noSprintPhase' } | { at: 'preview'; file: JiraStoredFile; preview: JiraPreview };

const NO_CHOICES: JiraChoices = { statuses: {}, versions: {}, types: {}, dueDates: false };

function Heading({ children }: { children: string }) {
  return (
    <Text variant="headline" level={3}>
      {children}
    </Text>
  );
}

/** A list of things Jira names, each with its choice: a status's column, a fix version's release, another type's kind. */
function ChoiceRow({
  name,
  count,
  value,
  label,
  options,
  onChoose,
  testID,
  divided,
  id,
}: {
  name: string;
  count: string;
  /** The choice shown on the button: the one made, or the words asking for one. */
  value: string | null;
  label: string;
  options: { key: string; label: string; checked: boolean }[];
  onChoose: (key: string) => void;
  testID?: string;
  /** A line above it, parting it from the row before. */
  divided: boolean;
  /** Where the line of choices left jumps to: the first row of its kind still to choose. */
  id?: string;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const chosen = value !== null;
  return (
    <View role="listitem" testID={testID} nativeID={id}>
      {divided ? <Divider /> : null}
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[2], paddingVertical: space[2] }}>
        <View style={{ flex: phone ? undefined : 1, gap: 2 }}>
          <Text variant="body" weight="500" autoDirection>
            {name}
          </Text>
          <Text variant="footnote" tone="muted" tabular>
            {count}
          </Text>
        </View>
        <Press
          ref={anchor}
          role="button"
          // Its name holds the words it shows: the choice made, or the words asking for one with what they are for.
          aria-label={interpolate(t.m.common.rowAction, { action: label, label: value ?? name })}
          aria-haspopup="menu"
          onPress={() => setOpen(true)}
          ring="outer"
          style={({ hovered, pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: space[2],
            minHeight: t.touch ? 44 : 36,
            minWidth: phone ? undefined : 220,
            paddingHorizontal: space[3],
            borderRadius: radius.m,
            borderWidth: 1,
            // Waiting for a choice: the edge is stronger and the words say so; nothing rests on colour.
            borderColor: chosen ? t.c.cardEdge : t.c.ink,
            backgroundColor: pressed || hovered ? t.c.fill : t.c.card,
          })}
        >
          <Text variant="body" weight={chosen ? undefined : '600'} autoDirection style={{ flexShrink: 1 }} numberOfLines={1}>
            {value ?? label}
          </Text>
          <Icon icon={CaretUpDownIcon} size={16} color={t.c.inkMuted} />
        </Press>
      </View>
      {/* As wide as the button it opens from, so it stays inside the sheet; on a phone, an action sheet with Cancel at its foot. */}
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={label} width={phone ? 280 : 220}>
        {/* A menu holds its choices, as the filter bar's do, so a screen reader reads them as one menu. */}
        <View role="menu" aria-label={label}>
          <MenuSection title={name}>
            {options.map((o) => (
              <MenuItem
                key={o.key}
                label={o.label}
                checked={o.checked}
                onPress={() => {
                  setOpen(false);
                  onChoose(o.key);
                }}
              />
            ))}
          </MenuSection>
          {phone ? (
            <MenuSection>
              <MenuItem label={t.m.common.cancel} onPress={() => setOpen(false)} />
            </MenuSection>
          ) : null}
        </View>
      </Popover>
    </View>
  );
}

/** What the file would bring in, with the choices still to make. */
/** The ids of the first row of each kind still to choose, which the line of choices left jumps to. */
const FIRST = { statuses: 'jira-first-status', types: 'jira-first-type', versions: 'jira-first-version' } as const;

/** The file's name, with "Choose another file" beside it. */
function FileHeading({ name, onChooseAnother }: { name: string; onChooseAnother: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
      <View style={{ flexShrink: 1 }}>
        <Heading>{interpolate(t.m.jira.foundIn, { file: name })}</Heading>
      </View>
      <Button label={t.m.jira.chooseAnother} variant="quiet" size="small" onPress={onChooseAnother} />
    </View>
  );
}

function PreviewBody({
  step,
  choices,
  onChoices,
  onChooseAnother,
}: {
  step: Extract<Step, { at: 'preview' }>;
  choices: JiraChoices;
  onChoices: (c: JiraChoices) => void;
  onChooseAnother: () => void;
}) {
  const t = useTheme();
  const w = t.m.jira;
  const p = step.preview;
  const list = (names: readonly string[]) => jiraList(t.locale, names);
  const kindLabel = (kind: 'epic' | 'story' | 'bug' | 'task' | null, type: string) => (kind ? t.m.agile.kinds[kind] : type);
  const column = (id: string) => p.columns.find((c) => c.id === id);
  const firstOpen = {
    statuses: p.statuses.find((s) => !s.columnId && !choices.statuses[s.name])?.name,
    types: p.types.find((ty) => !choices.types[ty.name])?.name,
    versions: p.versions.find((v) => !v.releaseId && !choices.versions[v.name])?.name,
  };
  const release = (id: string) => p.releases.find((r) => r.id === id);
  const warnings = [
    p.warnings.estimates.length > 0 ? interpolate(w.estimates, { list: list(p.warnings.estimates.map((e) => `${e.key} (${e.value})`)) }) : null,
    ...p.warnings.otherLinks.map((l) => pluralise(t.locale, w.otherLinks, l.count, { type: l.type })),
    p.warnings.linksMissing > 0 ? pluralise(t.locale, w.linksMissing, p.warnings.linksMissing) : null,
    p.warnings.linksEpics > 0 ? pluralise(t.locale, w.linksEpics, p.warnings.linksEpics) : null,
    p.warnings.linksLooping > 0 ? pluralise(t.locale, w.linksLooping, p.warnings.linksLooping) : null,
    p.warnings.parentsMissing > 0 ? pluralise(t.locale, w.parentsMissing, p.warnings.parentsMissing) : null,
    p.warnings.moreVersions > 0 ? pluralise(t.locale, w.moreVersions, p.warnings.moreVersions) : null,
    p.warnings.unreadableDates > 0 ? pluralise(t.locale, w.unreadableDates, p.warnings.unreadableDates, { example: p.warnings.unreadableExample ?? '' }) : null,
    p.skipped > 0 ? pluralise(t.locale, w.skipped, p.skipped) : null,
  ].filter((x): x is string => !!x);

  if (p.issues === 0)
    return (
      <View style={{ gap: space[2] }} testID="jira-preview">
        <FileHeading name={step.file.name} onChooseAnother={onChooseAnother} />
        <Text variant="body" weight="500" testID="jira-already-here">
          {jiraAlreadyHereText(t.locale, p.alreadyHere)}
        </Text>
        <Text variant="footnote" tone="muted">
          {w.allHere}
        </Text>
      </View>
    );

  return (
    <View style={{ gap: space[5] }} testID="jira-preview">
      <View style={{ gap: space[2] }}>
        <FileHeading name={step.file.name} onChooseAnother={onChooseAnother} />
        <Text variant="body" testID="jira-found">
          {jiraIssuesFoundText(t.locale, p.issues, p.kinds)}
        </Text>
        {p.alreadyHere > 0 ? (
          <Text variant="footnote" testID="jira-already-here">
            {jiraAlreadyHereText(t.locale, p.alreadyHere)}
          </Text>
        ) : null}
        <Text variant="footnote" tone="muted">
          {w.where}
        </Text>
      </View>

      <View style={{ gap: space[1] }}>
        <Heading>{w.statusesTitle}</Heading>
        <Text variant="footnote" tone="muted">
          {w.statusesLine}
        </Text>
        <View role="list" aria-label={w.statusesTitle}>
          {p.statuses.map((s, i) => {
            const chosen = choices.statuses[s.name] ?? s.columnId;
            const c = chosen ? column(chosen) : undefined;
            return (
              <ChoiceRow
                key={s.name}
                id={s.name === firstOpen.statuses ? FIRST.statuses : undefined}
                divided={i > 0}
                name={s.name}
                count={pluralise(t.locale, w.issues, s.issues)}
                value={c ? columnLabel(t.locale, c) : null}
                label={c ? interpolate(w.columnFor, { status: s.name }) : w.chooseColumn}
                options={p.columns.map((col) => ({ key: col.id, label: columnLabel(t.locale, col), checked: col.id === chosen }))}
                onChoose={(id) => onChoices({ ...choices, statuses: { ...choices.statuses, [s.name]: id } })}
                testID="jira-status"
              />
            );
          })}
        </View>
      </View>

      {p.types.length > 0 ? (
        <View style={{ gap: space[1] }}>
          <Heading>{w.typesTitle}</Heading>
          <Text variant="footnote" tone="muted">
            {w.typesLine}
          </Text>
          <View role="list" aria-label={w.typesTitle}>
            {p.types.map((ty, i) => {
              const chosen = choices.types[ty.name] ?? null;
              return (
                <ChoiceRow
                  key={ty.name}
                  id={ty.name === firstOpen.types ? FIRST.types : undefined}
                  divided={i > 0}
                  name={ty.name}
                  count={pluralise(t.locale, w.issues, ty.issues)}
                  value={chosen ? t.m.agile.kinds[chosen] : null}
                  label={chosen ? interpolate(w.kindFor, { type: ty.name }) : w.chooseKind}
                  options={(['story', 'task'] as const).map((k) => ({ key: k, label: t.m.agile.kinds[k], checked: chosen === k }))}
                  onChoose={(k) => onChoices({ ...choices, types: { ...choices.types, [ty.name]: k as 'story' | 'task' } })}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={{ gap: space[1] }}>
        <Heading>{w.versionsTitle}</Heading>
        {p.versions.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {w.noVersions}
          </Text>
        ) : (
          <>
            <Text variant="footnote" tone="muted">
              {w.versionsLine}
            </Text>
            <View role="list" aria-label={w.versionsTitle}>
              {p.versions.map((v, i) => {
                const chosen = choices.versions[v.name] ?? v.releaseId;
                const r = chosen && chosen !== 'create' && chosen !== 'none' ? release(chosen) : undefined;
                const value = chosen === 'create' ? w.createRelease : chosen === 'none' ? w.leaveWithout : r ? releaseLabel(t.locale, r) : null;
                return (
                  <ChoiceRow
                    key={v.name}
                    id={v.name === firstOpen.versions ? FIRST.versions : undefined}
                    divided={i > 0}
                    name={v.name}
                    count={pluralise(t.locale, w.issues, v.issues)}
                    value={value}
                    label={value ? interpolate(w.releaseFor, { version: v.name }) : w.chooseRelease}
                    options={[
                      ...p.releases.map((rel) => ({ key: rel.id, label: releaseLabel(t.locale, rel), checked: rel.id === chosen })),
                      { key: 'create', label: w.createRelease, checked: chosen === 'create' },
                      { key: 'none', label: w.leaveWithout, checked: chosen === 'none' },
                    ]}
                    onChoose={(key) => onChoices({ ...choices, versions: { ...choices.versions, [v.name]: key } })}
                    testID="jira-version"
                  />
                );
              })}
            </View>
          </>
        )}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.sprintsTitle}</Heading>
        <Text variant="footnote" autoDirection>
          {p.sprints.length > 0 ? list(p.sprints) : w.noSprints}
        </Text>
        {p.sprints.length > 0 ? (
          <Text variant="footnote" tone="muted">
            {w.sprintsLine}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.peopleTitle}</Heading>
        {p.people.found.length === 0 && p.people.notFound.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {w.noPeople}
          </Text>
        ) : null}
        {p.people.found.length > 0 ? (
          <Text variant="footnote" autoDirection>
            {interpolate(w.inTeam, { names: list(p.people.found) })}
          </Text>
        ) : null}
        {p.people.notFound.length > 0 ? (
          <Text variant="footnote" weight="500" autoDirection testID="jira-not-in-team">
            {interpolate(w.notInTeam, { names: list(p.people.notFound) })}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.itemsTitle}</Heading>
        <View role="list" aria-label={w.itemsTitle} style={{ gap: space[2] }}>
          {p.rows.map((r, i) => (
            <View key={r.key} role="listitem" style={{ gap: space[2] }} testID="jira-item">
              {i > 0 ? <Divider /> : null}
              <View style={{ gap: 2 }}>
                <Text variant="footnote" weight="600" autoDirection>
                  {r.name}
                </Text>
                <DetailLine
                  variant="caption"
                  parts={[
                    r.key,
                    kindLabel(r.kind, r.type),
                    r.epic,
                    r.estimate === null ? null : pluralise(t.locale, t.m.agile.phrases.points, r.estimate),
                    r.status,
                    // A person's name stays on one line.
                    r.owner ? r.owner.replace(/ +/g, '\u00A0') : null,
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
        {p.more > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.moreItems, p.more)}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.dueTitle}</Heading>
        <Text variant="footnote" tone="muted">
          {p.dueDates > 0 ? pluralise(t.locale, w.dueCount, p.dueDates) : w.dueNone}
        </Text>
        {p.dueDates > 0 ? (
          <>
            <View style={{ marginHorizontal: -space[3] }}>
              <Switch label={w.dueSwitch} value={choices.dueDates} onChange={(on) => onChoices({ ...choices, dueDates: on })} />
            </View>
            <Text variant="footnote" tone="muted">
              {w.dueLine}
            </Text>
          </>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <Heading>{w.leftOutTitle}</Heading>
        <Text variant="footnote" testID="jira-left-out">
          {jiraLeftOutText(t.locale, p.leftOut)}
        </Text>
        {Object.values(p.leftOut).some((n) => n > 0) ? (
          <Text variant="footnote" tone="muted">
            {w.leftOutWhy}
          </Text>
        ) : null}
        {warnings.map((line) => (
          <Text key={line} variant="footnote" tone="muted" autoDirection>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** What is still to be chosen before importing, by kind. */
function undecided(p: JiraPreview, c: JiraChoices): JiraChoicesLeft {
  return {
    statuses: p.statuses.filter((s) => !s.columnId && !c.statuses[s.name]).length,
    types: p.types.filter((ty) => !c.types[ty.name]).length,
    versions: p.versions.filter((v) => !v.releaseId && !c.versions[v.name]).length,
  };
}

/** Brings the first row of a kind still to choose into view, and puts focus on its choice. */
function jumpTo(id: string): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const row = document.getElementById(id);
  row?.scrollIntoView({ block: 'center' });
  row?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true });
}

/** "2 choices left: 1 status and 1 fix version.", each part a link to its first row, and what is to be chosen. */
function ChoicesLeft({ waiting }: { waiting: JiraChoicesLeft }) {
  const t = useTheme();
  const found = jiraChoicesLeft(t.locale, waiting);
  if (!found) return null;
  const n = found.parts.length;
  const before = (i: number, text: string) =>
    i === 0 ? '' : i < n - 1 ? (t.locale === 'ar' ? '، ' : ', ') : t.locale === 'ar' ? ` و${/^[A-Za-z0-9]/.test(text) ? ' ' : ''}` : ' and ';
  return (
    <View style={{ gap: space[1] }} testID="jira-choose-first">
      <Text variant="footnote" weight="600">
        {`${found.head} `}
        {found.parts.map((part, i) => (
          <Fragment key={part.kind}>
            {before(i, part.text)}
            <Text role="link" onPress={() => jumpTo(FIRST[part.kind])} style={{ color: t.c.link, textDecorationLine: 'underline' }}>
              {part.text}
            </Text>
          </Fragment>
        ))}
        .
      </Text>
      <Text variant="footnote" tone="muted">
        {t.m.jira.chooseFirst}
      </Text>
    </View>
  );
}

export function JiraImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.jira;
  const client = useTRPCClient();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [choices, setChoices] = useState<JiraChoices>(NO_CHOICES);

  const close = () => {
    setStep({ at: 'choose' });
    setChoices(NO_CHOICES);
    onClose();
  };

  const choose = async () => {
    if (!project) return;
    const picked = await pickDocument(JIRA_FILE_TYPES);
    if (!picked) return;
    setStep({ at: 'reading' });
    const sent = await sendJiraFile(project.id, picked);
    if (!sent.ok) return setStep({ at: 'failed', error: sent.error });
    try {
      const preview = await client.jira.preview.query({ projectId: project.id, file: sent.file, choices: NO_CHOICES });
      setChoices(NO_CHOICES);
      setStep({ at: 'preview', file: sent.file, preview });
    } catch (e) {
      setStep({ at: 'failed', error: errorCode(e) === 'noSprintPhase' ? 'noSprintPhase' : errorCode(e) === 'unreadable' ? 'unreadable' : 'failed' });
    }
  };

  const apply = useMutation({
    mutationFn: async () => {
      if (step.at !== 'preview' || !project) throw new Error('nothingToImport');
      return { projectId: project.id, done: await client.jira.importIssues.mutate({ projectId: project.id, file: step.file, choices }) };
    },
    // The backlog's banner says what came in and offers its undo until it is dismissed (JiraBanner).
    onSuccess: async () => {
      await Promise.all([refresh(), queryClient.invalidateQueries(trpc.jira.latest.pathFilter())]);
      close();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });

  const errorText = (error: JiraReadError | 'noSprintPhase') =>
    error === 'tooMany'
      ? interpolate(w.errors.tooMany, { max: formatNumber(t.locale, MAX_JIRA_ISSUES) })
      : error === 'tooLarge'
        ? interpolate(w.errors.tooLarge, { size: formatNumber(t.locale, MAX_JIRA_MB) })
        : w.errors[error];

  const left = step.at === 'preview' ? undecided(step.preview, choices) : null;
  const ready = step.at === 'preview' && step.preview.issues > 0 && !!left && left.statuses + left.types + left.versions === 0;
  const limits = interpolate(w.limits, { size: formatNumber(t.locale, MAX_JIRA_MB), max: formatNumber(t.locale, MAX_JIRA_ISSUES) });

  return (
    <Sheet
      open={open}
      onClose={close}
      title={w.title}
      description={step.at === 'preview' ? undefined : w.body}
      width={640}
      detent="full"
      bodyFocusable={step.at === 'preview'}
      footer={
        step.at === 'preview' ? (
          <>
            {/* Beside the main action while it waits, what it waits for; on a phone that line leads the sheet. */}
            {!ready && !phone && step.preview.issues > 0 && left ? (
              <View style={{ flex: 1, justifyContent: 'center' }}>
                <Text variant="footnote" tone="muted">
                  {jiraChoicesLeftText(t.locale, left)}
                </Text>
              </View>
            ) : null}
            <Button label={step.preview.issues === 0 ? t.m.common.close : t.m.common.cancel} onPress={close} block={phone} />
            {step.preview.issues > 0 ? (
              <Button
                label={jiraImportLabel(t.locale, step.preview.issues)}
                variant="primary"
                disabled={!ready}
                loading={apply.isPending}
                onPress={() => apply.mutate()}
                block={phone}
              />
            ) : null}
          </>
        ) : (
          <>
            <Button label={t.m.common.cancel} onPress={close} block={phone} />
            <Button
              label={step.at === 'failed' ? w.chooseAnother : w.choose}
              icon={UploadSimpleIcon}
              variant="primary"
              loading={step.at === 'reading'}
              onPress={() => void choose()}
              block={phone}
            />
          </>
        )
      }
    >
      {step.at === 'choose' ? (
        <Text variant="footnote" tone="muted">
          {limits}
        </Text>
      ) : step.at === 'reading' ? (
        <View style={{ gap: space[2] }} role="status" aria-label={w.reading}>
          <Text variant="footnote" tone="muted">
            {w.reading}
          </Text>
          <Skeleton width="60%" />
          <Skeleton />
          <Skeleton width="80%" />
        </View>
      ) : step.at === 'failed' ? (
        <View style={{ gap: space[2] }} role="alert">
          <Text variant="body" weight="500" tone="danger">
            {errorText(step.error)}
          </Text>
          <Text variant="footnote" tone="muted">
            {limits}
          </Text>
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          {step.preview.issues > 0 && !ready && left ? <ChoicesLeft waiting={left} /> : null}
          <PreviewBody step={step} choices={choices} onChoices={setChoices} onChooseAnother={() => void choose()} />
        </View>
      )}
    </Sheet>
  );
}

/** Kept for the person on this device, under the project, and forgotten at sign-out with the rest of what is kept. */
const dismissedKey = (userId: string, projectId: string, importId: string) => keptKey(userId, projectId, `jiraBanner.dismissed.${importId}`);

/**
 * On Plan → Backlog, for the managers, after an import: "24 items imported from Jira." with Undo, until it
 * is dismissed or the import is undone (the screen review of step 3f-b). It stands for the import that
 * stands most recently, so it is there after a reload, until dismissed on this device.
 */
export function JiraBanner({ projectId }: { projectId: string }) {
  const t = useTheme();
  const w = t.m.jira;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const latest = useQuery(trpc.jira.latest.queryOptions({ projectId }));
  const importId = latest.data?.importId ?? null;
  const { me } = useSession();
  // Kept at once where it is written, so a reload straight after dismissing finds it, as an asynchronous store would not.
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  const gone = !!importId && (dismissed[importId] === true || kept.get(dismissedKey(me.user.id, projectId, importId)) === '1');
  const undo = useMutation({
    mutationFn: () => client.jira.undo.mutate({ projectId, importId: importId! }),
    onSuccess: async () => {
      await Promise.all([refresh(), queryClient.invalidateQueries(trpc.jira.latest.pathFilter())]);
      toast.success(w.undone);
    },
    onError: async (e) => {
      await queryClient.invalidateQueries(trpc.jira.latest.pathFilter());
      toast.error(jiraUndoRefusal(t.m, errorCode(e)));
    },
  });
  if (!latest.data || !importId || gone) return null;
  const dismiss = () => {
    kept.set(dismissedKey(me.user.id, projectId, importId), '1');
    setDismissed((d) => ({ ...d, [importId]: true }));
  };
  return (
    <Card padding={space[3]}>
      <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} testID="jira-banner">
        <Text variant="body" weight="500" style={{ flex: 1 }}>
          {pluralise(t.locale, w.imported, latest.data.imported)}
        </Text>
        <Button label={t.m.plan.undo} variant="secondary" size="small" loading={undo.isPending} onPress={() => undo.mutate()} />
        <IconButton icon={XIcon} label={w.bannerDismiss} onPress={dismiss} />
      </View>
    </Card>
  );
}

/**
 * A manager adds an entry by hand, confirmed when saved, or corrects one, a draft or a confirmed
 * entry (docs/spaces-and-registers.md sections 5 and 8): the words, the owner on our side, the date
 * that matters and each kind's own fields, checked by the kind's schema on the server. A draft Deputy
 * wrote becomes the manager's once corrected and loses Deputy's reason.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { interpolate } from '@almodeer/i18n';
import { managesRegisters } from './views';
import { ENTRY_STATUSES_3B, IMPACT_WORDS, LIKELIHOOD_WORDS, emptyFields, isIsoDate, type RegisterKind, type Sharing } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { httpStatus, useTRPC } from '../lib/trpc';
import { parseDay } from '../lib/dates';
import { day } from '../plan/format';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Icon, Press, RadioGroup, Segmented, Sheet, Text, TextField, useToast } from '../ui';
import { BookOpenTextIcon } from '../ui/icons';
import { useRefreshRegisters, type Entry } from './data';
import { useProjectCurrency } from '../knowledge/cost';
import { costDraftOf, costFromDraft, type CostDraft } from '../knowledge/costDraft';
import { CostFields, ScopeChoice } from '../knowledge/LessonExtras';
import { useRefreshKnowledge } from '../knowledge/data';
import { costLines, own, tagsFrom } from '../knowledge/words';
import { DEFAULT_LESSON_SCOPE, type CostOrSaving, type LessonScope } from '@almodeer/domain';
import { statusWord } from './words';

type Text = Record<string, string>;

const NONE = 'none';

/** The kind's text fields, in the order of its full table. */
const TEXT_FIELDS: Record<RegisterKind, string[]> = {
  risk: ['cause', 'effect', 'response', 'earlySign'],
  assumption: ['restsOn'],
  issue: ['impact', 'action'],
  dependency: ['needed'],
  lesson: ['whatHappened', 'learned', 'nextTime'],
  benefit: ['measure', 'startingValue', 'target'],
};
const DATE_FIELDS: Record<RegisterKind, string[]> = { risk: [], assumption: ['confirmBy'], issue: [], dependency: ['neededBy'], lesson: [], benefit: ['targetDate'] };

function fieldLabel(m: ReturnType<typeof useTheme>['m'], kind: RegisterKind, key: string): string {
  const f = m.registerPages.fields;
  if (kind === 'issue' && key === 'impact') return f.issueImpact;
  return (f as Record<string, string>)[key] ?? key;
}

/**
 * Under a new risk's title, for the managers: what earlier projects learned that this risk matches, by
 * the same rules lessons are offered by (docs/knowledge-and-archive.md section 14.2). Each opens the
 * organisation's copy in Knowledge.
 */
function EarlierLessons({ title }: { title: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const words = title.trim();
  const found = useQuery(
    trpc.lessons.forRisk.queryOptions({ projectId: project?.id ?? '', title: words }, { enabled: !!project && managesRegisters(projectRole) && words.length >= 3, placeholderData: (previous) => previous }),
  );
  const lessons = words.length >= 3 ? (found.data ?? []) : [];
  if (lessons.length === 0) return null;
  return (
    <View style={{ gap: space[1] }} testID="earlier-lessons">
      {/* A link that wraps within the sheet: a lesson's title can be a long sentence. */}
      {lessons.map((l) => (
        <Press
          key={l.lessonId}
          role="link"
          onPress={() => router.push(`/knowledge/lessons/${l.lessonId}` as Href)}
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[1], minHeight: 32, paddingVertical: space[1] }}
        >
          <Icon icon={BookOpenTextIcon} size={16} color={t.c.link} directional={false} />
          <Text variant="footnote" weight="600" tone="link" style={{ flexShrink: 1 }}>
            {interpolate(t.m.knowledge.offers.earlierLearned, { title: own(t.locale, l.title) })}
          </Text>
        </Press>
      ))}
    </View>
  );
}

export function EntryForm({
  open,
  kind: first,
  kinds,
  entry,
  onClose,
}: {
  open: boolean;
  kind: RegisterKind;
  /** The kinds a new entry may be, chosen first, as on the RAID log; one kind needs no choice. */
  kinds?: readonly RegisterKind[];
  entry?: Entry | null;
  onClose: () => void;
}) {
  const t = useTheme();
  const p = t.m.registerPages;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const people = usePeople();
  const phone = t.layout === 'phone';
  const [kind, setKind] = useState<RegisterKind>(entry?.kind ?? first);
  const start = (entry?.fields ?? emptyFields(kind)) as Record<string, unknown>;
  const [title, setTitle] = useState(entry?.title ?? '');
  const [description, setDescription] = useState(entry?.description ?? '');
  const [owner, setOwner] = useState<string>(entry?.owner?.id ?? NONE);
  const [reviewOn, setReviewOn] = useState(entry?.reviewOn ? day(t.locale, entry.reviewOn) : '');
  const [sharing, setSharing] = useState<Sharing>(entry?.sharing ?? 'internal');
  const [status, setStatus] = useState<string>(entry?.status ?? (ENTRY_STATUSES_3B[kind][0] as string));
  const [closedOn, setClosedOn] = useState(entry?.closedOn ? day(t.locale, entry.closedOn) : '');
  const [texts, setTexts] = useState<Text>(() => Object.fromEntries(TEXT_FIELDS[kind].map((k) => [k, typeof start[k] === 'string' ? (start[k] as string) : ''])));
  const [dates, setDates] = useState<Text>(() => Object.fromEntries(DATE_FIELDS[kind].map((k) => [k, typeof start[k] === 'string' ? day(t.locale, start[k] as string) : ''])));
  const [likelihood, setLikelihood] = useState<string>(typeof start.likelihood === 'number' ? String(start.likelihood) : typeof start.likelihood === 'string' ? (start.likelihood as string) : NONE);
  const [impact, setImpact] = useState<string>(typeof start.impact === 'number' ? String(start.impact) : typeof start.impact === 'string' ? (start.impact as string) : NONE);
  const [direction, setDirection] = useState<string>(typeof start.direction === 'string' ? (start.direction as string) : 'we_wait');
  const [onParty, setOnParty] = useState<string>(typeof start.onPartyId === 'string' ? (start.onPartyId as string) : NONE);
  const [verifier, setVerifier] = useState<string>(typeof start.whoCanConfirm === 'string' ? (start.whoCanConfirm as string) : NONE);
  const [tried, setTried] = useState(false);
  // A lesson's cost or saving, tags and who may learn from it (docs/knowledge-and-archive.md sections 13.1 and 13.2).
  const currency = useProjectCurrency();
  const refreshKnowledge = useRefreshKnowledge();
  const [cost, setCost] = useState<CostDraft>(() => costDraftOf(start.costOrSaving as CostOrSaving | null | undefined));
  const [tags, setTags] = useState((entry?.tags ?? []).join(t.locale === 'ar' ? '، ' : ', '));
  const [scope, setScope] = useState<LessonScope>(DEFAULT_LESSON_SCOPE);

  const parties = people.data?.parties ?? [];
  const ours = useMemo(() => parties.filter((x) => x.kind === 'internal' || x.kind === 'sponsor').flatMap((x) => x.people), [parties]);
  const everyone = useMemo(() => parties.flatMap((x) => x.people), [parties]);
  const done = async () => {
    await Promise.all([refresh(), refreshKnowledge()]);
    toast.success(entry ? p.form.saved : p.form.added);
    onClose();
  };
  // A failure is said in the sheet, above its buttons, where the person is looking.
  const saysWhy = { meta: { saysWhy: true }, onSuccess: done };
  const create = useMutation(trpc.registers.create.mutationOptions(saysWhy));
  const correct = useMutation(trpc.registers.correct.mutationOptions(saysWhy));

  const reviewIso = reviewOn.trim() ? parseDay(reviewOn) : null;
  const closedIso = closedOn.trim() ? parseDay(closedOn) : null;
  const dateIso = Object.fromEntries(Object.entries(dates).map(([k, v]) => [k, v.trim() ? parseDay(v) : null]));
  const badDates = (reviewOn.trim() && !reviewIso) || (closedOn.trim() && !closedIso) || Object.entries(dates).some(([k, v]) => v.trim() && !dateIso[k]);
  const titleError = tried && !title.trim() ? t.m.common.titleNeeded : null;
  const badCost = kind === 'lesson' && costFromDraft(cost, currency) === undefined;
  const refused = create.error ?? correct.error;
  const problem =
    tried && (titleError || badDates || badCost)
      ? p.form.invalid
      : !refused || create.isPending || correct.isPending
        ? null
        : httpStatus(refused) === 409
          ? p.form.changedElsewhere
          : httpStatus(refused) === 400
            ? t.m.contractErrors.invalid
            : saveErrorText(t, refused);

  const fields = (): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...emptyFields(kind), ...(entry ? start : {}) };
    for (const k of TEXT_FIELDS[kind]) out[k] = texts[k]?.trim() ? texts[k]!.trim() : null;
    for (const k of DATE_FIELDS[kind]) out[k] = dateIso[k] && isIsoDate(dateIso[k]!) ? dateIso[k] : null;
    if (kind === 'risk') {
      const rating = (v: string) => (v === NONE ? null : /^[1-5]$/.test(v) ? Number(v) : v);
      out.likelihood = rating(likelihood);
      out.impact = rating(impact);
    }
    if (kind === 'dependency') {
      out.direction = direction;
      out.onPartyId = onParty === NONE ? null : onParty;
    }
    if (kind === 'assumption') out.whoCanConfirm = verifier === NONE ? null : verifier;
    if (kind === 'lesson') out.costOrSaving = costFromDraft(cost, currency) ?? null;
    return out;
  };

  const save = () => {
    setTried(true);
    if (!project || !title.trim() || badDates || badCost) return;
    const input = {
      title: title.trim(),
      description: description.trim() ? description.trim() : null,
      ownerPersonId: owner === NONE ? null : owner,
      namedPersonIds: entry ? entry.named.map((n) => n.id) : [],
      reviewOn: kind === 'risk' || kind === 'issue' ? reviewIso : (entry?.reviewOn ?? null),
      sharing,
    };
    const tagged = kind === 'lesson' ? tagsFrom(tags) : undefined;
    if (entry) correct.mutate({ entryId: entry.id, version: entry.version, entry: input, fields: fields(), status, closedOn: status === ENTRY_STATUSES_3B[kind][0] ? null : closedIso, tags: tagged });
    else create.mutate({ projectId: project.id, kind, entry: input, fields: fields(), tags: tagged ?? [], scope: kind === 'lesson' ? scope : undefined });
  };

  const scale = (words: readonly string[], names: Record<string, string>) => [
    { value: NONE, label: p.form.none },
    ...words.map((w, i) => ({ value: String(i + 1), label: names[w]! })),
    // A risk carried over on three levels keeps its rating until someone rates it on five.
    ...(['low', 'medium', 'high'] as const).filter((l) => l === likelihood || l === impact).map((l) => ({ value: l, label: `${t.m.plans.levels[l]} (${p.ratedOnThree})` })),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={entry ? p.sheet.correct : kinds && kinds.length > 1 ? p.addEntry : p.add[kind]}
      width={560}
      placement="end"
      detent="full"
      pinned={
        problem ? (
          <View role="alert">
            <Text variant="footnote" tone="danger">
              {problem}
            </Text>
          </View>
        ) : null
      }
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={p.form.save} variant="primary" loading={create.isPending || correct.isPending} onPress={save} block={phone} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        {!entry && kinds && kinds.length > 1 ? (
          <RadioGroup label={p.columns.kind} value={kind} options={kinds.map((k) => ({ value: k, label: p.kinds[k] }))} onChange={setKind} />
        ) : null}
        <TextField label={p.form.title} value={title} onChangeText={setTitle} maxLength={300} error={titleError} multiline />
        {kind === 'risk' && !entry ? <EarlierLessons title={title} /> : null}
        <TextField label={p.form.description} value={description} onChangeText={setDescription} maxLength={4000} multiline />
        {kind === 'risk' ? (
          <>
            <RadioGroup label={p.fields.likelihood} value={likelihood} options={scale(LIKELIHOOD_WORDS, p.likelihood)} onChange={setLikelihood} />
            <RadioGroup label={p.fields.impact} value={impact} options={scale(IMPACT_WORDS, p.impact)} onChange={setImpact} />
          </>
        ) : null}
        {TEXT_FIELDS[kind].map((k) => (
          <TextField key={k} label={fieldLabel(t.m, kind, k)} value={texts[k] ?? ''} onChangeText={(v) => setTexts((x) => ({ ...x, [k]: v }))} maxLength={1000} multiline />
        ))}
        {kind === 'dependency' ? (
          <>
            <Segmented
              label={p.fields.direction}
              value={direction}
              segments={[
                { value: 'we_wait', label: p.directions.we_wait },
                { value: 'they_wait', label: p.directions.they_wait },
              ]}
              onChange={setDirection}
            />
            <RadioGroup label={p.fields.onParty} value={onParty} options={[{ value: NONE, label: p.form.none }, ...parties.map((x) => ({ value: x.id, label: x.name }))]} onChange={setOnParty} />
          </>
        ) : null}
        {kind === 'assumption' ? (
          <RadioGroup label={p.fields.whoCanConfirm} value={verifier} options={[{ value: NONE, label: p.form.none }, ...everyone.map((x) => ({ value: x.id, label: x.name }))]} onChange={setVerifier} />
        ) : null}
        {DATE_FIELDS[kind].map((k) => (
          <DateField key={k} label={fieldLabel(t.m, kind, k)} value={dates[k] ?? ''} onChangeText={(v) => setDates((x) => ({ ...x, [k]: v }))} />
        ))}
        {kind === 'risk' || kind === 'issue' ? <DateField label={p.form.reviewOn} value={reviewOn} onChangeText={setReviewOn} /> : null}
        {kind === 'lesson' ? <CostFields value={cost} onChange={setCost} currency={currency} tried={tried} /> : null}
        {kind === 'lesson' ? <TextField label={t.m.knowledge.tags.label} help={t.m.knowledge.tags.hint} value={tags} onChangeText={setTags} maxLength={440} /> : null}
        {kind === 'lesson' && !entry ? (
          <ScopeChoice
            value={scope}
            onChange={setScope}
            preview={{
              title: title.trim(),
              lines: [texts.whatHappened?.trim() || null, texts.learned?.trim() || null, texts.nextTime?.trim() || null, ...Object.values(costLines(t.locale, costFromDraft(cost, currency)) ?? {})],
              tags: tagsFrom(tags),
            }}
          />
        ) : null}
        <RadioGroup label={p.form.owner} value={owner} options={[{ value: NONE, label: p.form.noOwnerChoice }, ...ours.map((x) => ({ value: x.id, label: x.name }))]} onChange={setOwner} />
        <Segmented
          label={p.form.sharing}
          value={sharing}
          segments={[
            { value: 'internal', label: p.sharing.internal },
            { value: 'external_safe', label: p.sharing.external_safe },
          ]}
          onChange={setSharing}
        />
        {entry && ENTRY_STATUSES_3B[kind].length > 1 ? (
          <>
            <RadioGroup
              label={p.form.status}
              value={status}
              options={(ENTRY_STATUSES_3B[kind] as readonly string[]).map((s) => ({ value: s, label: statusWord({ m: t.m, locale: t.locale }, kind, s) }))}
              onChange={setStatus}
            />
            {status !== ENTRY_STATUSES_3B[kind][0] ? <DateField label={p.form.closedOn} value={closedOn} onChangeText={setClosedOn} /> : null}
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

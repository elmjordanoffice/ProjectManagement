/**
 * The New project sheet «مشروع جديد» (docs/delivery-and-agile.md section 4.2): three steps, each one
 * screen, with Back and the step's one main action. Start from a template and the contract; say what
 * the project is and how its work will run; say who is on it. Nothing is created until "Create the
 * project". On tablet and desktop it is a sheet 640 wide over the current page; on a phone it rises
 * to the screen's full height with the main action at its foot, within thumb reach.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { approachLine, approachName, interpolate, templateWords } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { pickDocument } from '../lib/files';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode } from '../lib/trpc';
import { DateField } from '../plan/DatePicker';
import { Fact } from '../settings/parts';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, IconButton, RadioGroup, Segmented, Sheet, Skeleton, Spinner, Text, TextField, useToast } from '../ui';
import { FileArrowUpIcon, PencilSimpleIcon, TrashIcon, UserPlusIcon } from '../ui/icons';
import { readContractDetails, useCreateProject, useNewProjectSetup, type NewProjectSetup } from './data';
import {
  aboutProblems,
  createInput,
  emptyForm,
  fillFromContract,
  isBuiltIn,
  offeredApproaches,
  orgTemplateOf,
  peopleProblems,
  PERSON_ROLES,
  runsInSprints,
  typedDetail,
  update,
  type ApproachPick,
  type DetailKey,
  type NewProjectForm,
  type PersonRole,
  type PersonRow,
} from './form';
import type { PickedFile } from '../lib/files';

type Theme = ReturnType<typeof useTheme>;
type Form = NewProjectForm<PickedFile>;
type Step = 'start' | 'about' | 'people';
const STEPS: readonly Step[] = ['start', 'about', 'people'];

const BUILT_IN_ORDER = ['blank', 'step_by_step', 'sprints', 'mixed'] as const;

let keys = 0;
const nextKey = () => `k${++keys}`;

const approachWords = (t: Theme, pick: ApproachPick) => ({ label: approachName(t.locale, pick), hint: approachLine(t.locale, pick) });

/** Step 1: a template, and the contract with its annexes. */
function StartStep({ form, set, setup }: { form: Form; set: (patch: Partial<Form>) => void; setup: NewProjectSetup }) {
  const t = useTheme();
  const w = t.m.projects.newProject;
  const options = [
    ...BUILT_IN_ORDER.map((key) => ({ value: key as string, label: templateWords(t.locale, key).name, hint: templateWords(t.locale, key).line })),
    ...setup.templates.map((tpl) => ({
      value: tpl.id,
      label: tpl.name,
      hint: [approachName(t.locale, ({ predictive: 'step_by_step', agile: 'sprints', hybrid: 'mixed' } as const)[tpl.approach]), tpl.line].filter(Boolean).join(' · '),
    })),
  ];
  const add = async () => {
    const picked = await pickDocument();
    if (!picked) return;
    set({ files: [...form.files, { key: nextKey(), file: picked, name: picked.name, kind: form.files.some((f) => f.kind === 'contract') ? 'annex' : 'contract' }] });
  };
  return (
    <View style={{ gap: space[5] }}>
      <RadioGroup<string> label={w.templates} value={form.template} onChange={(template) => set({ template })} options={options} />
      <View style={{ gap: space[3] }}>
        <View style={{ gap: 2 }}>
          <Text variant="footnote" weight="600">
            {w.contract}
          </Text>
          <Text variant="footnote" tone="muted">
            {w.contractHelp}
          </Text>
        </View>
        {form.files.length === 0 ? (
          <Text variant="body" tone="muted">
            {w.noContract}
          </Text>
        ) : (
          <View role="list" aria-label={w.contract} style={{ gap: space[2] }}>
            {form.files.map((f) => (
              <View key={f.key} role="listitem" style={{ gap: space[2], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.cardEdge }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                  <Text variant="body" weight="500" numberOfLines={2} autoDirection style={{ flex: 1 }}>
                    {f.name}
                  </Text>
                  <IconButton icon={TrashIcon} label={interpolate(w.removeFile, { name: f.name })} onPress={() => set({ files: form.files.filter((x) => x.key !== f.key) })} />
                </View>
                <Segmented<'contract' | 'annex'>
                  label={interpolate(w.fileKind, { name: f.name })}
                  value={f.kind}
                  onChange={(kind) => set({ files: form.files.map((x) => (x.key === f.key ? { ...x, kind } : x)) })}
                  segments={[
                    { value: 'contract', label: w.fileKinds.contract },
                    { value: 'annex', label: w.fileKinds.annex },
                  ]}
                />
              </View>
            ))}
          </View>
        )}
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={w.addContract} icon={FileArrowUpIcon} onPress={() => void add()} />
        </View>
      </View>
    </View>
  );
}

/** Where the reading of the contract stands, for the details of step 2 (section 4.2). */
type Reading = 'busy' | 'done' | 'failed' | null;

/**
 * "From the contract, clause 2.1:" over “The Agreement starts on 3 January 2027”: a detail the reading
 * filled, with its words. The contract's words go on a line of their own, set apart in their own
 * direction with the quotation marks around them, so an English quote on an Arabic page keeps its
 * brackets and its marks at the right ends, and is not torn across the Arabic line (design system section 11).
 */
function markOf(t: Theme, form: Form, key: DetailKey): ReactNode {
  const d = form.fromContract[key];
  if (!d) return null;
  const w = t.m.agilePlan.details;
  return (
    <>
      {d.clause ? interpolate(w.markClause, { clause: d.clause }) : w.mark}
      {'\n'}
      <Text variant="footnote" tone="muted" autoDirection>{`${w.quoteOpen}${d.quote}${w.quoteClose}`}</Text>
    </>
  );
}

/** Step 2: what the project is, its short code, and how its work will run. */
function AboutStep({ form, set, setup, shown, reading }: { form: Form; set: (patch: Partial<Form>) => void; setup: NewProjectSetup; shown: ReturnType<typeof aboutProblems> | null; reading: Reading }) {
  const t = useTheme();
  const w = t.m.projects.newProject;
  const d = t.m.agilePlan.details;
  const filled = Object.keys(form.fromContract).length > 0;
  const own = orgTemplateOf(form, setup.templates);
  const offered = offeredApproaches(form, setup.deputy, setup.templates);
  const days = { today: setup.today, weekStart: 0 };
  const words = (p: keyof NonNullable<typeof shown> | undefined) => {
    const problem = p && shown ? shown[p] : undefined;
    return problem ? (problem === 'codeNeeded' ? w.codeNeeded : w[problem]) : null;
  };
  return (
    <View style={{ gap: space[4] }}>
      {/* With a contract added and Deputy on, the reading fills these in once it is done, never over what was typed (section 4.2). */}
      {reading ? (
        <View style={{ gap: space[1] }} role="status" testID="details-reading">
          <Text variant="footnote" tone="muted">
            {d.reading}
          </Text>
          {reading === 'busy' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <Spinner size="small" />
              <Text variant="footnote" weight="500">
                {d.busy}
              </Text>
            </View>
          ) : reading === 'failed' ? (
            <Text variant="footnote" weight="500">
              {d.failed}
            </Text>
          ) : !filled ? (
            <Text variant="footnote" weight="500">
              {d.nothingFound}
            </Text>
          ) : null}
        </View>
      ) : null}
      <TextField label={w.name} value={form.name} onChangeText={(name) => set({ name, ...typedDetail(form, 'name') })} maxLength={160} error={words('name')} help={markOf(t, form, 'name') ?? undefined} />
      <TextField label={w.client} value={form.client} onChangeText={(client) => set({ client, ...typedDetail(form, 'client') })} maxLength={200} help={markOf(t, form, 'client') ?? w.clientHelp} />
      <TextField label={w.ourParty} value={form.ourParty} onChangeText={(ourParty) => set({ ourParty })} maxLength={200} />
      <DateField label={w.start} value={form.startsOn} onChange={(startsOn) => set({ startsOn, ...typedDetail(form, 'startsOn') })} days={days} help={markOf(t, form, 'startsOn') ?? undefined} />
      <DateField
        label={w.contractDate}
        value={form.finishesOn}
        onChange={(finishesOn) => set({ finishesOn, ...typedDetail(form, 'finishesOn') })}
        days={days}
        help={markOf(t, form, 'finishesOn') ?? w.contractDateHelp}
        error={words('finishesOn')}
      />
      <TextField
        label={t.m.projects.code.label}
        value={form.code}
        onChangeText={(code) => set({ code: code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), codeTyped: true })}
        maxLength={5}
        autoCapitalize="characters"
        help={t.m.projects.code.hint}
        error={words('code')}
       
      />
      {own ? (
        <Fact label={t.m.projects.howTheWorkWillRun} value={approachName(t.locale, form.approach ?? 'step_by_step')} help={interpolate(w.approachFromTemplate, { name: own.name })} />
      ) : (
        <View style={{ gap: space[2] }}>
          <RadioGroup<ApproachPick>
            label={t.m.projects.howTheWorkWillRun}
            value={form.approach}
            onChange={(approach) => set({ approach, approachPicked: true })}
            options={offered.map((pick) => ({ value: pick, ...approachWords(t, pick) }))}
            error={words('approach')}
          />
          {words('approach') ? (
            <Text variant="footnote" tone="danger" role="alert">
              {words('approach')}
            </Text>
          ) : offered.includes('later') ? (
            <Text variant="footnote" tone="muted">
              {w.laterOffered}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** Adds or changes one person of step 3. */
function PersonSheet({ person, onSave, onClose, clientNamed }: { person: PersonRow; onSave: (p: PersonRow) => void; onClose: () => void; clientNamed: boolean }) {
  const t = useTheme();
  const w = t.m.projects.newProject;
  const [p, setP] = useState(person);
  const [tried, setTried] = useState(false);
  const phone = t.layout === 'phone';
  const email = p.email.trim();
  const problem = !p.name.trim() ? w.personNeedsName : email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? w.emailInvalid : p.role === 'client_rep' && !clientNamed ? w.clientNeeded : null;
  const save = () => {
    setTried(true);
    if (!problem) onSave(p);
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.personTitleSheet}
      description={w.peopleHelp}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.addToList} variant="primary" block={phone} onPress={save} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <TextField label={w.personName} value={p.name} onChangeText={(name) => setP({ ...p, name })} maxLength={200} error={tried && problem === w.personNeedsName ? problem : null} />
        <TextField
          label={w.personEmail}
          value={p.email}
          onChangeText={(value) => setP({ ...p, email: value })}
          maxLength={254}
          keyboardType="email-address"
          autoCapitalize="none"
         
          error={tried && problem === w.emailInvalid ? problem : null}
        />
        <TextField label={w.personTitle} value={p.roleTitle} onChangeText={(roleTitle) => setP({ ...p, roleTitle })} maxLength={200} />
        <RadioGroup<PersonRole>
          label={w.personRole}
          value={p.role}
          onChange={(role) => setP({ ...p, role })}
          options={PERSON_ROLES.map((r) => ({ value: r, label: t.m.projectRoles[r], hint: t.m.projectRoleHints[r] }))}
          error={tried && problem === w.clientNeeded ? problem : null}
        />
        {tried && problem === w.clientNeeded ? (
          <Text variant="footnote" tone="danger" role="alert">
            {problem}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

/** Step 3: the project manager, the people, and whether the client takes part in the sprints. */
function PeopleStep({ form, set, setup, problems }: { form: Form; set: (patch: Partial<Form>) => void; setup: NewProjectSetup; problems: ReturnType<typeof peopleProblems> }) {
  const t = useTheme();
  const w = t.m.projects.newProject;
  const a = t.m.agile.settings;
  const session = useSession();
  const [editing, setEditing] = useState<PersonRow | null>(null);
  const own = form.managerId === null;
  const save = (p: PersonRow) => {
    set({ people: form.people.some((x) => x.key === p.key) ? form.people.map((x) => (x.key === p.key ? p : x)) : [...form.people, p] });
    setEditing(null);
  };
  const problemWords = (key: string) => {
    const problem = problems[key];
    return problem ? w[problem] : null;
  };
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {w.manager}
        </Text>
        {setup.namesManager ? (
          <>
            <Segmented<'me' | 'other'>
              label={w.manager}
              value={own ? 'me' : 'other'}
              onChange={(v) => set({ managerId: v === 'me' ? null : (setup.members[0]?.id ?? null) })}
              segments={[
                { value: 'me', label: w.me },
                { value: 'other', label: w.someoneElse },
              ]}
            />
            {own ? null : (
              <>
                <RadioGroup<string>
                  label={w.chooseManager}
                  value={form.managerId}
                  onChange={(managerId) => set({ managerId })}
                  options={setup.members.map((m) => ({ value: m.id, label: m.name, hint: m.email }))}
                />
                <Text variant="footnote" tone="muted">
                  {w.managerAdds}
                </Text>
              </>
            )}
          </>
        ) : (
          <Text variant="body" autoDirection>
            {session.me.user.name}
          </Text>
        )}
      </View>
      {own ? (
        <View style={{ gap: space[3] }}>
          <View style={{ gap: 2 }}>
            <Text variant="footnote" weight="600">
              {w.people}
            </Text>
            <Text variant="footnote" tone="muted">
              {w.peopleHelp}
            </Text>
          </View>
          {form.people.length > 0 ? (
            <View role="list" aria-label={w.people} style={{ gap: space[2] }}>
              {form.people.map((p) => (
                <View key={p.key} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: problems[p.key] ? t.c.redInk : t.c.cardEdge }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" weight="500" autoDirection>
                      {p.name}
                    </Text>
                    <Text variant="footnote" tone="muted" autoDirection>
                      {[t.m.projectRoles[p.role], p.roleTitle.trim(), p.email.trim()].filter(Boolean).join(' · ')}
                    </Text>
                    {problemWords(p.key) ? (
                      <Text variant="footnote" tone="danger">
                        {problemWords(p.key)}
                      </Text>
                    ) : null}
                  </View>
                  <IconButton icon={PencilSimpleIcon} label={interpolate(w.edit, { name: p.name })} onPress={() => setEditing(p)} />
                  <IconButton icon={TrashIcon} label={interpolate(w.removePerson, { name: p.name })} onPress={() => set({ people: form.people.filter((x) => x.key !== p.key) })} />
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={w.addPerson} icon={UserPlusIcon} onPress={() => setEditing({ key: nextKey(), name: '', email: '', roleTitle: '', role: 'team' })} />
          </View>
          {runsInSprints(form) ? (
            <View style={{ gap: space[2] }}>
              <Text variant="footnote" weight="600">
                {w.clientPart}
              </Text>
              <Segmented<'our_side' | 'with_client'>
                label={w.clientPart}
                value={form.clientPart}
                onChange={(clientPart) => set({ clientPart })}
                segments={[
                  { value: 'with_client', label: a.clientTakesPart },
                  { value: 'our_side', label: a.ourSideOnly },
                ]}
              />
              <Text variant="footnote" tone="muted">
                {w.rolesLater}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {editing ? <PersonSheet person={editing} onSave={save} onClose={() => setEditing(null)} clientNamed={!!form.client.trim()} /> : null}
    </View>
  );
}

/** The sheet's body once what it offers has loaded. */
function Steps({ setup, onClose }: { setup: NewProjectSetup; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects.newProject;
  const session = useSession();
  const router = useRouter();
  const toast = useToast();
  const create = useCreateProject();
  const codes = useMemo(() => new Set(setup.codes), [setup.codes]);
  const ctx = { deputy: setup.deputy, templates: setup.templates, codes };
  const [form, setForm] = useState<Form>(() => update(emptyForm<PickedFile>(setup.organisation), {}, ctx));
  const [step, setStep] = useState<Step>('start');
  const [shown, setShown] = useState<ReturnType<typeof aboutProblems> | null>(null);
  const [triedPeople, setTriedPeople] = useState(false);
  const [busy, setBusy] = useState(false);
  // The contract added in step 1 is read for step 2's details while the person goes on (section 4.2).
  // The sheet learns the reading is done when its request answers; a reading of files since changed is
  // dropped, so only the files the sheet holds now fill anything.
  const [reading, setReading] = useState<Reading>(null);
  const asked = useRef(0);
  const readFor = (files: Form['files']) => {
    const ticket = ++asked.current;
    if (!setup.deputy || !files.some((f) => f.kind === 'contract')) {
      setReading(null);
      return;
    }
    setReading('busy');
    void readContractDetails(files.map((f) => ({ file: f.file, kind: f.kind }))).then((details) => {
      if (asked.current !== ticket) return;
      if (!details) {
        setReading('failed');
        return;
      }
      setForm((f) => fillFromContract(f, details, ctx));
      setReading('done');
    });
  };
  const set = (patch: Partial<Form>) => {
    setForm((f) => update(f, patch, ctx));
    if (shown) setShown(null);
    if (patch.files) readFor(patch.files);
  };
  const phone = t.layout === 'phone';
  const index = STEPS.indexOf(step);
  const people = peopleProblems(form, session.me.user);

  const next = () => {
    if (step === 'start') {
      setStep('about');
      return;
    }
    if (step === 'about') {
      const problems = aboutProblems(form);
      if (Object.keys(problems).length > 0) {
        setShown(problems);
        return;
      }
      setStep('people');
      return;
    }
    setTriedPeople(true);
    if (Object.keys(people).length > 0) return;
    void submit();
  };

  const submit = async () => {
    setBusy(true);
    try {
      const input = createInput(form, t.locale);
      const files = form.managerId === null ? form.files.map((f) => ({ file: f.file, kind: f.kind })) : [];
      const after = await create(input, files, { t, deputy: setup.deputy });
      if (after.created.joined) session.setProject(after.created.projectId, { stay: true });
      onClose();
      router.replace(after.href);
      for (const m of after.messages) (m.tone === 'success' ? toast.success : toast.error)(m.text);
    } catch (e) {
      const code = errorCode(e);
      if (code === 'codeTaken') {
        setStep('about');
        setShown({ code: 'codeNeeded' });
        toast.error(interpolate(w.codeTaken, { code: form.code }));
      } else if (code === 'notAllowed') toast.error(w.notAllowed);
      else if (code === 'clientNeeded') toast.error(w.clientNeeded);
      else if (code === 'duplicate') toast.error(w.duplicateEmail);
      else toast.error(saveErrorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  const template = isBuiltIn(form.template) ? templateWords(t.locale, form.template).name : (orgTemplateOf(form, setup.templates)?.name ?? '');
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={interpolate(w.stepOf, { step: index + 1 })}
      width={640}
      detent="full"
      footer={
        <>
          {index > 0 ? <Button label={t.m.common.back} onPress={() => setStep(STEPS[index - 1]!)} block={phone} /> : <Button label={t.m.common.cancel} onPress={onClose} block={phone} />}
          <Button label={step === 'people' ? w.create : w.next} variant="primary" loading={busy} block={phone} onPress={next} />
        </>
      }
    >
      <View style={{ gap: space[4] }} testID={`new-project-${step}`}>
        <Text variant="title2" level={2}>
          {w.steps[step]}
        </Text>
        {step === 'start' ? <StartStep form={form} set={set} setup={setup} /> : null}
        {step === 'about' ? (
          <>
            <Text variant="footnote" tone="muted">
              {interpolate(w.template, { name: template })}
            </Text>
            <AboutStep form={form} set={set} setup={setup} shown={shown} reading={reading} />
          </>
        ) : null}
        {step === 'people' ? <PeopleStep form={form} set={set} setup={setup} problems={triedPeople ? people : {}} /> : null}
      </View>
    </Sheet>
  );
}

/** The New project sheet; it loads what it offers when it opens. */
export function NewProjectSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const setup = useNewProjectSetup(open);
  if (!open) return null;
  if (setup.data) return <Steps setup={setup.data} onClose={onClose} />;
  return (
    <Sheet open onClose={onClose} title={t.m.projects.newProject.title} width={640} detent="full">
      {setup.isPending ? (
        <View aria-busy style={{ gap: space[3] }}>
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </View>
      ) : (
        <ErrorState notAllowed={t.m.projects.newProject.notAllowed} onRetry={() => void setup.refetch()} detail={setup.error?.message} />
      )}
    </Sheet>
  );
}


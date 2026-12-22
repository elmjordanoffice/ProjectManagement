/**
 * Project settings (UX-59), from the project's name and the palette: the project's details, how its
 * work runs, its working days, saving its outline as a template, and what Deputy may do. The project manager changes the details (the
 * database refuses anyone else); the co-manager reads them and changes the working days, as in the
 * plan. How the work runs has its own card in place of the approach field the details once held
 * (docs/delivery-and-agile.md section 3.1): the details keep the approach as it is when they are saved.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { formatDate, interpolate, pluralise } from '@almodeer/i18n';
import type { DeliveryApproach, DeputyAuthority } from '@almodeer/domain';
import { HowTheWorkRuns } from '../approach/HowTheWorkRuns';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { CalendarSheet } from '../plan/CalendarSheet';
import { DateField, weekStartOf } from '../plan/DatePicker';
import { useCalendar, usePlan, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, EmptyState, ErrorState, PageHeader, PageSkeleton, Sheet, Text, TextField, useToast } from '../ui';
import { BuildingsIcon, CalendarBlankIcon, FloppyDiskIcon } from '../ui/icons';
import { Fact, SETTINGS_WIDTH, SettingsCard } from './parts';
import { detailsChanged, detailsProblem, nextHoliday, weekdaysLine, type DetailsForm, type DetailsProblem } from './projectDetails';

interface Project {
  id: string;
  name: string;
  code: string;
  clientName: string | null;
  startsOn: string | null;
  finishesOn: string | null;
  approach: DeliveryApproach;
  deputyAuthority: DeputyAuthority;
  version: number;
  today: string;
  can: { editDetails: boolean };
}

const savedForm = (p: Project): DetailsForm => ({
  name: p.name,
  client: p.clientName ?? '',
  startsOn: p.startsOn,
  finishesOn: p.finishesOn,
  approach: p.approach,
});

/** The project manager's form. It starts from what is saved and starts again whenever that changes. */
function DetailsEditor({ project, snapshot }: { project: Project; snapshot: PlanSnapshot | undefined }) {
  const t = useTheme();
  const ps = t.m.projectSettings;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const calendar = useCalendar(snapshot);
  const saved = savedForm(project);
  const [form, setForm] = useState<DetailsForm>(saved);
  const [problem, setProblem] = useState<DetailsProblem | null>(null);
  const hadClient = project.clientName !== null;
  const set = (patch: Partial<DetailsForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setProblem(null);
  };
  // The project's name, the plan's start and the client show across the app, so every copy is refetched.
  const refresh = () => Promise.all([qc.invalidateQueries(trpc.projects.pathFilter()), qc.invalidateQueries(trpc.plan.pathFilter())]);
  const save = useMutation(
    trpc.projects.updateDetails.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(ps.saved);
      },
      onError: async (e) => {
        const code = errorCode(e);
        if (code === 'changedElsewhere') {
          await refresh();
          toast.error(ps.changedElsewhere);
        } else if (code === 'notAllowed') toast.error(ps.pmOnly);
        else toast.error(saveErrorText(t, e));
      },
    }),
  );
  const submit = () => {
    const found = detailsProblem(form, hadClient);
    setProblem(found);
    if (found || !detailsChanged(form, saved)) return;
    save.mutate({
      projectId: project.id,
      // The working days live on the project's row too, so the plan's copy of its version is newer
      // after the working days change; the details are saved against whichever was read last.
      version: Math.max(project.version, snapshot?.calendar.version ?? 0),
      name: form.name.trim(),
      client: form.client.trim() || null,
      startsOn: form.startsOn,
      finishesOn: form.finishesOn,
      approach: form.approach,
    });
  };
  const days = {
    today: project.today,
    weekStart: snapshot ? weekStartOf(snapshot.calendar.workingWeekdays) : 0,
    workday: calendar ? (iso: string) => calendar.isWorkday(iso) : undefined,
  };
  return (
    <>
      <TextField
        label={ps.name}
        value={form.name}
        onChangeText={(name) => set({ name })}
        maxLength={160}
        error={problem === 'nameNeeded' ? ps.nameNeeded : null}
      />
      <TextField
        label={ps.client}
        value={form.client}
        onChangeText={(client) => set({ client })}
        maxLength={200}
        help={ps.clientHelp}
        error={problem === 'clientNeeded' ? ps.clientNeeded : null}
      />
      <DateField label={ps.start} value={form.startsOn} onChange={(startsOn) => set({ startsOn })} days={days} help={ps.startHelp} />
      <DateField
        label={ps.contractDate}
        value={form.finishesOn}
        onChange={(finishesOn) => set({ finishesOn })}
        days={days}
        help={ps.contractDateHelp}
        error={problem === 'finishBeforeStart' ? ps.finishBeforeStart : null}
      />
      <Fact label={ps.code} value={project.code} lang="en" />
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={ps.save} variant="primary" disabled={!detailsChanged(form, saved)} loading={save.isPending} onPress={submit} />
      </View>
    </>
  );
}

/** Everyone else reads the details as they stand, and is told who changes them. */
function DetailsRead({ project }: { project: Project }) {
  const t = useTheme();
  const ps = t.m.projectSettings;
  const date = (iso: string | null) => (iso ? formatDate(t.locale, iso, 'long') : ps.notSet);
  return (
    <>
      <Fact label={ps.name} value={project.name} />
      <Fact label={ps.client} value={project.clientName ?? ps.noClient} />
      <Fact label={ps.start} value={date(project.startsOn)} />
      <Fact label={ps.contractDate} value={date(project.finishesOn)} />
      <Fact label={ps.code} value={project.code} lang="en" />
      <Text variant="footnote" tone="muted">
        {ps.pmOnly}
      </Text>
    </>
  );
}

/** The working weekdays and holidays, with the same sheet the plan's More menu opens. */
function WorkingDays({ snapshot }: { snapshot: PlanSnapshot }) {
  const t = useTheme();
  const ps = t.m.projectSettings;
  const [open, setOpen] = useState(false);
  const { workingWeekdays, holidays } = snapshot.calendar;
  const next = nextHoliday(holidays, snapshot.today);
  const comma = t.locale === 'ar' ? '، ' : ', ';
  const count = pluralise(t.locale, ps.holidays, holidays.length);
  const holidayLine =
    holidays.length === 0 ? ps.noHolidays : next ? `${count}${comma}${interpolate(ps.nextHoliday, { date: formatDate(t.locale, next, 'long') })}` : count;
  return (
    <SettingsCard title={ps.workingDays} body={t.m.plan.calendarBody} testID="settings-working-days">
      <View style={{ gap: 2 }}>
        <Text variant="body">{weekdaysLine(t.locale, t.m, workingWeekdays)}</Text>
        <Text variant="footnote" tone="muted">
          {holidayLine}
        </Text>
      </View>
      {snapshot.canEdit ? (
        <>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={ps.changeWorkingDays} icon={CalendarBlankIcon} onPress={() => setOpen(true)} />
          </View>
          <CalendarSheet snapshot={snapshot} open={open} onClose={() => setOpen(false)} />
        </>
      ) : null}
    </SettingsCard>
  );
}

/**
 * "Save as a template" «حفظ كقالب», for the project's managers (docs/delivery-and-agile.md section 4.3):
 * offering the project's outline across the organisation is theirs to decide. The copy keeps the outline,
 * durations, links and how the work runs, never a fact of the project; owners and admins then find it
 * under Organisation → Templates.
 */
function SaveAsTemplate({ projectId }: { projectId: string }) {
  const t = useTheme();
  const ps = t.m.projectSettings;
  const w = t.m.projects.organisation.templateList;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [line, setLine] = useState('');
  const phone = t.layout === 'phone';
  const close = () => {
    setOpen(false);
    setName('');
    setLine('');
  };
  const save = useMutation(
    trpc.projects.saveAsTemplate.mutationOptions({
      onSuccess: async (_, input) => {
        await Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter())]);
        toast.success(`${interpolate(w.saved, { name: input.name })} ${ps.templateFound}`);
        close();
      },
      onError: (e) => toast.error(errorCode(e) === 'notAllowed' ? ps.templateManagersOnly : saveErrorText(t, e)),
    }),
  );
  return (
    <SettingsCard title={ps.template} body={ps.templateBody} testID="settings-template">
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={ps.templateSave} icon={FloppyDiskIcon} onPress={() => setOpen(true)} />
      </View>
      <Sheet
        open={open}
        onClose={close}
        title={ps.template}
        description={w.saveBody}
        width={560}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={close} block={phone} />
            <Button
              label={ps.templateSave}
              variant="primary"
              disabled={!name.trim()}
              loading={save.isPending}
              block={phone}
              onPress={() => save.mutate({ projectId, name: name.trim(), line: line.trim() || null })}
            />
          </>
        }
      >
        <View style={{ gap: space[4] }}>
          <TextField label={w.name} value={name} onChangeText={setName} maxLength={80} />
          <TextField label={w.line} value={line} onChangeText={setLine} maxLength={300} multiline />
        </View>
      </Sheet>
    </SettingsCard>
  );
}

/** What Deputy may do here. Only "suggest" exists today, so it is shown, not chosen. */
function DeputyAuthorityCard({ authority }: { authority: DeputyAuthority }) {
  const t = useTheme();
  const ps = t.m.projectSettings;
  return (
    <SettingsCard title={ps.deputy} body={ps.deputyBody} leading={<DeputyStone size={24} />} testID="settings-deputy">
      <View style={{ gap: 2 }}>
        <Text variant="body" weight="600">
          {ps.authority[authority]}
        </Text>
        {authority === 'suggest' ? (
          <Text variant="footnote" tone="muted">
            {ps.suggestBody}
          </Text>
        ) : null}
      </View>
    </SettingsCard>
  );
}

export function ProjectSettings() {
  const t = useTheme();
  const ps = t.m.projectSettings;
  const session = useSession();
  const project = useProject();
  const sees = useSeesPlan();
  const plan = usePlan();
  if (!session.project) return <EmptyState icon={BuildingsIcon} title={t.m.overview.noProjectsTitle} body={t.m.overview.noProjectsBody} />;
  if (project.isPending) return <PageSkeleton rows={3} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;
  const p = project.data;
  const snapshot = plan.data ?? undefined;
  return (
    <View style={{ width: '100%', maxWidth: SETTINGS_WIDTH }}>
      <PageHeader eyebrow={p.name} title={ps.title} subtitle={ps.tagline} />
      <View style={{ gap: space[5] }}>
        <SettingsCard title={ps.details} body={ps.detailsBody} testID="settings-details">
          {/* Details saved here or elsewhere start the form again from them. A change to the working days
              alone, which also moves the project's version, leaves what is being typed in place. */}
          {p.can.editDetails ? <DetailsEditor key={JSON.stringify(savedForm(p))} project={p} snapshot={snapshot} /> : <DetailsRead project={p} />}
        </SettingsCard>
        {sees ? <HowTheWorkRuns /> : null}
        {sees && snapshot ? <WorkingDays snapshot={snapshot} /> : null}
        {p.can.manage ? <SaveAsTemplate projectId={p.id} /> : null}
        <DeputyAuthorityCard authority={p.deputyAuthority} />
      </View>
    </View>
  );
}

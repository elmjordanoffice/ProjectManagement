/**
 * Project settings → How the work runs «طريقة العمل» (docs/delivery-and-agile.md section 5.4), the card
 * in place of the approach field of Details. The project manager chooses the approach and sets the
 * sprint length, the estimates, the client's part, the product owner and the team lead; the managers
 * and the team lead write the definition of done; everyone who reads the plan reads the rest. While a
 * project made with the choice left for later has none, the card asks for it, with Deputy's
 * suggestion or the passages code finds.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { APPROACH_CHOICES, type ApproachChoice } from '@almodeer/domain';
import { approachLine, approachName, convertedLine, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { Fact, SettingsCard } from '../settings/parts';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, IconButton, RadioGroup, Segmented, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { PlusIcon, TrashIcon } from '../ui/icons';
import { personName } from '../plan/format';
import { ChooseCard } from './ChooseCard';
import { Conversions, ConvertSheet } from './Convert';
import { useApproach, useRefreshApproach, type ApproachView } from './data';

type Setup = NonNullable<ApproachView['setup']>;
type Theme = ReturnType<typeof useTheme>;

const WEEKS = [1, 2, 3, 4] as const;

/**
 * Why a change was refused, in words. Choosing Sprints or Continuous flow over a Schedule that holds
 * tasks is refused because they would move into the backlog, which is a conversion: Convert moves them
 * (docs/delivery-and-agile.md section 15).
 */
function refusal(t: Theme, e: unknown, change?: { from: ApproachChoice; to: ApproachChoice }): string {
  const w = t.m.projects.settings;
  const code = errorCode(e);
  if (code === 'changedElsewhere') return w.changedElsewhere;
  if (code === 'notAllowed') return w.pmOnly;
  if (code === 'conversionNeeded' && change && change.from === 'step_by_step' && (change.to === 'sprints' || change.to === 'flow')) return w.refused.scheduleNeedsConversion;
  if (code === 'productOwner' || code === 'teamLead' || code === 'conversionNeeded' || code === 'badLines') return w.refused[code];
  return saveErrorText(t, e);
}

/** The project manager changes the approach, while no work runs in it yet. */
function ChangeApproach({ data, onClose }: { data: ApproachView; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshApproach();
  const [choice, setChoice] = useState<ApproachChoice>(data.choice);
  const phone = t.layout === 'phone';
  const save = useMutation({
    mutationFn: () => client.approach.choose.mutate({ projectId: project!.id, choice, version: data.projectVersion, language: t.locale }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.choose.chosen, { approach: approachName(t.locale, choice) }));
      onClose();
    },
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e, { from: data.choice, to: choice }));
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.settings.changeTitle}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.settings.save} variant="primary" loading={save.isPending} disabled={choice === data.choice && data.chosen} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <RadioGroup<ApproachChoice>
        label={w.settings.approach}
        value={choice}
        onChange={setChoice}
        options={APPROACH_CHOICES.map((c) => ({ value: c, label: approachName(t.locale, c), hint: approachLine(t.locale, c) }))}
      />
    </Sheet>
  );
}

/** The approach as it reads now, who chose it, and, for the project manager, Change. */
function Approach({ data }: { data: ApproachView }) {
  const t = useTheme();
  const w = t.m.projects.settings;
  const [changing, setChanging] = useState(false);
  const [converting, setConverting] = useState(false);
  // The name set apart and kept on one line, and the date before it in Arabic, so neither tears the other (design system section 11).
  const chosen = data.converted
    ? convertedLine(t.locale, data.converted)
    : data.chosen && data.chosenOn
      ? interpolate(w.chosenBy, { name: personName(t.locale, data.chosenBy ?? ''), date: formatDate(t.locale, data.chosenOn, 'long') })
      : w.notChosen;
  return (
    <View style={{ gap: space[3] }}>
      <Fact label={w.approach} value={approachName(t.locale, data.choice)} help={`${approachLine(t.locale, data.choice)} ${chosen}`} />
      {data.can.choose ? (
        data.can.change ? (
          // While no work runs in sprints the approach may change; the Schedule's tasks move into the backlog only by Convert.
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'flex-start' }}>
            <Button label={w.change} aria-label={`${w.change}: ${w.approach}`} onPress={() => setChanging(true)} />
            {data.can.convert && data.conversions.length > 0 ? (
              <Button label={t.m.flow.convert.action} aria-label={`${t.m.flow.convert.action}: ${w.approach}`} onPress={() => setConverting(true)} testID="convert-open" />
            ) : null}
          </View>
        ) : data.can.convert && data.conversions.length > 0 ? (
          // Once work runs one way, moving it to another is a conversion (section 15), the project manager's alone.
          <View style={{ gap: space[2], alignItems: 'flex-start' }}>
            <Text variant="footnote" tone="muted">
              {w.conversion}
            </Text>
            <Button label={t.m.flow.convert.action} aria-label={`${t.m.flow.convert.action}: ${w.approach}`} onPress={() => setConverting(true)} testID="convert-open" />
          </View>
        ) : (
          <Text variant="footnote" tone="muted">
            {w.conversion}
          </Text>
        )
      ) : null}
      {changing ? <ChangeApproach data={data} onClose={() => setChanging(false)} /> : null}
      {converting ? <ConvertSheet data={data} onClose={() => setConverting(false)} /> : null}
      <Conversions history={data.history} />
    </View>
  );
}

const personLabel = (t: Theme, p: { name: string; client?: boolean }) => (p.client ? interpolate(t.m.projects.settings.clientRep, { name: p.name }) : p.name);

/** The project manager's settings of work in sprints, saved as one change. */
function SetupForm({ data, setup }: { data: ApproachView; setup: Setup }) {
  const t = useTheme();
  const a = t.m.agile.settings;
  const w = t.m.projects.settings;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshApproach();
  const [form, setForm] = useState({
    sprintWeeks: setup.sprintWeeks,
    estimates: setup.estimates,
    clientPart: setup.clientPart,
    productOwnerId: setup.productOwner?.id ?? '',
    teamLeadId: setup.teamLead?.id ?? '',
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const candidates = data.candidates ?? { productOwner: [], teamLead: [] };
  // The client's representative is offered as the product owner only while the client takes part (section 13).
  const owners = candidates.productOwner.filter((p) => !p.client || form.clientPart === 'with_client');
  const changed =
    form.sprintWeeks !== setup.sprintWeeks ||
    form.estimates !== setup.estimates ||
    form.clientPart !== setup.clientPart ||
    form.productOwnerId !== (setup.productOwner?.id ?? '') ||
    form.teamLeadId !== (setup.teamLead?.id ?? '');
  const save = useMutation({
    mutationFn: () =>
      client.approach.setup.mutate({
        projectId: project!.id,
        version: setup.version,
        sprintWeeks: form.sprintWeeks,
        estimates: form.estimates,
        clientPart: form.clientPart,
        productOwnerId: owners.some((p) => p.id === form.productOwnerId) ? form.productOwnerId : null,
        teamLeadId: form.teamLeadId || null,
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.saved);
    },
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e));
    },
  });
  return (
    <View style={{ gap: space[4] }} testID="agile-setup">
      {/* Continuous flow has no sprints, so no sprint length (section 14.1). */}
      {setup.cadence === 'sprints' ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {a.sprintLength}
          </Text>
          <Segmented<string>
            label={a.sprintLength}
            value={String(form.sprintWeeks)}
            onChange={(v) => set({ sprintWeeks: Number(v) as Setup['sprintWeeks'] })}
            segments={WEEKS.map((n) => ({ value: String(n), label: pluralise(t.locale, w.weeks, n) }))}
          />
        </View>
      ) : null}
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {a.estimates}
        </Text>
        <Segmented<Setup['estimates']>
          label={a.estimates}
          value={form.estimates}
          onChange={(estimates) => set({ estimates })}
          segments={[
            { value: 'points', label: a.estimatesPoints },
            { value: 'items', label: a.estimatesItems },
          ]}
        />
      </View>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {a.client}
        </Text>
        <Segmented<Setup['clientPart']>
          label={a.client}
          value={form.clientPart}
          onChange={(clientPart) => set({ clientPart })}
          // The same order as the New project sheet's: the client taking part first.
          segments={[
            { value: 'with_client', label: a.clientTakesPart },
            { value: 'our_side', label: a.ourSideOnly },
          ]}
        />
      </View>
      <RadioGroup<string>
        label={`${a.productOwner}: ${a.productOwnerLine}`}
        value={owners.some((p) => p.id === form.productOwnerId) ? form.productOwnerId : ''}
        onChange={(productOwnerId) => set({ productOwnerId })}
        options={[{ value: '', label: w.none }, ...owners.map((p) => ({ value: p.id, label: personLabel(t, p) }))]}
      />
      <RadioGroup<string>
        label={`${a.teamLead}: ${a.teamLeadLine}`}
        value={form.teamLeadId}
        onChange={(teamLeadId) => set({ teamLeadId })}
        options={[{ value: '', label: w.none }, ...candidates.teamLead.map((p) => ({ value: p.id, label: p.name }))]}
      />
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={w.save} variant="primary" disabled={!changed} loading={save.isPending} onPress={() => save.mutate()} />
      </View>
    </View>
  );
}

/** The settings as everyone else reads them. */
function SetupRead({ setup }: { setup: Setup }) {
  const t = useTheme();
  const a = t.m.agile.settings;
  const w = t.m.projects.settings;
  return (
    <View style={{ gap: space[3] }}>
      {setup.cadence === 'sprints' ? <Fact label={a.sprintLength} value={pluralise(t.locale, w.weeks, setup.sprintWeeks)} /> : null}
      <Fact label={a.estimates} value={setup.estimates === 'points' ? a.estimatesPoints : a.estimatesItems} />
      <Fact label={a.client} value={setup.clientPart === 'with_client' ? a.clientTakesPart : a.ourSideOnly} />
      <Fact label={a.productOwner} value={setup.productOwner?.name ?? w.none} help={a.productOwnerLine} />
      <Fact label={a.teamLead} value={setup.teamLead?.name ?? w.none} help={a.teamLeadLine} />
    </View>
  );
}

/** The definition of done: its lines, which the managers and the team lead edit. */
function DefinitionOfDone({ data, setup }: { data: ApproachView; setup: Setup }) {
  const t = useTheme();
  const w = t.m.projects.settings;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshApproach();
  const [lines, setLines] = useState<string[]>(setup.definitionOfDone);
  const kept = lines.map((l) => l.trim()).filter(Boolean);
  const changed = JSON.stringify(kept) !== JSON.stringify(setup.definitionOfDone);
  const save = useMutation({
    mutationFn: () => client.approach.definitionOfDone.mutate({ projectId: project!.id, version: setup.version, lines: kept }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.saved);
    },
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e));
    },
  });
  if (!data.can.definitionOfDone) {
    return (
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.agile.settings.definitionOfDone}
        </Text>
        {setup.definitionOfDone.length === 0 ? (
          <Text variant="body" tone="muted">
            {w.noLines}
          </Text>
        ) : (
          <View role="list" style={{ gap: space[1] }}>
            {setup.definitionOfDone.map((l, i) => (
              <Text key={i} role="listitem" variant="body" autoDirection>
                {`• ${l}`}
              </Text>
            ))}
          </View>
        )}
        <Text variant="footnote" tone="muted">
          {w.linesWho}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: space[3] }} testID="definition-of-done">
      <View style={{ gap: 2 }}>
        <Text variant="footnote" weight="600">
          {t.m.agile.settings.definitionOfDone}
        </Text>
        <Text variant="footnote" tone="muted">
          {w.linesHelp}
        </Text>
      </View>
      {lines.map((line, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={interpolate(w.lineLabel, { number: i + 1 })}
              value={line}
              maxLength={200}
              onChangeText={(text) => setLines((all) => all.map((l, j) => (j === i ? text : l)))}
            />
          </View>
          <IconButton icon={TrashIcon} label={interpolate(w.removeLine, { number: i + 1 })} onPress={() => setLines((all) => all.filter((_, j) => j !== i))} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {lines.length < 12 ? <Button label={w.addLine} icon={PlusIcon} onPress={() => setLines((all) => [...all, ''])} /> : null}
        <Button label={w.save} variant="primary" disabled={!changed} loading={save.isPending} onPress={() => save.mutate()} />
      </View>
    </View>
  );
}

/** The card in Project settings. */
export function HowTheWorkRuns() {
  const t = useTheme();
  const approach = useApproach();
  const data = approach.data;
  if (!data) return null;
  const setup = data.setup;
  return (
    <SettingsCard title={t.m.agile.settings.title} body={t.m.projects.settings.body} testID="settings-how-the-work-runs">
      {data.asks && data.suggestion ? <ChooseCard bare /> : <Approach data={data} />}
      {setup ? (
        <>
          <Divider />
          {setup.fromTemplate ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Tag label={t.m.agile.settings.fromTemplate} outline />
            </View>
          ) : null}
          {data.can.setup ? <SetupForm key={setup.version} data={data} setup={setup} /> : <SetupRead setup={setup} />}
          <Divider />
          <DefinitionOfDone key={`dod-${setup.version}`} data={data} setup={setup} />
        </>
      ) : null}
    </SettingsCard>
  );
}

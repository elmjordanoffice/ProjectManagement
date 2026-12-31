import { useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, isolateName, pluralise, settingsPageWords } from '@almodeer/i18n';
import { Act, Answers, Field, PickField, Tool, useLook, Words } from '../kit';
import { XIcon } from '../ui/icons';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { Held } from '../settings/Section';
import { useKeeping } from '../settings/useKeeping';
import { useRefreshApproach, type ApproachView } from './data';
import { WEEKS, type Weeks } from './ChangePanel';
import { Label } from './Label';

type Setup = NonNullable<ApproachView['setup']>;

/** What the project manager chooses of work in sprints or flow. */
interface Chosen {
  sprintWeeks: Setup['sprintWeeks'];
  estimates: Setup['estimates'];
  clientPart: Setup['clientPart'];
  productOwnerId: string | null;
  teamLeadId: string | null;
}

const chosenOf = (s: Setup): Chosen => ({ sprintWeeks: s.sprintWeeks, estimates: s.estimates, clientPart: s.clientPart, productOwnerId: s.productOwner?.id ?? null, teamLeadId: s.teamLead?.id ?? null });

/** Changes made against the settings as they stand when each is made. */
function useSetupChanges() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const refresh = useRefreshApproach();
  const projectId = useSession().project?.id ?? '';
  const now = () => qc.getQueryData(trpc.approach.get.queryKey({ projectId }))!.setup!;
  return {
    choose: (what: Partial<Chosen>) => {
      const setup = now();
      return client.approach.setup.mutate({ projectId, version: setup.version, ...chosenOf(setup), ...what }).finally(refresh);
    },
    lines: (lines: string[]) => client.approach.definitionOfDone.mutate({ projectId, version: now().version, lines }).finally(refresh),
  };
}

function useRefusals() {
  const { m } = useLook();
  const { refused, changedElsewhere, pmOnly } = m.projects.settings;
  return { ...refused, changedElsewhere, notAllowed: pmOnly };
}

/** How work in sprints or flow is set up. The project manager changes each as it is chosen; the others read them. */
export function SetupOf({ data, setup }: { data: ApproachView; setup: Setup }) {
  const { locale, m, c } = useLook();
  const { way: w } = settingsPageWords(locale);
  const { agile, projects } = m;
  const a = agile.settings;
  const { none, weeks, clientRep } = projects.settings;
  const { keep, under } = useKeeping<keyof Chosen>(useRefusals());
  const changes = useSetupChanges();
  const sprints = setup.cadence === 'sprints';
  const estimates = { points: a.estimatesPoints, items: a.estimatesItems };
  const parts = { with_client: a.clientTakesPart, our_side: a.ourSideOnly };
  if (!data.can.setup) {
    const facts = [
      ...(sprints ? [{ name: w.sprint, value: pluralise(locale, weeks, setup.sprintWeeks) }] : []),
      { name: w.estimates, value: estimates[setup.estimates] },
      { name: w.client, value: parts[setup.clientPart] },
      { name: w.productOwner, value: setup.productOwner ? isolateName(locale, setup.productOwner.name) : none },
      { name: w.teamLead, value: setup.teamLead ? isolateName(locale, setup.teamLead.name) : none },
    ];
    return facts.map((fact) => (
      <View key={fact.name} style={{ borderTopWidth: 1, borderColor: c.hair }}>
        <Held {...fact} />
      </View>
    ));
  }
  const was = chosenOf(setup);
  const set = <K extends keyof Chosen>(what: K, words: string, to: Chosen[K]) => {
    if (to === was[what]) return;
    // The client's representative owns the product only while the client takes part.
    const more = what === 'clientPart' && to === 'our_side' && data.candidates?.productOwner.some((p) => p.client && p.id === was.productOwnerId) ? { productOwnerId: null } : null;
    keep(what, words, () => changes.choose({ [what]: to, ...more }), () => changes.choose({ [what]: was[what], ...(more ? { productOwnerId: was.productOwnerId } : null) }));
  };
  const { productOwner = [], teamLead = [] } = data.candidates ?? {};
  const people = (of: readonly { id: string; name: string; client?: boolean }[]) => [[{ id: '', words: none }], of.map((p) => ({ id: p.id, words: p.client ? interpolate(clientRep, { name: isolateName(locale, p.name) }) : p.name, record: !p.client }))];
  return (
    <View style={{ gap: 24, marginTop: 16 }} testID="agile-setup">
      {sprints ? (
        <View>
          <Label>{w.sprint}</Label>
          <Answers label={w.sprint} snug answers={WEEKS.map((n) => ({ id: String(n), words: pluralise(locale, weeks, n) }))} chosen={String(setup.sprintWeeks)} onAnswer={(id) => set('sprintWeeks', w.sprint, Number(id) as Weeks)} />
          {under('sprintWeeks')}
        </View>
      ) : null}
      <View>
        <Label>{w.estimates}</Label>
        <Answers label={w.estimates} answers={(['points', 'items'] as const).map((id) => ({ id, words: estimates[id] }))} chosen={setup.estimates} onAnswer={(id) => set('estimates', w.estimates, id)} />
        {under('estimates')}
      </View>
      <View>
        <Label>{w.client}</Label>
        <Answers label={w.client} answers={(['with_client', 'our_side'] as const).map((id) => ({ id, words: parts[id] }))} chosen={setup.clientPart} onAnswer={(id) => set('clientPart', w.client, id)} />
        {under('clientPart')}
      </View>
      <View>
        <PickField label={w.productOwner} help={a.productOwnerLine} groups={people(productOwner.filter((p) => !p.client || setup.clientPart === 'with_client'))} chosen={was.productOwnerId ?? ''} onChoose={(id) => set('productOwnerId', w.productOwner, id || null)} />
        {under('productOwnerId')}
      </View>
      <View>
        <PickField label={w.teamLead} help={sprints ? a.teamLeadLine : a.teamLeadLineFlow} groups={people(teamLead)} chosen={was.teamLeadId ?? ''} onChoose={(id) => set('teamLeadId', w.teamLead, id || null)} />
        {under('teamLeadId')}
      </View>
    </View>
  );
}

/** The most lines it holds, and how long one can be. */
const MOST = 12;
const LONGEST = 200;

/** What done means, a condition a line. The managers and the team lead change it as they leave a line; the others read it. */
export function DefinitionOfDone({ data, setup }: { data: ApproachView; setup: Setup }) {
  const { locale, m } = useLook();
  const { way: w } = settingsPageWords(locale);
  const { linesHelp, linesWho } = m.projects.settings;
  const { keep, under } = useKeeping<'lines'>(useRefusals());
  const changes = useSetupChanges();
  const was = setup.definitionOfDone;
  const [typed, setTyped] = useState<readonly string[] | null>(null);
  const [added, setAdded] = useState(false);
  const can = data.can.definitionOfDone;
  const lines = typed ?? was;
  const set = (to: readonly string[]) => {
    const kept = to.map((line) => line.trim()).filter(Boolean);
    if (JSON.stringify(kept) === JSON.stringify(was)) return;
    keep('lines', w.done, () => changes.lines(kept).then(() => setTyped(null)), () => changes.lines(was).then(() => setTyped(null)));
  };
  return (
    <View style={{ marginTop: 24, gap: 8 }} testID="definition-of-done">
      <View>
        <Words as="note" weight="600" heading={3}>
          {w.done}
        </Words>
        <Words as="note" tone="mute">
          {can ? linesHelp : linesWho}
        </Words>
      </View>
      {!can && lines.length ? (
        <View role="list" style={{ gap: 6 }}>
          {lines.map((line, i) => (
            <View key={i} role="listitem">
              <Words record="whole">{line}</Words>
            </View>
          ))}
        </View>
      ) : null}
      {!can && !lines.length ? <Words tone="mute">{w.noLines}</Words> : null}
      {can
        ? lines.map((line, i) => (
            <Field
              key={i}
              label={interpolate(w.line, { number: i + 1 })}
              unlabelled
              grows
              focused={added && i === lines.length - 1}
              value={line}
              onChange={(words) => setTyped(lines.map((l, j) => (j === i ? words.slice(0, LONGEST) : l)))}
              onLeave={() => set(lines)}
              end={
                <Tool
                  icon={XIcon}
                  label={interpolate(w.lineOut, { number: i + 1 })}
                  onPress={() => {
                    const rest = lines.filter((_, j) => j !== i);
                    setTyped(rest);
                    set(rest);
                  }}
                />
              }
            />
          ))
        : null}
      {under('lines')}
      {can && lines.length < MOST && lines.at(-1) !== '' ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Act
            small
            onPress={() => {
              setAdded(true);
              setTyped([...lines, '']);
            }}
          >
            {w.addLine}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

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
type Chosen = Pick<Setup, 'sprintWeeks' | 'estimates' | 'clientPart' | 'productOwner' | 'teamLead'>;

const sent = ({ sprintWeeks, estimates, clientPart, productOwner, teamLead }: Chosen) => ({ sprintWeeks, estimates, clientPart, productOwnerId: productOwner?.id ?? null, teamLeadId: teamLead?.id ?? null });

/** Changes made against the settings as they stand when each is made. */
function useSetupChanges() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const refresh = useRefreshApproach();
  const projectId = useSession().project?.id ?? '';
  const key = trpc.approach.get.queryKey({ projectId });
  const change = async (what: Partial<Setup>, send: (to: Setup) => Promise<{ version: number }>) => {
    try {
      const { version } = await send({ ...qc.getQueryData(key)!.setup!, ...what });
      // The next change, or its undo, is made against this and waits for no page to be read.
      qc.setQueryData(key, (was) => was && { ...was, setup: was.setup && { ...was.setup, ...what, version } });
    } finally {
      await refresh();
    }
  };
  return {
    choose: (what: Partial<Chosen>) => change(what, (to) => client.approach.setup.mutate({ projectId, version: to.version, ...sent(to) })),
    lines: (definitionOfDone: string[]) => change({ definitionOfDone }, (to) => client.approach.definitionOfDone.mutate({ projectId, version: to.version, lines: definitionOfDone })),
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
  const set = <K extends keyof Chosen>(what: K, words: string, to: Chosen[K]) => {
    if (to === setup[what]) return;
    // The client's representative owns the product only while the client takes part.
    const more = what === 'clientPart' && to === 'our_side' && data.candidates?.productOwner.some((p) => p.client && p.id === setup.productOwner?.id) ? { productOwner: null } : null;
    keep(what, words, () => changes.choose({ [what]: to, ...more }), () => changes.choose({ [what]: setup[what], ...(more ? { productOwner: setup.productOwner } : null) }));
  };
  const { productOwner = [], teamLead = [] } = data.candidates ?? {};
  const whose = (what: 'productOwner' | 'teamLead', words: string, id: string) => {
    if (id === (setup[what]?.id ?? '')) return;
    const one = (data.candidates?.[what] ?? []).find((p) => p.id === id);
    set(what, words, one ? { id: one.id, name: one.name } : null);
  };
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
        <PickField label={w.productOwner} help={a.productOwnerLine} groups={people(productOwner.filter((p) => !p.client || setup.clientPart === 'with_client'))} chosen={setup.productOwner?.id ?? ''} onChoose={(id) => whose('productOwner', w.productOwner, id)} />
        {under('productOwner')}
      </View>
      <View>
        <PickField label={w.teamLead} help={sprints ? a.teamLeadLine : a.teamLeadLineFlow} groups={people(teamLead)} chosen={setup.teamLead?.id ?? ''} onChoose={(id) => whose('teamLead', w.teamLead, id)} />
        {under('teamLead')}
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
    // What is typed in another line while these are saved stays.
    keep('lines', w.done, () => changes.lines(kept).then(() => setTyped((now) => (now === to ? null : now))), () => changes.lines(was).then(() => setTyped(null)));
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

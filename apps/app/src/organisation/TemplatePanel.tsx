import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { approachName, formatDate, interpolate, isolateName, organisationPageWords, pluralise } from '@almodeer/i18n';
import { Diamond } from '../drawings/marks';
import { Act, Acts, Facts, Go, NotSaved, Panel, Row, Rows, useLook, Words } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSaid } from '../plan/said';
import { useAreaRefresh } from './data';
import { holdsLine, type Template } from './holds';

interface TemplatePanelProps {
  template: Template;
  onClose: () => void;
}

/** One project template: what it holds, where it came from, and no longer offering it. */
export function TemplatePanel(props: TemplatePanelProps) {
  const [retiring, setRetiring] = useState(false);
  return retiring ? <Retire {...props} onBack={() => setRetiring(false)} /> : <See {...props} onRetire={() => setRetiring(true)} />;
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Words as="note" weight="600" heading={3}>
        {name}
      </Words>
      {children}
    </View>
  );
}

function See({ template: { name, line, approach, active, madeBy, madeFrom, madeOn, holds }, onClose, onRetire }: TemplatePanelProps & { onRetire: () => void }) {
  const { locale, m } = useLook();
  const { templates: w } = organisationPageWords(locale);
  const old = m.projects.organisation.templateList;
  const made = { name: isolateName(locale, madeBy), date: formatDate(locale, madeOn, 'long') };
  const count = (tasks: number, milestones: number) => [tasks ? pluralise(locale, w.tasks, tasks) : '', milestones ? pluralise(locale, w.milestones, milestones) : ''];
  return (
    <Panel open step="see" onClose={onClose} title={name} named sub={<Facts of={[approachName(locale, approach), active ? '' : w.retired]} />}>
      <View style={{ gap: 26 }}>
        {line ? (
          <Part name={w.when}>
            <Words record="whole">{line}</Words>
          </Part>
        ) : null}
        <Part name={w.holds}>
          <Facts of={[holdsLine(locale, holds), holds.milestones ? pluralise(locale, w.milestones, holds.milestones) : '', holds.epics ? pluralise(locale, w.epics, holds.epics) : '', holds.links ? pluralise(locale, w.links, holds.links) : '']} />
          <Rows label={w.holds}>
            {holds.tops.map((top, i) => (
              <Row key={i} plain mark={top.kind === 'milestone' ? <Diamond state="promised" /> : undefined} name={top.name} note={top.tasks || top.milestones ? <Facts of={count(top.tasks, top.milestones)} /> : undefined} />
            ))}
          </Rows>
        </Part>
        {holds.sprintWeeks ? <Words>{interpolate(w.sprints, { weeks: pluralise(locale, m.projects.settings.weeks, holds.sprintWeeks) })}</Words> : null}
        {holds.doneLines.length ? (
          <Part name={w.done}>
            <Rows label={w.done}>
              {holds.doneLines.map((one) => (
                <Row key={one} plain name={one} />
              ))}
            </Rows>
          </Part>
        ) : null}
        <View style={{ gap: 6 }}>
          <Words as="note" tone="mute">
            {w.never}
          </Words>
          <Words as="note" tone="mute">
            {madeFrom ? interpolate(old.madeFrom, { ...made, project: isolateName(locale, madeFrom) }) : interpolate(old.madeBy, made)}
          </Words>
        </View>
        {active ? (
          <Acts>
            <Act onPress={onRetire}>{w.retire}</Act>
          </Acts>
        ) : null}
      </View>
    </Panel>
  );
}

function Retire({ template: { id, name }, onClose, onBack }: TemplatePanelProps & { onBack: () => void }) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const say = useSaid();
  const { busy, error, save } = useSaving();
  const old = m.projects.organisation.templateList;
  const retire = () =>
    save(async () => {
      await client.organisation.retireTemplate.mutate({ id });
      say.success(interpolate(old.retired, { name }));
      onClose();
      await refresh();
    });
  return (
    <Panel
      open
      step="retire"
      onClose={onClose}
      back={{ words: name, onPress: onBack }}
      title={interpolate(old.retireTitle, { name })}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Go wide waiting={busy} onPress={retire}>
            {organisationPageWords(locale).templates.retireIt}
          </Go>
        </>
      }
    >
      <Words>{old.retireBody}</Words>
    </Panel>
  );
}

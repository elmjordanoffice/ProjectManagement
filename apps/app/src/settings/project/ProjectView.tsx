import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, isolateName, settingsPageWords } from '@almodeer/i18n';
import { Act, Done, Field, Go, Loading, NotLoaded, NotSaved, Panel, useLanding, useLook, Words } from '../../kit';
import { WayOfWorking } from '../../approach/WayOfWorking';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { parseDay } from '../../lib/dates';
import { errorCode, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSaving } from '../../lib/useSaving';
import { usePlan } from '../../plan/data';
import { useProject } from '../../screens/hooks';
import { ARCHIVE } from '../../shell/navOrder';
import { DeputyStone } from '../../ui';
import { untilHere } from '../../ui/untilHere';
import { useTurn } from '../../state/goOn';
import { Held, Section, Sections } from '../Section';
import type { Project } from './data';
import { Dates } from './Dates';
import { Details } from './Details';
import { useOne } from './useOne';
import { Week } from './Week';

/** The open project's settings. The project manager changes them; the co-manager changes the working days; the others who read the plan read them. */
export function ProjectView() {
  const project = useProject();
  const plan = usePlan();
  const { agreed, change = null } = useLocalSearchParams<{ agreed?: string; change?: string }>();
  const day = agreed ? parseDay(agreed) : null;
  const asked = day ?? change;
  const one = useOne(asked && 'agreed');
  // Asked for again from a task or a request that was opened over this page.
  const [last, setLast] = useState(asked);
  if (asked !== last) {
    setLast(asked);
    if (asked) one.open('agreed');
  }
  const land = useLanding();
  const ready = !!project.data;
  useEffect(() => {
    if (ready && asked) land('agreed');
  }, [ready, asked, land]);
  const { locale } = useLook();
  if (!project.data) return project.error ? <NotLoaded error={project.error} onRetry={() => void project.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 6 }]} />;
  const p = project.data;
  return (
    <Sections>
      <Details project={p} />
      <Dates project={p} snapshot={plan.data ?? undefined} one={one} asked={{ day, change }} />
      {plan.data ? <Week snapshot={plan.data} one={one} /> : plan.isLoading || plan.isError ? <Section name={settingsPageWords(locale).week.title}>{untilHere(plan, 3)}</Section> : null}
      <WayOfWorking />
      <DeputyMay project={p} />
      {p.can.manage ? <Template project={p} /> : null}
      {p.can.manage && !p.archived ? <Archive /> : null}
    </Sections>
  );
}

/** What Deputy may do here, stated: nobody changes it in the app. */
function DeputyMay({ project: { deputyAuthority } }: { project: Project }) {
  const { locale } = useLook();
  const { deputy: w } = settingsPageWords(locale);
  return (
    <Section name={w.title} list>
      <Held before={<DeputyStone size={24} />} value={w.may[deputyAuthority]} note={deputyAuthority === 'suggest' ? w.does : undefined} />
    </Section>
  );
}

/** The way out of a project, over or begun by mistake: the page that says what the archive will hold, and archives it. */
function Archive() {
  const { locale } = useLook();
  const { archive: w } = settingsPageWords(locale);
  return (
    <Section name={w.title} note={w.note}>
      <View style={{ alignItems: 'flex-start' }}>
        <Act href={ARCHIVE}>{w.open}</Act>
      </View>
    </Section>
  );
}

/** The project's outline, kept for the organisation's next one: its phases, durations and links, and how the work runs, never a fact of this project. */
function Template({ project }: { project: Project }) {
  const { locale } = useLook();
  const { template: w } = settingsPageWords(locale);
  // The organisation's page of templates sends whoever makes the first one straight here.
  const [open, setOpen] = useState(useLocalSearchParams<{ save?: string }>().save === 'template');
  const turn = useTurn(open, setOpen);
  const [kept, setKept] = useState<string | null>(null);
  return (
    <Section name={w.title} note={w.note}>
      <View style={{ alignItems: 'flex-start' }}>
        {kept ? (
          <Done words={interpolate(w.found, { name: isolateName(locale, kept) })} landing="template" />
        ) : (
          <Act onPress={() => setOpen(true)} landing="template">
            {w.save}
          </Act>
        )}
      </View>
      {open ? (
        <SavePanel
          project={project}
          onClose={() => turn(false)}
          onSaved={(name) => {
            turn(false);
            setKept(name);
          }}
        />
      ) : null}
    </Section>
  );
}

function SavePanel({ project, onClose, onSaved }: { project: Project; onClose: () => void; onSaved: (name: string) => void }) {
  const { locale, m } = useLook();
  const { template: w } = settingsPageWords(locale);
  const said = m.projects.organisation.templateList;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { busy, error, save } = useSaving();
  const form = useForm('template', null, { name: '', line: '' });
  const { name, line } = form.written;
  const keep = async () => {
    await client.projects.saveAsTemplate.mutate({ projectId: project.id, name: name.trim(), line: line.trim() || null });
    form.letGo();
    await Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter())]);
    onSaved(name.trim());
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.save}
      foot={
        <>
          {error ? <NotSaved error={error} why={errorCode(error) === 'notAllowed' ? m.projectSettings.templateManagersOnly : undefined} /> : null}
          <Go waiting={busy} notYet={name.trim() ? null : w.needed} onPress={() => save(keep)}>
            {w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Words tone="mute">{said.saveBody}</Words>
        <Brought of={form} />
        <Field label={said.name} value={name} onChange={(words) => form.set({ name: words.slice(0, 80) })} focused />
        <Field label={said.line} kind="lines" value={line} onChange={(words) => form.set({ line: words.slice(0, 300) })} />
      </View>
    </Panel>
  );
}

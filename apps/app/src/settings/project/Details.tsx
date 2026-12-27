import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, isolateName, settingsPageWords } from '@almodeer/i18n';
import { Field, useLook } from '../../kit';
import { Held, Section } from '../Section';
import { Lock } from '../Lock';
import { useKeeping } from '../useKeeping';
import { useProjectChanges, type Project } from './data';

/** What the project is called and for whom. The project manager changes it as it is left; the others read it. */
export function Details({ project }: { project: Project }) {
  const { locale, c } = useLook();
  const { details: w } = settingsPageWords(locale);
  const { name, clientName, code, can, archived } = project;
  return (
    <Section name={w.title} note={can.editDetails || archived ? undefined : w.readOnly} list={!can.editDetails}>
      {can.editDetails ? <Names project={project} /> : (
        <>
          <Held name={w.name} value={isolateName(locale, name)} />
          <View style={{ borderTopWidth: 1, borderColor: c.hair }}>
            <Held name={w.client} value={clientName ? isolateName(locale, clientName) : w.noClient} />
          </View>
        </>
      )}
      <View style={{ marginTop: can.editDetails ? 16 : 0, borderTopWidth: 1, borderColor: c.hair }}>
        <Held name={w.code} value={code} note={w.codeHelp} end={can.editDetails ? <Lock /> : undefined} />
      </View>
    </Section>
  );
}

function Names({ project: { name, clientName } }: { project: Project }) {
  const { locale } = useLook();
  const w = settingsPageWords(locale);
  const changes = useProjectChanges();
  const { keep, under } = useKeeping<'name' | 'client'>({ changedElsewhere: w.changedElsewhere });
  const [typed, setTyped] = useState<{ name?: string; client?: string }>({});
  const now = { name: typed.name ?? name, client: typed.client ?? clientName ?? '' };
  const leave = (id: 'name' | 'client') => () => {
    const to = now[id].trim();
    const was = id === 'name' ? name : clientName;
    if (!to || to === was) return;
    keep(id, w.details[id], () => changes.details({ [id]: to }).then(() => setTyped(({ [id]: still, ...rest }) => (still?.trim() === to ? rest : { ...rest, [id]: still }))), () => changes.details({ [id]: was }));
  };
  const nameless = now.name.trim() ? null : interpolate(w.details.nameNeeded, { name: isolateName(locale, name) });
  // A client that has a name keeps one: what is agreed with it stands in its name.
  const clientless = now.client.trim() || !clientName ? null : interpolate(w.details.clientNeeded, { name: isolateName(locale, clientName) });
  return (
    <View style={{ gap: 20 }}>
      <View>
        <Field label={w.details.name} value={now.name} onChange={(words) => setTyped((was) => ({ ...was, name: words.slice(0, 160) }))} onLeave={leave('name')} onSubmit={leave('name')} error={nameless} />
        {under('name')}
      </View>
      <View>
        <Field label={w.details.client} value={now.client} onChange={(words) => setTyped((was) => ({ ...was, client: words.slice(0, 200) }))} onLeave={leave('client')} onSubmit={leave('client')} error={clientless} />
        {under('client')}
      </View>
    </View>
  );
}

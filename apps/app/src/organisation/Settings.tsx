import { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { archivePhrase, interpolate, isolateName, organisationPageWords } from '@almodeer/i18n';
import { brand, corners } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Choices, Field, Go, NotSaved, Panel, PickField, useLook, Words } from '../kit';
import { edge } from '../kit/edge';
import { Picture } from '../kit/Picture';
import { apiUrl } from '../lib/config';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSaid } from '../plan/said';
import { LOGO_FILE_TYPES, useRefreshDelivery } from '../reports/delivery/data';
import { Section, Sections } from '../settings/Section';
import { useKeeping } from '../settings/useKeeping';
import { useTurn } from '../state/goOn';
import { Area, Read } from './Area';
import { useAreaRefresh } from './data';
import { RefusedFile, useUpload } from './Upload';

type General = AppRouterOutputs['organisation']['general'];
type Logo = AppRouterOutputs['organisation']['settings']['logo'];

/** Organisation, Settings: its name, who creates projects, its logo, and how long archived projects are kept. */
export function Settings() {
  const { locale } = useLook();
  const trpc = useTRPC();
  const general = useQuery(trpc.organisation.general.queryOptions());
  const files = useQuery(trpc.organisation.settings.queryOptions());
  const keeping = useQuery(trpc.retention.settings.queryOptions());
  const w = organisationPageWords(locale).settings;
  return (
    <Area page="settings">
      <Read of={general}>
        {(data) => (
          <Sections>
            <Name saved={data} />
            <Creating saved={data} />
            <Section name={w.logo} note={w.logoNote}>
              <Read of={files}>{({ logo, organisation }) => <LogoOf logo={logo} organisation={organisation} />}</Read>
            </Section>
            <Section name={w.keeping}>
              <Read of={keeping}>{(kept) => <Keeping {...kept} />}</Read>
            </Section>
          </Sections>
        )}
      </Read>
    </Area>
  );
}

/** Changes one of the two as it stands on the server then: `undo` finds what is there, whoever changed it since. */
function useGeneral() {
  const { m } = useLook();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const refresh = useAreaRefresh();
  const kept = useKeeping<'name' | 'creating'>({ changedElsewhere: m.projects.organisation.settingsForm.changedElsewhere });
  const change = async (what: Partial<General>) => {
    const general = trpc.organisation.general.queryKey();
    const now = { ...qc.getQueryData(general)!, ...what };
    try {
      const { version } = await client.organisation.updateGeneral.mutate(now);
      // The next change, or its undo, is made against this and waits for no page to be read.
      qc.setQueryData(general, (was) => was && { ...was, ...now, version });
    } finally {
      // The organisation's name stands across the app.
      await Promise.all([refresh(), qc.invalidateQueries(trpc.me.pathFilter())]);
    }
  };
  return { ...kept, change };
}

function Name({ saved }: { saved: General }) {
  const { locale } = useLook();
  const { settings: w } = organisationPageWords(locale);
  const { keep, under, change } = useGeneral();
  const [typed, setTyped] = useState<string | null>(null);
  const name = (typed ?? saved.name).trim();
  const leave = () => {
    if (!name || name === saved.name) return;
    const was = saved.name;
    keep('name', w.name, () => change({ name }).then(() => setTyped((now) => (now?.trim() === name ? null : now))), () => change({ name: was }));
  };
  return (
    <Section name={w.name} note={w.nameNote}>
      <Field
        label={w.name}
        unlabelled
        value={typed ?? saved.name}
        onChange={(words) => setTyped(words.slice(0, 120))}
        onLeave={leave}
        onSubmit={leave}
        error={name ? null : interpolate(w.nameNeeded, { name: isolateName(locale, saved.name) })}
      />
      {under('name')}
    </Section>
  );
}

function Creating({ saved: { projectCreation } }: { saved: General }) {
  const { locale } = useLook();
  const { settings: w } = organisationPageWords(locale);
  const { keep, under, change } = useGeneral();
  const choose = (to: General['projectCreation']) => {
    if (to !== projectCreation) keep('creating', w.creating, () => change({ projectCreation: to }), () => change({ projectCreation }));
  };
  return (
    <Section name={w.creating} note={w.creatingNote}>
      <Choices
        label={w.creating}
        across
        choices={[
          { id: 'members', words: w.members, note: w.membersDoes },
          { id: 'listed', words: w.listed, note: w.listedDoes },
        ]}
        chosen={projectCreation}
        onChoose={choose}
      />
      {under('creating')}
    </Section>
  );
}

/** The logo as it is, at most 48 high and 240 wide, on the white of the paper it is printed on. */
function LogoOf({ logo, organisation }: { logo: Logo; organisation: string }) {
  const { locale, m, c } = useLook();
  const { settings: w } = organisationPageWords(locale);
  const old = m.reportDelivery.organisation.logo;
  const say = useSaid();
  const refresh = useRefreshDelivery();
  const [removing, setRemoving] = useState(false);
  const turn = useTurn(removing, setRemoving);
  const { busy, refused, upload } = useUpload('logo', LOGO_FILE_TYPES);
  const share = logo ? Math.min(48 / logo.height, 240 / logo.width, 1) : 1;
  const choose = () =>
    void upload({}, async () => {
      say.success(old.uploaded);
      await refresh();
    });
  return (
    <View style={{ gap: 14 }}>
      {logo ? (
        <View style={[{ alignSelf: 'flex-start', padding: 16, borderRadius: corners.field, backgroundColor: brand.white }, edge(c.hair)]}>
          <Picture said={interpolate(old.alt, { organisation: isolateName(locale, organisation) })} source={{ uri: `${apiUrl()}${logo.uri}` }} style={{ width: Math.round(logo.width * share), height: Math.round(logo.height * share) }} />
        </View>
      ) : (
        <Words weight="500">{old.none}</Words>
      )}
      <Words as="note" tone="mute">
        {w.logoFile}
      </Words>
      {refused ? <RefusedFile {...refused} /> : null}
      <Acts>
        <Act onPress={busy ? () => undefined : choose}>{logo ? old.replace : old.upload}</Act>
        {logo ? <Act onPress={() => setRemoving(true)}>{old.remove}</Act> : null}
      </Acts>
      {removing ? <RemoveLogo onClose={() => turn(false)} /> : null}
    </View>
  );
}

function RemoveLogo({ onClose }: { onClose: () => void }) {
  const old = useLook().m.reportDelivery.organisation.logo;
  const client = useTRPCClient();
  const say = useSaid();
  const refresh = useRefreshDelivery();
  const { busy, error, save } = useSaving();
  const remove = () =>
    save(async () => {
      await client.organisation.removeLogo.mutate();
      say.success(old.removed);
      onClose();
      await refresh();
    });
  return (
    <Panel
      open
      onClose={onClose}
      title={old.removeTitle}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Go wide waiting={busy} onPress={remove}>
            {old.remove}
          </Go>
        </>
      }
    >
      <Words>{old.removeBody}</Words>
    </Panel>
  );
}

const PERIODS = ['none', '1', '3', '5', '7', '10', '15', '20', '30'] as const;
type Period = (typeof PERIODS)[number];

/** How long an archived project is kept before owners and administrators are told. Nothing is deleted without an owner's request. */
function Keeping({ years, canSet }: AppRouterOutputs['retention']['settings']) {
  const { locale, m } = useLook();
  const { settings: w } = organisationPageWords(locale);
  const old = m.archive.retention;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const { keep, under } = useKeeping<'years'>();
  const sayOf = (period: Period) => (period === 'none' ? old.untilDeleted : archivePhrase(locale, 'years', Number(period)));
  const set = async (to: number | null) => {
    await client.retention.setYears.mutate({ years: to });
    qc.setQueryData(trpc.retention.settings.queryKey(), (was) => was && { ...was, years: to });
    await qc.invalidateQueries(trpc.retention.pathFilter());
  };
  const now = String(years ?? 'none') as Period;
  return (
    <View style={{ gap: 10 }}>
      {canSet ? (
        <PickField label={w.keep} groups={[PERIODS.map((id) => ({ id, words: sayOf(id) }))]} chosen={now} onChoose={(to) => to !== now && keep('years', w.keeping, () => set(to === 'none' ? null : Number(to)), () => set(years))} />
      ) : (
        <Words weight="500">{`${w.keep}: ${sayOf(now)}`}</Words>
      )}
      {under('years')}
      {/* A period is spoken of only once one is chosen: without one, what is chosen says it all. */}
      {years === null ? null : (
        <Words as="note" tone="mute">
          {old.settingsNote}
        </Words>
      )}
    </View>
  );
}

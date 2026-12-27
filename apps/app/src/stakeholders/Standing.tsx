import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Level } from '@almodeer/domain';
import type { StakeholderPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Loading, NotLoaded, Unfolds, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import type { StakeholderRow } from '../registers/data';
import { Said } from './panelParts';
import { lessEngaged } from './view';

type Written = AppRouterOutputs['stakeholders']['assessments']['assessments'][number];

/** How they stand, as a manager wrote it down, and what was written before behind a press. It is never drafted, and only the managers read it. */
export function Standing({ of, edits, w, onAssess }: { of: StakeholderRow; edits: boolean; w: StakeholderPageWords; onAssess: () => void }) {
  const { c } = useLook();
  const [before, setBefore] = useState(false);
  const { assessment: now } = of;
  const list = `earlier-${of.id}`;
  return (
    <View style={{ gap: 14, borderTopWidth: 1, borderColor: c.hair, paddingTop: 18 }}>
      <View>
        <Words as="name" heading={3}>
          {w.person.stand}
        </Words>
        <Words as="note" tone="mute">
          {w.managersOnly}
        </Words>
      </View>
      {now ? <As of={now} less={lessEngaged(of)} w={w} /> : <Words tone="mute">{w.person.standNone}</Words>}
      {edits || now?.earlier ? (
        <Acts>
          {edits ? <Act onPress={onAssess}>{now ? w.person.reassess : w.person.assess}</Act> : null}
          {now?.earlier ? (
            <Act opens={{ id: list, open: before }} onPress={() => setBefore(!before)}>
              {before ? w.person.before.hide : w.person.before.show}
            </Act>
          ) : null}
        </Acts>
      ) : null}
      {now?.earlier ? (
        <Unfolds open={before} id={list}>
          <Before of={of} latest={now.id} w={w} />
        </Unfolds>
      ) : null}
    </View>
  );
}

/** What was written before the one that stands, the newest first, each with who wrote it and when. */
function Before({ of, latest, w }: { of: StakeholderRow; latest: string; w: StakeholderPageWords }) {
  const { c } = useLook();
  const trpc = useTRPC();
  const { data, error, refetch } = useQuery(trpc.stakeholders.assessments.queryOptions({ stakeholderId: of.id }));
  if (!data) return error ? <NotLoaded error={error} onRetry={() => void refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  return (
    <View role="list" aria-label={w.person.before.show}>
      {data.assessments
        .filter((a) => a.id !== latest)
        .map((a) => (
          <View key={a.id} role="listitem" style={{ gap: 14, borderTopWidth: 1, borderColor: c.hair, paddingVertical: 18 }}>
            <As of={a} w={w} />
          </View>
        ))}
    </View>
  );
}

/** What one of them says. */
function As({ of: a, less = false, w }: { of: Written; /** Less involved than the project needs them. */ less?: boolean; w: StakeholderPageWords }) {
  const { m } = useLook();
  const { columns: s, stakeholders } = m.registerPages;
  const level = (l: Level | null) => (l ? m.plans.levels[l] : null);
  return (
    <>
      <Said label={s.attitude}>{stakeholders.attitudes[a.attitude]}</Said>
      {a.engagementNow || a.engagementWanted ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 14 }}>
          <Said label={s.engagementNow}>{level(a.engagementNow)}</Said>
          <Said label={s.engagementWanted}>{level(a.engagementWanted)}</Said>
        </View>
      ) : null}
      {less ? <Words weight="600">{w.person.less}</Words> : null}
      <Said label={s.needs}>{a.needs}</Said>
      <Said label={s.approach}>{a.approach}</Said>
      <Words as="note" tone="mute">
        {w.writtenOf(a.assessedBy, a.assessedOn)}
      </Words>
    </>
  );
}

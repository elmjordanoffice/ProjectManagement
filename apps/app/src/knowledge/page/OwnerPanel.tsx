import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, knowledgePageWords, slipDay } from '@almodeer/i18n';
import { Acts, Choices, Go, Loading, NotLoaded, NotSaved, Panel, useLook, Words } from '../../kit';
import { toChoose } from '../../lib/toChoose';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useGiveOwner } from './useOfferSteps';
import type { Touch } from './ways';

/** Who follows what a lesson warns about. Nobody is chosen for the person who gives it. */
export function OwnerPanel({ of, today, onClose }: { of: Touch; today: string; onClose: () => void }) {
  const { locale } = useLook();
  const words = knowledgePageWords(locale);
  const w = words.owner;
  const { me } = useSession();
  const people = usePeople();
  const give = useGiveOwner(of);
  const [chosen, setChosen] = useState<string | null>(null);
  const ours = toChoose((people.data?.parties ?? []).filter((p) => p.kind === 'internal' || p.kind === 'sponsor').flatMap((p) => p.people));
  const what = (p: (typeof ours)[number]) => (p.email === me.user.email ? (p.roleTitle ? interpolate(w.youAs, { role: p.roleTitle }) : w.you) : p.roleTitle);
  const go = () => {
    const to = ours.find((p) => p.id === chosen);
    if (to) give.mutate({ id: to.id, name: to.name }, { onSuccess: onClose });
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={words.give[of.kind]}
      about={of.title}
      foot={
        <>
          <Acts>
            <Go waiting={give.isPending} notYet={chosen ? null : w.needs} onPress={go}>
              {w.go}
            </Go>
          </Acts>
          {give.error ? <NotSaved error={give.error} /> : null}
        </>
      }
    >
      <Words as="name" record="whole">
        {of.title}
      </Words>
      {of.dueOn ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {interpolate(of.kind === 'risk' ? w.look : w.needed, { date: slipDay({ locale, today }, of.dueOn) })}
        </Words>
      ) : null}
      <View style={{ marginTop: 24, gap: 10 }}>
        {people.data ? (
          ours.length ? (
            <>
              <Words as="note" weight="600">
                {w.who[of.kind]}
              </Words>
              <Choices label={w.who[of.kind]} whole choices={ours.map((p) => ({ id: p.id, words: p.name, note: what(p) }))} chosen={chosen} onChoose={setChosen} />
            </>
          ) : (
            <Words tone="mute">{w.none}</Words>
          )
        ) : people.error ? (
          <NotLoaded error={people.error} onRetry={() => void people.refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: 4 }]} />
        )}
      </View>
    </Panel>
  );
}

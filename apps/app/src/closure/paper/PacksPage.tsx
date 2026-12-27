/**
 * Every closure pack of the project (docs/closure-and-portfolio.md section 3.1), for one that hands over to several parties or
 * has made several: which waits, each with where it stands, and the parties that are owed one. Whoever isn't a manager finds
 * the packs that were sent to them.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { closurePaperWords, interpolate, isolateName, madeWords, packTitle, pluralise, type Locale } from '@almodeer/i18n';
import { Act, BackTo, Band, Brief, Heading, LargeThing, Lines, Loading, NotLoaded, NotSaved, Row, Rows, useInFrame, useLook, Words } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { packLine } from '../packLine';
import { useClosureList, useClosureRefresh } from '../data';
import { usePackRefusal } from '../refusals';
import { packHref, STAGES } from './Given';

type Packs = NonNullable<ReturnType<typeof useClosureList>['data']>;

export function PacksPage() {
  const { locale, m } = useLook();
  const w = closurePaperWords(locale).all;
  const way = { words: m.nav.stages, href: STAGES };
  const back = <BackTo {...way} />;
  useInFrame({ name: w.name, back: way });
  const list = useClosureList();
  if (!list.data) return <Brief name={w.name} back={back} waiting top={list.error ? <NotLoaded error={list.error} onRetry={() => void list.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 3 }]} />} />;
  return <Listed of={list.data} back={back} />;
}

/** The one thing to know first: what waits for an answer, then what waits to be sent. */
function saidOf(locale: Locale, { packs, view }: Packs): string {
  const w = closurePaperWords(locale).all;
  const count = (...states: Packs['packs'][number]['state'][]) => packs.filter((p) => states.includes(p.state)).length;
  const [sent, before, answered] = [count('sent'), count('draft', 'approved'), count('accepted', 'signed', 'returned')];
  if (!packs.length) return view === 'shared' ? w.noneShared : w.none;
  if (sent) return pluralise(locale, w.waits, sent);
  if (before) return pluralise(locale, w.toGive, before);
  return answered ? pluralise(locale, w.answered, answered) : w.cancelled;
}

function Listed({ of, back }: { of: Packs; back: ReactNode }) {
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const words = closurePaperWords(locale);
  const w = words.all;
  const router = useRouter();
  const atPress = useGoOn();
  const client = useTRPCClient();
  const refresh = useClosureRefresh();
  const refused = usePackRefusal();
  const { project } = useSession();
  const prepare = useMutation({
    meta: { saysWhy: true },
    mutationFn: (partyId: string) => client.closurePack.prepare.mutate({ projectId: project!.id, partyId }),
    onMutate: atPress,
    onSuccess: async (made, _party, goOn) => {
      await refresh();
      goOn(() => router.push(packHref(made.id)), madeWords(locale).pack);
    },
  });
  const owed = of.parties.filter((p) => !of.packs.some((x) => x.partyId === p.id));
  return (
    <Brief name={w.name} back={back} top={<LargeThing says={{ lines: [saidOf(locale, of)] }} />}>
      {of.packs.length || owed.length ? (
        <Band ground="quiet">
          {of.packs.length ? (
            <Rows label={w.name}>
              {of.packs.map((p) => (
                <Row
                  key={p.id}
                  // The app's own words, so they are never cut.
                  name={<Words weight="600">{packTitle(locale, { number: p.number, party: p.party })}</Words>}
                  // A phone has no room for the state beside them: it leads what is said of the pack.
                  note={phone ? <Lines of={[<Words key="state" as="note" weight="600">{words.states[p.state]}</Words>, packLine(locale, p)]} /> : packLine(locale, p)}
                  end={phone ? undefined : <Words as="note">{words.states[p.state]}</Words>}
                  open={{ href: packHref(p.id) }}
                  caret
                />
              ))}
            </Rows>
          ) : null}
          {owed.length ? (
            <View style={{ marginTop: of.packs.length ? 36 : 0 }}>
              <Heading>{w.owed}</Heading>
              <Rows label={w.owed}>
                {owed.map((p) => (
                  <Row
                    key={p.id}
                    name={p.name}
                    end={
                      <Act small waiting={prepare.isPending && prepare.variables === p.id} said={interpolate(w.prepareSaid, { party: isolateName(locale, p.name) })} onPress={() => prepare.mutate(p.id)}>
                        {w.prepare}
                      </Act>
                    }
                  />
                ))}
              </Rows>
            </View>
          ) : null}
          {prepare.error ? <NotSaved error={prepare.error} why={refused(prepare.error)} /> : null}
        </Band>
      ) : null}
    </Brief>
  );
}

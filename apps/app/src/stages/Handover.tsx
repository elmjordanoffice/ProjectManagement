import { View } from 'react-native';
import { asLine, interpolate, packTitle, setApart, stagesPageWords, type Locale, type Messages } from '@almodeer/i18n';
import { packLine } from '../closure/packLine';
import { Act, Acts, NotLoaded, NotSaved, Rows, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import type { Settles } from './CheckRow';
import type { Pack, Packs, StagesActs, StagesSeen } from './contract';
import { whyNotDone } from './why';

type Party = Packs['parties'][number];
const latestOf = ({ packs }: Packs, party: Party) => packs.find(({ partyId }) => partyId === party.id);

/** The way to a party's closure pack: its latest one, or the first, made on the press. */
function wayTo(m: Messages, packs: Packs, party: Party, acts: StagesActs, words: string): Settles | null {
  const latest = latestOf(packs, party);
  if (latest) return { words: m.closure.card.open, href: `/report/stages/closure/${latest.id}` };
  return packs.canPrepare ? { words, makes: async () => void (await acts.prepare(party.id)), why: (error) => whyNotDone(m, error, party.name) } : null;
}

/** Where only one party is handed to, its pack is what settles the check, so its way stands at the row's end. */
export function handoverWay(m: Messages, packs: StagesSeen['packs'], acts: StagesActs): Settles | null {
  if (!packs || packs === 'unread' || packs.parties.length !== 1) return null;
  return wayTo(m, packs, packs.parties[0]!, acts, m.closure.card.prepare);
}

const lineOf = (locale: Locale, { closure }: Messages, party: Party, latest: Pack | undefined) =>
  latest ? asLine(packLine(locale, latest)) : interpolate(closure.card.none, { party: locale === 'ar' ? setApart(party.name) : party.name });

/** In "Handover done": a closure pack for each party that is owed a milestone, and where its latest one stands. */
export function Handover({ packs, acts }: { packs: Exclude<StagesSeen['packs'], null>; acts: StagesActs }) {
  const { locale, m } = useLook();
  const { card, list } = m.closure;
  if (packs === 'unread') return <NotLoaded error={null} onRetry={acts.retry} />;
  if (!packs.parties.length)
    return (
      <Words as="note" tone="mute">
        {asLine(card.noParty)}
      </Words>
    );
  const alone = packs.parties.length === 1;
  const said = (words: string, party: string) => interpolate(stagesPageWords(locale).waySaid, { way: words, check: party });
  return (
    <View style={{ marginTop: 2 }}>
      <Rows label={m.closure.title}>
        {packs.parties.map((party) => {
          const latest = latestOf(packs, party);
          const way = alone ? null : wayTo(m, packs, party, acts, interpolate(list.prepareFor, { party: party.name }));
          return (
            <View key={party.id} style={{ paddingVertical: alone ? 0 : 8 }}>
              {latest ? (
                <Words as="note" weight="500" balance>
                  {packTitle(locale, { number: latest.number, party: latest.party })}
                </Words>
              ) : null}
              <Words as="note" tone="mute">
                {lineOf(locale, m, party, latest)}
              </Words>
              {way ? <Way way={way} said={said(way.words, party.name)} /> : null}
            </View>
          );
        })}
      </Rows>
      {packs.packs.length > 1 || !alone ? (
        <Act small href="/report/stages/closure">
          {card.openAll}
        </Act>
      ) : null}
    </View>
  );
}

function Way({ way, said }: { way: Settles; said: string }) {
  const { busy, error, save } = useSaving();
  return (
    <Acts>
      <Act small waiting={busy} {...('href' in way ? { href: way.href, said } : { onPress: () => save(way.makes) })}>
        {way.words}
      </Act>
      {error && 'why' in way ? <NotSaved error={error} why={way.why(error)} /> : null}
    </Acts>
  );
}

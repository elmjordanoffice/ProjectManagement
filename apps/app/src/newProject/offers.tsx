/**
 * What the contract's own words offer for a detail that they don't say plainly (docs/delivery-and-agile.md section 4.2): the app
 * doesn't guess, and the person picks. Each stands in the place of its field while that is empty, and what is picked is the
 * contract's, with its clause, until the person writes something else.
 */
import { View } from 'react-native';
import { formatDate, interpolate, isolateName, pluralise } from '@almodeer/i18n';
import { nameIn } from '../contract/written';
import { Act, Menu, Second, useLanding, useLook, Words } from '../kit';
import { picked, type ContractDetail, type DayKey, type DetailKey } from './form';
import { clauseAt, sourceOfClause } from './kept';
import { useStart } from './start';

/** Where a detail's field is found by the keyboard. */
export const fieldOf = (key: DetailKey) => `detail:${key}`;

function usePick(key: DetailKey) {
  const { form, set } = useStart();
  const land = useLanding();
  return (of: ContractDetail) => {
    set(picked(form, key, of));
    land(fieldOf(key));
  };
}

/** Words of the contract, and the press that puts them in the field. */
function UseIt({ of, onPress }: { of: ContractDetail; onPress: () => void }) {
  const { locale } = useLook();
  const { offer } = useStart().w.details;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, marginBottom: -8 }}>
      <Words as="note" tone="mute" record style={{ flexShrink: 1 }}>
        {of.value}
      </Words>
      <Act small said={interpolate(offer.useSaid, { words: isolateName(locale, of.value) })} onPress={onPress}>
        {offer.use}
      </Act>
    </View>
  );
}

/** The contract's own title, as it stands. */
export function NameOffers() {
  const { kept, form } = useStart();
  const pick = usePick('name');
  const names = kept?.offers.names ?? [];
  if (form.name.trim() || !names.length) return null;
  return (
    <View style={{ marginTop: 2 }}>
      {names.map((of) => (
        <UseIt key={of.value} of={of} onPress={() => pick(of)} />
      ))}
    </View>
  );
}

/** The parties the contract names, to say which of them the client is. */
export function ClientOffers() {
  const { locale } = useLook();
  const { kept, form, w } = useStart();
  const pick = usePick('client');
  const clients = kept?.offers.clients ?? [];
  if (form.client.trim() || !clients.length) return null;
  if (clients.length === 1) return <UseIt of={clients[0]!} onPress={() => pick(clients[0]!)} />;
  const which = pluralise(locale, w.details.offer.which, clients.length);
  return (
    <View role="group" aria-label={which} style={{ marginTop: 10, gap: 8, alignItems: 'flex-start' }}>
      <Words as="note" weight="500">
        {which}
      </Words>
      {clients.map((of) => (
        <Second key={of.value} small onPress={() => pick(of)}>
          {isolateName(locale, of.value)}
        </Second>
      ))}
    </View>
  );
}

/** The contract's own dates, to pick a day from before one is typed: each with the words beside it and its clause. One that can't be is not among them. */
export function DayOffers({ of: key }: { of: DayKey }) {
  const { locale } = useLook();
  const { kept, form, w } = useStart();
  const pick = usePick(key);
  const days = (kept?.days ?? []).filter(({ on }) => (key === 'startsOn' ? !form.finishesOn || on < form.finishesOn : !form.startsOn || on > form.startsOn));
  if (!kept || form[key] || form.typedDays[key]?.trim() || !days.length) return null;
  const { offer, within } = w.details;
  return (
    <Menu
      label={offer.dates}
      button={(way) => (
        <Act small {...way}>
          {offer.from}
        </Act>
      )}
      groups={[
        days.map(({ on, places: [place] }) => {
          const at = clauseAt(kept, place!);
          return { words: formatDate(locale, on, 'long'), note: nameIn(place!) || place!.sentence, end: at.clause ? sourceOfClause(locale, at).label : within, onPress: () => pick({ value: on, ...at }) };
        }),
      ]}
    />
  );
}

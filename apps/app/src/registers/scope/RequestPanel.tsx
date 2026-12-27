import { View } from 'react-native';
import { formatDate, interpolate, isolateName, requestName, scopePageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Answers, Field, Go, NotSaved, Panel, useLook, Words } from '../../kit';
import { DayField } from '../../kit/parts/DayField';
import { PickField } from '../../kit/parts/PickField';
import { parseDay } from '../../lib/dates';
import { httpStatus } from '../../lib/trpc';
import { useSaving } from '../../lib/useSaving';
import type { ChangeItem } from '../../money/data';
import { whyNot } from '../../money/why';
import { useStands } from '../Stands';
import { useCorrection } from '../useCorrection';
import { askedBy } from './asking';
import type { Asker, RequestInput } from './contract';

const NOBODY = 'nobody';
/** What the server keeps of a request's words. */
export const LONGEST = 4000;

interface RequestPanelProps {
  /** The request to change; a new one where there is none. */
  request: ChangeItem | null;
  today: string;
  askers: readonly Asker[];
  /** With the version of the request that the person saw last. */
  onSave: (input: RequestInput, version: number) => Promise<void>;
  onClose: () => void;
}

export interface RequestDraft {
  words: string;
  /** As it is typed. */
  on: string;
  origin: RequestInput['origin'];
  from: string;
}

/** What is written of a request, whether in the box on the page or in the panel. */
export const useRequestForm = (request: ChangeItem | null, today: string) =>
  useCorrection<RequestDraft>('request', request?.id ?? null, request?.version ?? 0, { words: request?.request ?? '', on: request?.receivedOn ?? today, origin: request?.origin ?? 'client', from: request?.from?.id ?? NOBODY });

/** A request with everything that is kept of it: its words, the day it came, and who asked. */
export function RequestPanel({ request, today, askers, onSave, onClose }: RequestPanelProps) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale).ask;
  const c = m.money.changes;
  const form = useRequestForm(request, today);
  const { draft, set, stands: now } = form;
  const { words, on, origin, from: picked } = draft;
  const stands = useStands<RequestDraft>(form, {
    words: { label: c.columns.request, said: now.words },
    on: { label: w.day, said: formatDate(locale, now.on, 'long') },
    origin: { label: w.who, said: c.origins[now.origin] },
    from: { label: w.person, said: request?.from?.name ?? w.nobody },
  });
  const { busy, error, save } = useSaving();
  const day = parseDay(on);
  const ok = !!day && day <= today;
  const text = words.trim();
  const { offered, named, takenOut } = askedBy({ askers, origin, picked: picked === NOBODY ? null : picked, was: request?.from ?? null });
  const parties = [...new Set(offered.map(({ party }) => party))];
  const send = async () => {
    try {
      await onSave({ words: text, receivedOn: day!, origin, fromPersonId: named }, form.version);
      form.done();
    } catch (why) {
      if (request && httpStatus(why) === 409) form.refused();
      throw why;
    }
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={request ? w.words : origin === 'client' ? w.title : w.ours}
      about={request ? requestName(locale, request.label) : undefined}
      foot={
        <>
          {error ? <NotSaved error={error} why={stands.why ?? whyNot(m, error)} /> : null}
          <Go wide waiting={busy} notYet={!text ? w.missing : ok ? null : w.dayMissing} onPress={() => save(send)}>
            {request ? w.wordsSave : w.record}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        {request ? null : (
          <View>
            <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
              {w.who}
            </Words>
            <Answers
              label={w.who}
              answers={[
                { id: 'client', words: c.origins.client },
                { id: 'our_side', words: c.origins.our_side },
              ]}
              chosen={origin}
              onAnswer={(id) => set({ origin: id })}
            />
          </View>
        )}
        <View>
          <Field label={c.columns.request} kind="lines" placeholder={w.placeholder} value={words} onChange={(next) => set({ words: next.slice(0, LONGEST) })} help={stands.help('words')} />
          {stands.under('words', true)}
        </View>
        <View>
          <DayField label={w.day} value={on} onChange={(next) => set({ on: next })} />
          {stands.under('on')}
        </View>
        <View>
          <PickField
            label={w.person}
            chosen={named ?? NOBODY}
            onChoose={(id) => set({ from: id })}
            help={takenOut ? interpolate(w.takenOut, { name: isolateName(locale, takenOut.name) }) : undefined}
            groups={[[{ id: NOBODY, words: w.nobody }], ...parties.map((party) => offered.filter((one) => one.party === party).map(({ id, name }) => ({ id, words: name, record: true })))]}
          />
          {stands.under('from')}
        </View>
      </View>
    </Panel>
  );
}

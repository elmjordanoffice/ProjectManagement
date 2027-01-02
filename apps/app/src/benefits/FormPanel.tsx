import { View } from 'react-native';
import { ENTRY_LIMITS, SHARINGS, type Sharing } from '@almodeer/domain';
import { benefitPageWords, formatDate } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Answers, Field, Go, Panel, useLook, Words } from '../kit';
import { DayField } from '../kit/parts/DayField';
import { PickField } from '../kit/parts/PickField';
import { dayOrNone } from '../lib/dates';
import { useSaving } from '../lib/useSaving';
import type { Entry } from '../registers/data';
import { useWrittenOver } from '../registers/Stands';
import type { Answerer, BenefitInput } from './contract';
import { NotDone } from './NotDone';

const NOBODY = 'nobody';

export interface FormPanelProps {
  /** The benefit whose words change; a new one where there is none. */
  entry: Entry | null;
  answerers: readonly Answerer[];
  /** Over this version of it. */
  onSave: (input: BenefitInput, version: number) => Promise<void>;
  onClose: (taken?: boolean) => void;
}

/** What is written in the panel. The day stays as it was typed; what is sent is the day it says. */
interface Written {
  title: string;
  measure: string;
  starting: string;
  target: string;
  by: string;
  owner: string;
  description: string;
  sharing: Sharing;
}

const wordsIn = (entry: Entry | null, key: string): string => {
  const value = (entry?.fields as Record<string, unknown> | undefined)?.[key];
  return typeof value === 'string' ? value : '';
};
const orNull = (words: string) => words.trim() || null;

/** A benefit in a person's words: what gets better, by how much and by when, and who answers for it. How it is measured is set on its own page. */
export function FormPanel({ entry, answerers, onSave, onClose }: FormPanelProps) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).form;
  const now: Written = {
    title: entry?.title ?? '',
    measure: wordsIn(entry, 'measure'),
    starting: wordsIn(entry, 'startingValue'),
    target: wordsIn(entry, 'target'),
    by: wordsIn(entry, 'targetDate'),
    owner: entry?.owner?.id ?? NOBODY,
    description: entry?.description ?? '',
    sharing: entry?.sharing ?? 'internal',
  };
  const form = useWrittenOver<Written>('benefit', entry?.id ?? null, entry?.version ?? 0, now, {
    title: { label: w.title, said: now.title },
    measure: { label: w.measure, said: now.measure || null },
    starting: { label: w.starting, said: now.starting || null },
    target: { label: w.target, said: now.target || null },
    by: { label: w.by, said: now.by ? formatDate(locale, now.by) : null },
    owner: { label: w.owner, said: entry?.owner?.name ?? w.nobody },
    description: { label: w.description, said: now.description || null },
    sharing: { label: w.sharing, said: now.sharing === 'internal' ? w.inside : w.outside },
  });
  const { draft, set } = form;
  const { busy, error, save } = useSaving();
  const day = dayOrNone(draft.by);
  const badDay = day === undefined;
  // Whoever answers for it now can stay, though they left the team that is offered.
  const offered = entry?.owner && !answerers.some(({ id }) => id === entry.owner!.id) ? [{ id: entry.owner.id, name: entry.owner.name, party: '' }, ...answerers] : answerers;
  const parties = [...new Set(offered.map(({ party }) => party))];
  const field = (key: 'title' | 'measure' | 'starting' | 'target' | 'description', most: number, more: { help?: string; lines?: boolean } = {}) => {
    const help = form.help(key) ?? more.help;
    return (
      <View>
        <Field label={w[key]} value={draft[key]} onChange={(words) => set({ [key]: words.slice(0, most) })} {...(help ? { help } : {})} {...(more.lines ? { kind: 'lines' as const } : {})} />
        {form.under(key, true)}
      </View>
    );
  };
  const keep = async () => {
    const { title, description, measure, starting, target, owner, sharing } = draft;
    try {
      await onSave(
        { title: title.trim(), description: orNull(description), measure: orNull(measure), startingValue: orNull(starting), target: orNull(target), targetDate: day ?? null, ownerId: owner === NOBODY ? null : owner, sharing },
        form.version,
      );
      form.done();
    } catch (refused) {
      form.failed(refused);
      throw refused;
    }
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={entry ? w.change : w.add}
      about={entry?.title}
      foot={
        <>
          {error ? <NotDone error={error} why={form.why} /> : null}
          <Go wide waiting={busy} notYet={!draft.title.trim() ? w.missing : badDay ? w.badDay : null} onPress={() => save(keep)}>
            {entry ? w.keep : w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        {field('title', ENTRY_LIMITS.title, { help: w.titleHelp, lines: true })}
        {field('measure', ENTRY_LIMITS.text, { lines: true })}
        {field('starting', ENTRY_LIMITS.label)}
        {field('target', ENTRY_LIMITS.label, { help: w.targetHelp })}
        <View>
          <DayField label={w.by} value={draft.by} onChange={(by) => set({ by })} error={badDay ? w.badDay : null} />
          {form.under('by')}
        </View>
        <View>
          <PickField
            label={w.owner}
            chosen={draft.owner}
            onChoose={(owner) => set({ owner })}
            groups={[[{ id: NOBODY, words: w.nobody }], ...parties.map((party) => offered.filter((one) => one.party === party).map(({ id, name }) => ({ id, words: name, record: true })))]}
          />
          {form.under('owner')}
        </View>
        {field('description', ENTRY_LIMITS.description, { lines: true })}
        <View>
          <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
            {w.sharing}
          </Words>
          <Answers label={w.sharing} answers={SHARINGS.map((id) => ({ id, words: id === 'internal' ? w.inside : w.outside }))} chosen={draft.sharing} onAnswer={(sharing) => set({ sharing })} />
          {form.under('sharing')}
        </View>
      </View>
    </Panel>
  );
}

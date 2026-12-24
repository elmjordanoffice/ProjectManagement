import { View } from 'react-native';
import { scopeCount, scopePageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Field, Go, Panel, useLook, Words } from '../../kit';
import { useSaving } from '../../lib/useSaving';
import { Refused } from '../Refused';
import type { Back, ScopeActs, ScopeDeliverable } from './contract';
import { Ticks } from './Ticks';

interface ExcusePanelProps {
  /** The ones that need no criteria, or the one that was accepted with a check open. */
  kind: 'criteria' | 'openChecks';
  of: readonly ScopeDeliverable[];
  acts: Pick<ScopeActs, 'excuse'>;
  onClose: () => void;
  onDone: (words: string, back: Back) => void;
}

/** Someone says that something the page asks about is fine as it is, and why. The reason is kept with their name. */
export function ExcusePanel({ kind, of, acts, onClose, onDone }: ExcusePanelProps) {
  const { locale } = useLook();
  const w = scopePageWords(locale).excuse;
  const several = kind === 'criteria';
  const form = useForm('excuse', several ? kind : `${kind} ${of[0]!.id}`, { chosen: several && of.length > 1 ? [] : of.map(({ id }) => id), why: '' });
  const { why } = form.written;
  // One that was given its criteria meanwhile isn't asked about any more.
  const chosen = form.written.chosen.filter((id) => of.some((one) => one.id === id));
  const { busy, error, save } = useSaving();
  const ready = chosen.length > 0 && why.trim() !== '';
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={several ? w.title : of[0]!.name}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go
            wide
            waiting={busy}
            notYet={ready ? null : several ? w.missing : w.whyMissing}
            onPress={() =>
              save(async () => {
                const back = await acts.excuse(
                  kind,
                  of.filter(({ id }) => chosen.includes(id)),
                  why.trim(),
                );
                form.letGo();
                onDone(several ? scopeCount(locale, w.done, chosen.length) : w.openDone, back);
              })
            }
          >
            {w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {several ? <Words tone="mute">{w.body}</Words> : null}
        {several ? <Ticks label={w.which} of={of.map(({ id, name }) => ({ id, words: name }))} chosen={chosen} onChange={(ids) => form.set({ chosen: ids })} /> : null}
        <Brought of={form} />
        <Field label={several ? w.why : w.openWhy} kind="lines" value={why} onChange={(words) => form.set({ why: words.slice(0, 500) })} />
      </View>
    </Panel>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { joinList, type RiskPageWords } from '@almodeer/i18n';
import { Act, Acts, Field, Second, useLook, useTell, Words } from '../../kit';
import type { Entry, Proposal } from '../data';
import { entryChangeLines } from '../words';
import { ByDeputy, Failed, InWordsOf, Part } from './Part';
import type { EntryChanges, LogPage } from './useLog';

/** What Deputy or a rule proposes to change on this entry. A change is never made before a person makes it here. */
export function Proposed({ page, e, w, changes }: { page: LogPage; e: Entry; w: RiskPageWords; changes: EntryChanges }) {
  const all = page.proposals.filter((p) => p.subjectId === e.id);
  if (!all.length || !page.edits) return null;
  return (
    <Part title={w.changesOf(all.length)}>
      <View style={{ gap: 28 }}>
        {all.map((p) => (
          <One key={p.id} page={page} e={e} p={p} w={w} changes={changes} />
        ))}
      </View>
    </Part>
  );
}

function One({ page, e, p, w, changes }: { page: LogPage; e: Entry; p: Proposal; w: RiskPageWords; changes: EntryChanges }) {
  const { m, locale } = useLook();
  const tell = useTell();
  const [why, setWhy] = useState('');
  const { apply, leave } = changes;
  const aside = p.action === 'set_aside';
  const names = new Map(page.parties.flatMap((x) => [[x.id, x.name] as const, ...x.people.map((one) => [one.id, one.name] as const)]));
  const lines = aside ? [] : entryChangeLines({ m, locale }, e, p.changes ?? {}, names);
  const failed = apply.variables?.id === p.id ? apply.error : leave.variables?.id === p.id ? leave.error : null;
  /** Each of several changes has the same two answers, so what is heard says which one it answers. */
  const said = (answer: string) => (lines.length ? `${answer}: ${joinList(locale, lines.map((l) => l.label))}` : undefined);
  const stale = p.outOfDate || (apply.data?.outcome === 'stale' && apply.variables?.id === p.id);
  const make = () => {
    if (!apply.isPending) apply.mutate({ id: p.id, reason: aside ? why.trim() || null : null }, { onSuccess: ({ outcome }) => outcome === 'applied' && tell(aside ? w.asideDone : w.change.applied) });
  };
  return (
    <View style={{ maxWidth: 640 }}>
      {p.reason ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          {p.origin === 'deputy' ? <ByDeputy /> : null}
          <Words record="whole" style={{ flexShrink: 1 }}>
            {p.reason}
          </Words>
        </View>
      ) : null}
      <InWordsOf who={p.origin} byHand={page.byHand} drafts={false} />
      {lines.map((l) => (
        <View key={l.key} style={{ marginTop: 12 }}>
          <Words as="note" tone="mute">
            {l.label}
          </Words>
          <Words>
            <Words tone="mute" style={{ textDecorationLine: 'line-through' }}>
              {l.now}
            </Words>
            {'  '}
            <Words weight="600">{l.proposed}</Words>
          </Words>
        </View>
      ))}
      {aside && !stale ? (
        <View style={{ marginTop: 12 }}>
          <Field label={w.asidePanel.reason} value={why} onChange={setWhy} />
        </View>
      ) : null}
      {stale ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.change.stale}
        </Words>
      ) : null}
      <View style={{ marginTop: 14 }}>
        <Acts>
          {stale ? null : (
            <Second onPress={make} waiting={apply.isPending} said={said(aside ? w.change.aside : w.change.apply)}>
              {aside ? w.change.aside : w.change.apply}
            </Second>
          )}
          <Act said={said(w.change.not)} onPress={() => !leave.isPending && leave.mutate({ id: p.id }, { onSuccess: () => tell(w.change.left) })}>{w.change.not}</Act>
        </Acts>
      </View>
      <Failed error={failed} w={w} />
    </View>
  );
}

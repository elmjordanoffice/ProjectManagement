import { View } from 'react-native';
import { isolateName, pluralise, scopePageWords } from '@almodeer/i18n';
import { Act, Acts, Go, Panel, Rows, Second, useLook, useTell, Words } from '../../kit';
import { useSaving } from '../../lib/useSaving';
import type { Check } from '../data';
import { Refused } from '../Refused';
import type { ScopeActs } from './contract';

/** The checks somebody drafted, each confirmed or set aside. Until one is confirmed it counts nowhere. */
export function DraftsPanel({ drafts, acts, onClose, onDone }: { drafts: readonly Check[]; acts: Pick<ScopeActs, 'confirmDrafts' | 'setAsideDraft'>; onClose: () => void; onDone: (words: string) => void }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).drafts;
  const { busy, error, save } = useSaving();
  const tell = useTell();
  const confirmed = (some: readonly Check[]) => async () => {
    await acts.confirmDrafts(some);
    const said = pluralise(locale, w.confirmed, some.length);
    if (some.length === drafts.length) onDone(said);
    else tell(said);
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={pluralise(locale, w.title, drafts.length)}
      foot={
        <>
          {error ? <Refused error={error} /> : null}
          <Go wide waiting={busy} onPress={() => save(confirmed(drafts))}>
            {pluralise(locale, w.all, drafts.length)}
          </Go>
        </>
      }
    >
      <Rows label={pluralise(locale, w.title, drafts.length)}>
        {drafts.map((draft) => (
          <View key={draft.id} style={{ paddingVertical: 14, gap: 8 }}>
            <Words weight="500">{draft.check}</Words>
            <Words as="note" tone="mute">
              {`${isolateName(locale, draft.subject)} · ${draft.origin === 'deputy' ? w.from.deputy : w.from.code}`}
            </Words>
            {drafts.length > 1 ? (
              <Acts>
                <Second waiting={busy} onPress={() => save(confirmed([draft]))}>
                  {pluralise(locale, w.all, 1)}
                </Second>
                <Act waiting={busy} onPress={() => save(async () => (await acts.setAsideDraft(draft), tell(w.asideDone)))}>
                  {w.setAside}
                </Act>
              </Acts>
            ) : (
              <Act
                small
                waiting={busy}
                onPress={() =>
                  save(async () => {
                    await acts.setAsideDraft(draft);
                    onDone(w.asideDone);
                  })
                }
              >
                {w.setAside}
              </Act>
            )}
          </View>
        ))}
      </Rows>
    </Panel>
  );
}

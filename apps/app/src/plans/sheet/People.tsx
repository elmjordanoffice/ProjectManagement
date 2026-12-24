/** Who leads and decides, each organisation's people together. */
import { View } from 'react-native';
import type { TableRow, TableSection } from '@almodeer/domain';
import { isolateName } from '@almodeer/i18n';
import { Noted, useLook, Words } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { unbroken } from '../../kit/sheet';
import { Unwritten } from './Lines';
import { useSectionNotes } from './onSheet';

/** The least a column of names takes. */
const COLUMN = 160;

export function PeoplePart({ value }: { value: TableSection }) {
  const { layout, locale, scale } = useLook();
  const { words: room } = useSheet();
  const { rest } = useSectionNotes(['people'], []);
  const by = new Map<string, TableRow[]>();
  for (const row of value.rows) by.set(row.cells.organisation ?? '', [...(by.get(row.cells.organisation ?? '') ?? []), row]);
  if (!by.size) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  const across = layout === 'phone' ? 1 : Math.min(3, by.size, Math.max(1, Math.floor((room + 24) / (COLUMN * scale + 24))));
  const wide = across === 1 ? undefined : (room - 24 * (across - 1)) / across;
  // A person's work and their role on the project are two parts of one line.
  const role = (words: string) => unbroken(words).split(' · ').map((part, i) => isolateName(locale, i && /^[A-Z][a-z]/.test(part) ? part.charAt(0).toLowerCase() + part.slice(1) : part)).join(locale === 'ar' ? '، ' : ', ');
  return (
    <Noted notes={rest}>
      <View style={{ flexDirection: across === 1 ? 'column' : 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 20 }}>
        {[...by].map(([organisation, people]) => (
          <View key={organisation} style={{ width: wide }}>
            {organisation ? (
              <Words as="note" tone="mute" record="whole" style={{ marginBottom: 8 }}>
                {organisation}
              </Words>
            ) : null}
            <View role="list" style={{ rowGap: 10 }}>
              {people.map((p) => (
                <View key={p.id} role="listitem">
                  <Words weight="600" record="whole" balance={false}>
                    {p.cells.name ?? ''}
                  </Words>
                  {p.cells.role ? <Words as="note">{role(p.cells.role)}</Words> : null}
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Noted>
  );
}

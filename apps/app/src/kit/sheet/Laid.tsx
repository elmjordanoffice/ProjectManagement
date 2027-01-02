import type { ReactNode } from 'react';
import { View } from 'react-native';
import { brand, corners } from '@almodeer/tokens';
import { apiUrl } from '../../lib/config';
import { useLook } from '../look';
import { useSheet } from '../Paper';
import { Picture } from '../Picture';
import { useGrowth } from '../useGrowth';
import { Words, type WordsProps } from '../Words';

/** A part of a document as the server lays it out: the same words that its Word and PDF files hold (`ExportDoc`). */
export type LaidBlock =
  | { type: 'paragraph'; text: string; sources: string | null }
  | { type: 'list'; items: { text: string; sources: string | null }[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'note'; text: string }
  | { type: 'fields'; rows: { label: string; value: string }[] }
  | { type: 'signatures'; parties: { heading: string; lines: string[] }[] }
  | { type: 'visual'; alt: string }
  | { type: 'figures'; rows: { label: string; value: string; note: string | null }[] };

/** What a person wrote or a contract says, in its own letters and direction whatever the document's language is. */
const Said = (props: Omit<WordsProps, 'record' | 'balance'>) => <Words record="whole" balance={false} {...props} />;

/**
 * Whose document it is and which project it is about, over its title: with the organisation's logo on every paper that leaves,
 * and on the sheet that is approved before it does. The server gives the logo with the paper (`delivery/letterhead.ts`).
 */
export function Letterhead({ from, project, logo }: { from: string; project: string; logo?: { uri: string; width: number; height: number } | null | undefined }) {
  const { layout, appearance } = useLook();
  // A logo at least twice as wide as it is tall is written out, and says the name itself.
  const written = !!logo && logo.width >= logo.height * 2;
  const size = logo ? Math.min(32 / logo.height, 160 / logo.width, 1) : 1;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 2, marginBottom: layout === 'phone' ? 24 : 36 }}>
      <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
        {logo ? (
          // A logo is drawn for white. On a white sheet the box round it isn't seen, so the logo starts where the words do; on a dark one the box does.
          <View style={{ padding: 4, margin: -4, marginStart: appearance === 'dark' ? 0 : -4, borderRadius: corners.field, backgroundColor: brand.white }}>
            <Picture said={written ? from : null} source={{ uri: logo.uri.startsWith('/') ? `${apiUrl()}${logo.uri}` : logo.uri }} style={{ width: Math.round(logo.width * size), height: Math.round(logo.height * size) }} />
          </View>
        ) : null}
        {written ? null : (
          <Words as="note" weight="600" record style={{ flexShrink: 1 }}>
            {from}
          </Words>
        )}
      </View>
      <Words as="note" tone="mute" record style={{ flexShrink: 1 }}>
        {project}
      </Words>
    </View>
  );
}

/** The line a document opens with: what it asks of its reader, or the one thing they must know. */
export function SheetLead({ children }: { children: string }) {
  const { layout } = useLook();
  return (
    <Words as="title" weight="600" balance style={{ marginTop: layout === 'phone' ? 16 : 20 }}>
      {children}
    </Words>
  );
}

/** Who prepared or approved it and when, under a line at the end of the sheet. */
export function SheetFoot({ children, by }: { children: string; by: string }) {
  const { c, layout } = useLook();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 2, marginTop: layout === 'phone' ? 32 : 48, paddingTop: 14, borderTopWidth: 1, borderColor: c.hair }}>
      <Words as="small" tone="mute">
        {children}
      </Words>
      <Words as="small" tone="mute">
        {by}
      </Words>
    </View>
  );
}

/** A named part: its heading, and what stands under it. */
export function LaidPart({ heading, blocks }: { heading: string; blocks: readonly LaidBlock[] }) {
  const { title, words } = useSheet();
  const grows = useGrowth(words, [{ words: heading, as: 'name' }]);
  return (
    <View style={{ rowGap: 10 }}>
      {heading ? (
        <Words as="name" heading={title === 1 ? 2 : 3} landing grows={grows}>
          {heading}
        </Words>
      ) : null}
      {blocks.map((block, i) => (
        <Laid key={i} of={block} />
      ))}
    </View>
  );
}

const Sources = ({ children }: { children: string | null }) =>
  children ? (
    <Said as="small" tone="mute">
      {children}
    </Said>
  ) : null;

function Laid({ of }: { of: LaidBlock }): ReactNode {
  const { c, scale } = useLook();
  const sheet = useSheet();
  // Two columns stand beside each other while the second still has room for a sum and its words.
  const across = sheet.words >= 420 * scale;
  switch (of.type) {
    case 'paragraph':
      return (
        <View>
          <Said>{of.text}</Said>
          <Sources>{of.sources}</Sources>
        </View>
      );
    case 'note':
    case 'visual':
      return (
        <Said as="note" tone="mute">
          {of.type === 'note' ? of.text : of.alt}
        </Said>
      );
    case 'list':
      return (
        <View role="list" style={{ rowGap: 6 }}>
          {of.items.map((item, i) => (
            <View key={i} role="listitem" style={{ flexDirection: 'row', columnGap: 10 }}>
              <Words hidden tone="mute">
                •
              </Words>
              <View style={{ flex: 1 }}>
                <Said>{item.text}</Said>
                <Sources>{item.sources}</Sources>
              </View>
            </View>
          ))}
        </View>
      );
    case 'fields':
    case 'figures':
      return (
        <View>
          {of.rows.map((row, i) => (
            <View key={`${row.label}-${i}`} style={{ flexDirection: across ? 'row' : 'column', alignItems: across ? 'baseline' : 'stretch', columnGap: 24, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
              <Words as="note" tone="mute" style={across ? { flexGrow: 2, flexShrink: 1, flexBasis: 0 } : undefined}>
                {row.label}
              </Words>
              <View style={across ? { flexGrow: 5, flexShrink: 1, flexBasis: 0 } : undefined}>
                <Said>{row.value}</Said>
                {'note' in row ? <Sources>{row.note}</Sources> : null}
              </View>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View role="table">
          {[of.header, ...of.rows].map((row, i) => (
            <View key={i} role="row" style={{ flexDirection: 'row', columnGap: 16, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
              {row.map((cell, j) => (
                <View key={j} role={i ? 'cell' : 'columnheader'} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 }}>
                  <Said as="note" weight={i ? '400' : '600'}>
                    {cell}
                  </Said>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    case 'signatures':
      return (
        <View style={{ flexDirection: across ? 'row' : 'column', columnGap: 32, rowGap: 28, marginTop: 6 }}>
          {of.parties.map((party) => (
            <View key={party.heading} style={{ flexGrow: 1, flexShrink: 1, flexBasis: across ? 0 : undefined, maxWidth: across ? 300 * scale : undefined }}>
              <Words weight="600">{party.heading}</Words>
              {party.lines.map((line) => (
                <Words key={line} as="note" tone="mute" style={{ paddingTop: 24, paddingBottom: 6, borderBottomWidth: 1, borderColor: c.planned }}>
                  {line}
                </Words>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

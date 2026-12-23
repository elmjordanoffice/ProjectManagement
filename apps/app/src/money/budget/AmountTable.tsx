import type { ReactNode } from 'react';
import { View } from 'react-native';
import { isolate } from '@almodeer/i18n';
import { useLook, Words, type Tone } from '../../kit';
import { Gauge, useWidths } from '../../kit/parts/Gauge';
import { Target } from '../../kit/Target';
import { web } from '../../ui/web';

/** Between two columns of amounts. */
const APART = 36;

export interface AmountCell {
  /** The figure as it is written. */
  words: string;
  /** Red only for a sum past its budget; quiet for nothing. */
  tone?: Tone;
}

export interface AmountRow {
  id: string;
  /** A name somebody typed; the app's own words come as a node. */
  name: string | ReactNode;
  cells: readonly AmountCell[];
  onOpen?: () => void;
  landing?: string;
  /** The row that adds the others up. */
  total?: boolean;
}

/** A few columns of amounts, each as wide as its widest figure, with units under units in both languages. */
export function AmountTable({ label, first, heads, rows }: { label: string; /** What the first column holds. */ first: string; heads: readonly string[]; rows: readonly AmountRow[] }) {
  const { c } = useLook();
  const figure = ({ words, tone }: AmountCell, total = false) => (
    <Words as="note" weight={total || tone === 'lateInk' ? '600' : '400'} tone={tone} figures piece>
      {isolate(words)}
    </Words>
  );
  const head = (words: string) => (
    <Words as="small" weight="500" tone="mute" piece>
      {words}
    </Words>
  );
  const all = [...heads.map(head), ...rows.flatMap((row) => row.cells.map((cell) => figure(cell, row.total)))];
  const { widths, measure } = useWidths(all.length);
  const wide = heads.map((_, i) => Math.ceil((widths ?? []).reduce((most, width, at) => (at % heads.length === i ? Math.max(most, width) : most), 0)) + 1);
  const cell = (i: number) => ({ width: wide[i]! + APART, alignItems: 'flex-end', direction: 'ltr', justifyContent: 'center' }) as const;
  return (
    <View role="table" aria-label={label} style={{ alignSelf: 'stretch', opacity: widths ? 1 : 0 }}>
      <Gauge measure={measure} of={all} />
      <View role="row" style={{ flexDirection: 'row', paddingBottom: 12 }}>
        <View role="columnheader" style={{ flex: 1, minWidth: 0 }}>
          {head(first)}
        </View>
        {heads.map((words, i) => (
          <View key={words} role="columnheader" style={cell(i)}>
            {head(words)}
          </View>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.id} role="row" style={{ flexDirection: 'row', alignItems: 'stretch', borderTopWidth: 1, borderColor: c.hair }}>
          <View role="rowheader" style={{ flex: 1, minWidth: 0 }}>
            <RowName {...row} />
          </View>
          {row.cells.map((one, i) => (
            <View key={i} role="cell" style={[cell(i), { justifyContent: 'flex-start', paddingVertical: 13 }]}>
              {figure(one, row.total)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function RowName({ name, onOpen, total }: AmountRow) {
  const words = (line: boolean) => (
    <Words record={typeof name === 'string' && !total} tight weight="600" style={line ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : undefined}>
      {name}
    </Words>
  );
  if (!onOpen) return <View style={{ paddingVertical: 12 }}>{words(false)}</View>;
  return (
    <Target to={{ onPress: onOpen }} ring="inside" style={{ paddingVertical: 12, minHeight: 44 }}>
      {({ hovered }) => words(hovered)}
    </Target>
  );
}

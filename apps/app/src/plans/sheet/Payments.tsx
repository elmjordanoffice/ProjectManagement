/** How a fee is paid: one bar cut into its shares, or a row for each where their words are too long to stand under them. */
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { shareLength, shares as cut, sharesFit } from '@almodeer/charts';
import type { TableSection } from '@almodeer/domain';
import { interpolate, isolateName, ofHundred, planPageWords } from '@almodeer/i18n';
import { typeStyles } from '@almodeer/tokens';
import { Drawing, Shapes } from '../../drawings';
import { Noted, useLook, Words } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { useMargin } from '../../kit/sheet';
import { sharesOf, type Share } from '../handed';
import { CitesBeside, CitesList, useAfter } from './Cites';
import { useWidest } from './Dates';
import { Unwritten } from './Lines';
import { useOnSheet, useSectionNotes } from './onSheet';

const NOTE = typeStyles.note.en.desktop[0];
/** Under this width, in the reader's own size of text, each share has a row. */
const BAR = 520;

/** "Paid within 45 days" after a colon goes on in the same sentence. */
const goesOn = (text: string) => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);

export function PaymentsPart({ value }: { value: TableSection }) {
  const { letters, locale, scale } = useLook();
  const { spot } = useOnSheet();
  const { words: room } = useSheet();
  const after = useAfter();
  const margin = useMargin();
  const { shares, rest } = sharesOf(value.rows);
  const notes = useSectionNotes(['payments'], rest.map((r) => r.id));
  const line = letters('body').lineHeight;
  if (!value.rows.length) {
    return (
      <Noted notes={notes.rest}>
        <Unwritten />
      </Noted>
    );
  }
  const refs = value.rows.filter((r) => shares.some((s) => s.id === r.id)).flatMap((r) => r.refs);
  const facts = shares.map((s) => ({ key: s.id, percent: s.percent, words: s.words }));
  const bar = shares.length > 0 && room / scale >= BAR && sharesFit(facts, room, NOTE, scale);
  return (
    <Noted notes={notes.rest}>
      {shares.length ? (
        <Noted>
          {bar ? <Bar of={shares} /> : <Rows of={shares} />}
          <CitesBeside refs={refs} line={line} />
        </Noted>
      ) : null}
      {rest.map((row, i) => (
        <Noted key={row.id} ref={spot(`entry:${row.id}`)} notes={notes.of(row.id).map((n) => ({ at: line / 2, ...n }))} style={{ marginTop: i || shares.length ? (i ? 6 : 14) : 0 }}>
          <Words>
            {row.cells.share?.trim() ? interpolate(planPageWords(locale).sheet.counted, { what: isolateName(locale, row.cells.trigger ?? ''), when: isolateName(locale, goesOn(row.cells.share.trim())) }) : (row.cells.trigger ?? '')}
            {after([...(i === 0 ? refs : []), ...row.refs])}
          </Words>
          <CitesBeside refs={row.refs} line={line} />
        </Noted>
      ))}
      {rest.length || margin ? null : (
        <View style={{ marginTop: 10 }}>
          <CitesList refs={refs} across />
        </View>
      )}
    </Noted>
  );
}

const said = (locale: 'en' | 'ar', of: readonly Share[]) => of.map((s) => `${ofHundred(locale, s.percent)} ${s.words}`).join(locale === 'ar' ? '، ' : ', ');

function Bar({ of }: { of: readonly Share[] }) {
  const { letters, locale, scale } = useLook();
  const line = letters('note').lineHeight;
  return (
    <Drawing
      said={said(locale, of)}
      draw={({ width, sizeOf }) => {
        const drawn = cut(of.map((s) => ({ key: s.id, percent: s.percent, words: s.words })), width, scale);
        const tall = Math.max(line * 2, ...of.map((s) => sizeOf(s.id)?.height ?? 0));
        return {
          height: drawn.height + 10 + tall,
          over: <Shapes of={drawn.over} />,
          labels: drawn.cells.map(({ key, s, w, ends }, i) => ({
            key,
            s,
            y: drawn.height + 10,
            w,
            a: ends ? ('end' as const) : ('start' as const),
            silent: true,
            words: (
              <View>
                <Words as="note" weight="600" figures align={ends ? 'end' : 'start'}>
                  {ofHundred(locale, of[i]!.percent)}
                </Words>
                <Words as="note" align={ends ? 'end' : 'start'} balance={false}>
                  {of[i]!.words}
                </Words>
              </View>
            ),
          })),
        };
      }}
    />
  );
}

function Rows({ of }: { of: readonly Share[] }) {
  const { c, locale, rtl, scale } = useLook();
  const { words: room } = useSheet();
  const percents = useWidest();
  const largest = Math.max(...of.map((s) => s.percent));
  // With large letters the length has a line of its own.
  const under = scale >= 1.5;
  const long = under ? room : Math.min(112 * scale, room * 0.3);
  return (
    <View role="list">
      {of.map((s, i) => (
        <View key={s.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingTop: i ? 9 : 0, paddingBottom: 9, rowGap: 8 }}>
          <View style={{ flexDirection: 'row', columnGap: 16, alignItems: 'center' }}>
            <View style={{ minWidth: percents.width || undefined, alignSelf: 'flex-start' }}>
              <View onLayout={percents.measure} style={{ alignSelf: 'flex-start' }}>
                <Words weight="600" figures>
                  {ofHundred(locale, s.percent)}
                </Words>
              </View>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Words balance={false}>{s.words}</Words>
            </View>
            {under ? null : <Length percent={s.percent} largest={largest} width={long} turned={rtl} />}
          </View>
          {under ? <Length percent={s.percent} largest={largest} width={long} turned={!rtl} /> : null}
        </View>
      ))}
    </View>
  );
}

/** It ends at the row's end. With a line of its own it starts at the start, so it is turned over. */
function Length({ percent, largest, width, turned }: { percent: number; largest: number; width: number; turned: boolean }) {
  return (
    <View aria-hidden style={[{ width, height: 10 }, turned ? { transform: [{ scaleX: -1 }] } : null]}>
      <Svg width={width} height={10}>
        <Shapes of={shareLength(percent, largest, width)} />
      </Svg>
    </View>
  );
}

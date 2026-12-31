import { interpolate, type CommitmentPageWords, type WaitWords } from '@almodeer/i18n';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { BackTo, Drop, Filter, FootBar, Menu, Showing, Tool, useInFrame, useLook, useTell, Words, Workbench } from '../../kit';
import { DotsThreeIcon, FunnelSimpleIcon } from '../../ui/icons';
import { Listing } from './Listing';
import { countOf, isShown, SHOWN, type Piece, type Shown } from './view';

export interface AllCommitmentsProps {
  w: CommitmentPageWords;
  t: WaitWords;
  /** Where the two lists are. */
  home: string;
  all: readonly Piece[];
  /** Over the table, that the person asked for isn't here. */
  gone?: string | null;
  show: Shown;
  onShow: (show: Shown) => void;
  /** What the filters leave, how many of them are on, and what they are. */
  filtered: { rows: readonly Piece[]; on: number; names: readonly string[]; open: boolean; onOpen: () => void; onClear: () => void };
  onOpen: (id: string) => void;
  fromToday: string;
  onExport: () => void;
  /** The spreadsheet has been on its way for a while. */
  exporting: boolean;
  exportFailed: string | null;
  /** The weeks' count of what is at risk, for the managers. */
  onTrend: (() => void) | null;
  children?: ReactNode;
}

/** The page's name and the way back to the two lists, which it has before anything of it is read. */
export function useAllHead(t: WaitWords, home: string) {
  const back = { words: t.title, href: home };
  useInFrame({ name: t.all, back });
  return { name: t.all, back: <BackTo {...back} /> };
}

/** Every commitment in one table: what is chosen of it, the filters, the spreadsheet and the count of the weeks. */
export function AllCommitments({ w, t, home, all, gone, show, onShow, filtered, onOpen, fromToday, onExport, exporting, exportFailed, onTrend, children }: AllCommitmentsProps) {
  const { layout, m, scale } = useLook();
  const tell = useTell();
  const phone = layout === 'phone';
  // What is counted is what is shown.
  const standing = filtered.on ? w.left(filtered.rows.length, all.length, filtered.names) : w.counted(countOf(all));
  // A delivery that waits for its party is rare, so its kind stands there only while there is one.
  const kinds = SHOWN.map((id) => ({ id, words: w.filters[id], count: filtered.rows.filter((c) => isShown(c, id)).length, late: id === 'late' })).filter((k) => k.id !== 'delivered' || k.count > 0 || show === 'delivered');
  const choose = (id: Shown) => {
    onShow(id);
    tell(`${w.filters[id]}: ${w.number(kinds.find((k) => k.id === id)!.count)}`);
  };
  const row = phone ? (
    <Words as="note" tone="mute">
      {standing}
    </Words>
  ) : (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', alignItems: 'center', gap: 16 }}>
      <View style={{ flexShrink: 1 }}>
        <Filter label={w.filters.label} kinds={kinds} chosen={show} onChoose={choose} />
      </View>
      <View style={{ marginStart: 'auto' }}>
        <Drop icon={FunnelSimpleIcon} onPress={filtered.onOpen} opens={{ menu: true, open: filtered.open }}>
          {filtered.on ? interpolate(w.filter.on, { count: w.number(filtered.on) }) : w.filter.button}
        </Drop>
      </View>
    </View>
  );
  return (
    <Workbench
      {...useAllHead(t, home)}
      count={standing}
      one={<Showing groups={[{ label: w.filters.label, kinds, chosen: show as string, onChoose: (id: string) => choose(id as Shown) }]} more={{ words: m.feel.narrowBy, onPress: filtered.onOpen }} />}
      row={row}
      foot={exporting ? <FootBar><Words as="note" weight="500">{m.transfer.preparing}</Words></FootBar> : null}
      end={
        <Menu
          label={w.tools.more}
          button={(way) => <Tool icon={DotsThreeIcon} label={w.tools.more} {...way} />}
          groups={[[{ words: w.tools.export, quiet: exporting, onPress: onExport }, ...(onTrend ? [{ words: w.tools.trend, onPress: onTrend }] : [])]]}
        />
      }
    >
      {exportFailed ? (
        <View role="alert" style={{ paddingVertical: 8 }}>
          <Words as="note" weight="600" tone="lateInk">
            {exportFailed}
          </Words>
        </View>
      ) : null}
      {gone ? (
        <View role="alert" style={{ paddingVertical: 8 }}>
          <Words weight="600">{gone}</Words>
        </View>
      ) : null}
      <Listing w={w} t={t} kept={filtered.rows} show={show} onOpen={onOpen} fromToday={fromToday} onClear={() => (onShow('all'), filtered.onClear())} />
      {children}
    </Workbench>
  );
}

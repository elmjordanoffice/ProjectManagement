import { interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Drop, Filter, FootBar, Menu, Showing, useLook, useTell, Words, Workbench, Tool } from '../../kit';
import { DotsThreeIcon, FunnelSimpleIcon } from '../../ui/icons';
import type { Asks, SayFor } from './asks';
import { ByParty } from './ByParty';
import { Holding } from './Holding';
import { Listing } from './Listing';
import { countOf, isShown, SHOWN, type Piece, type Pieces, type Shown } from './view';
import type { WaitBarsProps } from './WaitBars';
import { Cast, Cause, Waits } from './Waits';

export const VIEWS = ['people', 'chains', 'list', 'parties'] as const;
export type CommitmentsTab = (typeof VIEWS)[number];

export interface CommitmentsViewProps extends Pick<WaitBarsProps, 'contract' | 'links'> {
  w: CommitmentPageWords;
  pieces: Pieces;
  view: CommitmentsTab;
  onView: (view: CommitmentsTab) => void;
  who: string | null;
  /** In the place of the person asked for, while they aren't at hand. */
  awaited?: ReactNode;
  /** Over the list, that the person asked for isn't here. */
  gone?: string | null;
  onWho: (id: string) => void;
  show: Shown;
  onShow: (show: Shown) => void;
  /** What the filters leave, how many of them are on, and what they are. */
  filtered: { rows: readonly Piece[]; on: number; names: readonly string[]; open: boolean; onOpen: () => void; onClear: () => void };
  asks: Asks | null;
  sayFor: SayFor;
  onSay: (id: string) => void;
  onPerson: (id: string) => void;
  onOpen: (id: string) => void;
  partyHref: (id: string) => string;
  fromToday: string;
  onExport: () => void;
  /** The spreadsheet has been on its way for a while. */
  exporting: boolean;
  exportFailed: string | null;
  /** The weeks' count of what is at risk, for the managers. */
  onTrend: (() => void) | null;
  children?: ReactNode;
}

/** Commitments: what each person has promised and what each promise waits for, four ways round. */
export function CommitmentsView(props: CommitmentsViewProps) {
  const { w, pieces, view, onView, who, onWho, show, onShow, filtered, asks, sayFor, onSay, onPerson, onOpen, onExport, exporting, onTrend, children } = props;
  const { layout, m, scale } = useLook();
  const tell = useTell();
  const phone = layout === 'phone';
  const tablet = layout === 'tablet';
  // What is counted is what is shown.
  const standing = view === 'list' && filtered.on ? w.left(filtered.rows.length, pieces.all.length, filtered.names) : w.counted(countOf(pieces.all));
  const [all, setAll] = useState<string | null>(null);
  const views = <Filter label={w.views.label} kinds={VIEWS.map((id) => ({ id, words: w.views[id][0] }))} chosen={view} onChoose={onView} />;
  // A delivery that waits for its party is rare, so its kind stands there only while there is one.
  const kinds = SHOWN.map((id) => ({ id, words: w.filters[id], count: filtered.rows.filter((c) => isShown(c, id)).length, late: id === 'late' })).filter((k) => k.id !== 'delivered' || k.count > 0 || show === 'delivered');
  const choose = (id: Shown) => {
    onShow(id);
    tell(`${w.filters[id]}: ${w.number(kinds.find((k) => k.id === id)!.count)}`);
  };
  const cause = who ? <Cause w={w} pieces={pieces} who={who} asks={asks} sayFor={sayFor} onSay={onSay} onOpen={onOpen} /> : null;
  const filter = (
    <Drop icon={FunnelSimpleIcon} onPress={filtered.onOpen} opens={{ menu: true, open: filtered.open }}>
      {filtered.on ? interpolate(w.filter.on, { count: w.number(filtered.on) }) : w.filter.button}
    </Drop>
  );
  // A phone has no room for four ways to look and five words beside a filter, so they are one control.
  const one = (
    <Showing
      groups={[
        { label: w.views.label, kinds: VIEWS.map((id) => ({ id, words: w.views[id][0], short: w.views[id][1] })), chosen: view, onChoose: (id) => onView(id as CommitmentsTab) },
        ...(view === 'list' ? [{ label: w.filters.label, kinds, chosen: show as string, onChoose: (id: string) => choose(id as Shown) }] : []),
      ]}
      {...(view === 'list' ? { more: { words: m.feel.narrowBy, onPress: filtered.onOpen } } : null)}
    />
  );
  const row =
    view === 'people' ? (
      <>
        <Cast w={w} pieces={pieces} who={who ?? ''} onWho={onWho} />
        {phone ? null : cause}
      </>
    ) : view === 'list' && !phone ? (
      <>
        <View style={{ flexShrink: 1 }}>
          <Filter label={w.filters.label} kinds={kinds} chosen={show} onChoose={choose} />
        </View>
        <View style={{ marginStart: 'auto' }}>{filter}</View>
      </>
    ) : null;
  return (
    <Workbench
      name={w.title}
      count={standing}
      one={one}
      views={tablet ? null : views}
      flow={view !== 'list'}
      foot={exporting ? <FootBar><Words as="note" weight="500">{m.transfer.preparing}</Words></FootBar> : null}
      end={
        <Menu
          label={w.tools.more}
          button={(way) => <Tool icon={DotsThreeIcon} label={w.tools.more} {...way} />}
          groups={[[{ words: w.tools.export, quiet: exporting, onPress: onExport }, ...(onTrend ? [{ words: w.tools.trend, onPress: onTrend }] : [])]]}
        />
      }
      row={
        tablet ? (
          <View style={{ flex: 1 }}>
            {views}
            {/* In large letters neither has room beside the other: each takes a line of its own. */}
            {row ? <View style={{ flexDirection: 'row', flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', alignItems: 'center', gap: 16, marginTop: 8 }}>{row}</View> : null}
          </View>
        ) : phone ? (
          <View style={{ flex: 1, gap: 8 }}>
            <Words as="note" tone="mute">
              {standing}
            </Words>
            {row}
          </View>
        ) : (
          row
        )
      }
    >
      {props.exportFailed ? (
        <View role="alert" style={{ paddingVertical: 8 }}>
          <Words as="note" weight="600" tone="lateInk">
            {props.exportFailed}
          </Words>
        </View>
      ) : null}
      {props.gone ? (
        <View role="alert" style={{ paddingVertical: 8 }}>
          <Words weight="600">{props.gone}</Words>
        </View>
      ) : null}
      {view === 'people' && props.awaited ? (
        props.awaited
      ) : view === 'people' && who ? (
        <Waits w={w} pieces={pieces} who={who} all={all === who} onAll={() => setAll(who)} onWho={onWho} onPerson={onPerson} onOpen={onOpen} cause={cause} />
      ) : view === 'chains' ? (
        <Holding w={w} pieces={pieces} contract={props.contract} links={props.links} asks={asks} sayFor={sayFor} onSay={onSay} onOpen={onOpen} onLate={() => (onShow('late'), onView('list'))} />
      ) : view === 'list' ? (
        <Listing w={w} kept={filtered.rows} show={show} onOpen={onOpen} fromToday={props.fromToday} onClear={() => (onShow('all'), filtered.onClear())} />
      ) : view === 'parties' ? (
        <ByParty w={w} pieces={pieces} partyHref={props.partyHref} onOpen={onOpen} />
      ) : null}
      {children}
    </Workbench>
  );
}

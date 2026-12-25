/**
 * Benefits (docs/ui/pages/roles.md section 13) as a page of tiles: what needs the reader first, then each benefit with how much
 * of the way to its target it has come, then the days that come. How the values come in stands beside what waits, or beside the days. Managers add and confirm them;
 * whoever answers for one records its values; everyone else reads those that are shared with them.
 */
import { useState } from 'react';
import { benefitName, benefitPageWords, benefitsHeadline, interpolate, isolateName, pluralise, type SlipReader } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Tracks } from '../drawings/benefit';
import { Act, Acts, Facts, FootLinks, GroupHeading, ListPanel, PageHead, Row, Rows, Tile, TilePage, useLook, useTilesInFrame, Words } from '../kit';
import type { Entry, OpenGap } from '../registers/data';
import { ExportPanel } from '../registers/ExportPanel';
import type { ScopeViews } from '../registers/scope/ScopeFrame';
import { ViewsBar } from '../registers/scope/ViewsBar';
import { useSaid } from '../registers/useSaid';
import { useTurn } from '../state/goOn';
import { BenefitsLead } from './BenefitsLead';
import { BenefitTile } from './BenefitTile';
import { composeNext, leadOf, standingCounts, stoneOf } from './compose';
import type { BenefitsActs, BenefitsSeen } from './contract';
import { DraftsPanel } from './DraftsPanel';
import { FormPanel } from './FormPanel';
import { NextDays, ValuesIn } from './Next';
import { Told } from './Told';
import { RecordPanel } from './RecordPanel';
import { benefitHref, factsOf, standsOf, trackOf, tracksSaid } from './say';
import { WhyPanel } from './WhyPanel';

export type BenefitsOpen = { is: 'list' | 'add' | 'export' } | { is: 'drafts'; only?: string | null } | { is: 'record'; id: string; for: string } | { is: 'change'; entry: Entry } | { is: 'excuse'; gap: OpenGap };

export interface BenefitsViewProps {
  seen: BenefitsSeen;
  acts: BenefitsActs;
  views: ScopeViews;
  /** Where the full table is. */
  tableHref: string;
  opens?: BenefitsOpen | null;
}

/** Up to this many each have a tile of their own. More stand under each other on one scale. */
const TILES = 6;
/** Alone, two or four to a row of two, and the others three to a row. */
const sizeFor = (n: number): TileSize => (n === 1 ? 'full' : n === 2 || n === 4 ? 'half' : 'third');

export function BenefitsView({ seen, acts, views, tableHref, opens = null }: BenefitsViewProps) {
  const { locale, m } = useLook();
  const { today, manages, archivedOn, benefits, gaps, answerers } = seen;
  const w = benefitPageWords(locale);
  const at: SlipReader = { locale, today };
  useTilesInFrame({ name: m.registerPages.pages.scope, back: { words: m.nav.spaces.plan, href: '/plan' } });
  const [open, setOpen] = useState<BenefitsOpen | null>(opens);
  const { tell, said } = useSaid('benefits-said', acts.did);
  const { counts, untold } = standingCounts(benefits);
  // Nothing about a benefit is changed on an archived project; its values are still recorded.
  const changes = manages && archivedOn === null;
  const drafts = changes ? seen.drafts : [];
  const lacking = (changes ? gaps : []).flatMap((gap) => {
    const benefit = benefitOf(benefits, gap);
    return benefit ? [{ gap, benefit, lacks: gap.variant === 'owner' ? w.gaps.owner : w.gaps.measure }] : [];
  });
  const lead = leadOf({ benefits, drafts: drafts.length, gaps: lacking.map(({ gap }) => gap), changes, today });
  const others = lacking.filter(({ gap }) => !(lead?.is === 'gap' && lead.key === gap.key));
  const next = composeNext(benefits, today).filter((one) => !(lead?.is === 'due' && one.is === 'due' && one.benefit.id === lead.next.benefit.id));
  const waits = benefits.some(({ state, start }) => state === 'not_started' && start?.kind === 'go_live' && !start.undated);
  const turn = useTurn(open, setOpen);
  const close = () => turn(null);
  const done = (words: string, back?: () => Promise<unknown>) => tell(words, back, !close());
  const record = (id: string, on: string) => setOpen({ is: 'record', id, for: on });
  // As it stands now: somebody else may change it while its words are written here.
  const changing = open?.is === 'change' ? (seen.drafts.find(({ id }) => id === open.entry.id) ?? open.entry) : null;
  const recorded = open?.is === 'record' ? benefits.find(({ id }) => id === open.id) : undefined;
  return (
    <>
      <TilePage
        head={
          <>
            <PageHead title={benefitsHeadline(at, counts, untold).lines.join(' ')} line={m.registerPages.pages.scope} />
            <ViewsBar {...views} />
          </>
        }
      >
        {lead ? <BenefitsLead {...{ is: lead, at, drafts: drafts.length }} gap={lacking.find(({ gap }) => lead.is === 'gap' && gap.key === lead.key) ?? null} onRead={() => setOpen({ is: 'drafts' })} onAll={() => acts.confirm(drafts)} onRecord={record} onExcuse={(gap) => setOpen({ is: 'excuse', gap })} onAdd={() => setOpen({ is: 'add' })} size={benefits.length ? 'lead' : 'full'} /> : null}
        {lead && benefits.length ? <ValuesIn seen={seen} /> : null}
        {said ? <Told>{said}</Told> : null}
        {benefits.length ? (
          <>
            {lead ? <GroupHeading>{w.tiles.stands}</GroupHeading> : null}
            {benefits.length > TILES ? (
              <Tile size="full">
                <Tracks rows={benefits.map((b) => trackOf(at, b))} said={tracksSaid(at, benefits)} onRest={() => setOpen({ is: 'list' })} />
              </Tile>
            ) : (
              benefits.map((b) => <BenefitTile key={b.id} benefit={b} at={at} size={sizeFor(benefits.length)} />)
            )}
            <GroupHeading>{w.tiles.next}</GroupHeading>
            {others.length ? <Lacking of={others} onExcuse={(gap) => setOpen({ is: 'excuse', gap })} /> : null}
            {next.length || lead ? <NextDays {...{ at, next, waits, tableHref }} size={lead ? 'full' : 'lead'} onRecord={record} /> : null}
            {lead ? null : <ValuesIn seen={seen} first={next.length ? undefined : waits ? w.first : w.next.none} />}
          </>
        ) : lead ? null : (
          <Tile size="full">
            <Words tone="mute">{w.noneRead}</Words>
          </Tile>
        )}
        <FootLinks
          ways={[
            ...(changes && lead?.is !== 'begin' ? [{ words: w.add, onPress: () => setOpen({ is: 'add' }) }] : []),
            ...(benefits.length ? [{ words: w.asList, onPress: () => setOpen({ is: 'list' }) }, { words: w.values.table, href: tableHref }, { words: w.values.export, onPress: () => setOpen({ is: 'export' }) }] : []),
          ]}
        />
      </TilePage>
      <ListPanel
        open={open?.is === 'list'}
        onClose={close}
        title={pluralise(locale, w.all, benefits.length)}
        groups={[{ id: 'all', items: benefits.map((b) => ({ id: b.id, name: benefitName(b.title), state: stoneOf(b), note: <Facts of={[standsOf(at, b), ...factsOf(at, b)]} />, open: { href: benefitHref(b.id) } })) }]}
      />
      {open?.is === 'add' || open?.is === 'change' ? (
        <FormPanel
          entry={changing}
          answerers={answerers}
          onSave={async (input, version) => {
            if (changing) {
              await acts.change(changing, input, version);
              turn({ is: 'drafts' });
            } else done(interpolate(w.form.added, { label: (await acts.add(input)).label }));
          }}
          onClose={changing ? () => setOpen({ is: 'drafts' }) : close}
        />
      ) : null}
      {open?.is === 'drafts' ? <DraftsPanel key={open.only ?? 'all'} drafts={drafts} only={open.only} acts={acts} onChange={(entry) => setOpen({ is: 'change', entry })} onClose={close} onDone={done} /> : null}
      {open?.is === 'record' && recorded ? <RecordPanel key={`${recorded.id} ${open.for}`} benefit={recorded} today={today} of={{ correcting: false, kind: 'value', for: open.for }} onSave={(input) => acts.record(recorded, input)} onClose={close} onDone={done} /> : null}
      {open?.is === 'excuse' ? (
        <WhyPanel
          key={open.gap.key}
          of={open.gap.key}
          title={w.gaps.fineTitle}
          name={benefitName(benefitOf(benefits, open.gap)?.title ?? '')}
          body={open.gap.variant === 'owner' ? w.gaps.owner : w.gaps.measure}
          label={w.gaps.why}
          missing={w.gaps.whyMissing}
          action={w.gaps.keep}
          onSave={async (why) => done(w.gaps.done, await acts.excuse(open.gap, why!))}
          onClose={close}
        />
      ) : null}
      <ExportPanel open={open?.is === 'export'} onClose={close} title={w.values.exportTitle} external={manages} link={acts.exportLink} />
    </>
  );
}

const benefitOf = (benefits: BenefitsSeen['benefits'], { target }: OpenGap) => (target.kind === 'entry' ? benefits.find(({ id }) => id === target.id) : undefined);

/** What the others still lack: completed on their pages, or kept as they are with a reason. */
function Lacking({ of, onExcuse }: { of: readonly { gap: OpenGap; benefit: BenefitsSeen['benefits'][number]; lacks: string }[]; onExcuse: (gap: OpenGap) => void }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).gaps;
  return (
    <Tile size="full" name={w.title}>
      <Rows label={w.title}>
        {of.map(({ gap, benefit, lacks }) => {
          const name = benefitName(benefit.title);
          const said = isolateName(locale, name);
          return (
            <Row
              key={gap.key}
              name={name}
              note={lacks}
              end={
                <Acts>
                  <Act small href={`${benefitHref(benefit.id)}?change=1`} said={interpolate(w.completeSaid, { benefit: said })}>
                    {w.complete}
                  </Act>
                  <Act small onPress={() => onExcuse(gap)} said={interpolate(w.fineSaid, { benefit: said })}>
                    {w.fine}
                  </Act>
                </Acts>
              }
            />
          );
        })}
      </Rows>
    </Tile>
  );
}

import type { TileSize } from '@almodeer/tokens';
import { benefitName, benefitPageWords, benefitWhen, interpolate, isolateName, pluralise, type SlipReader } from '@almodeer/i18n';
import { BeginTile, Go, LeadFoot, LeadLine, Second, Tile, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import type { OpenGap } from '../registers/data';
import type { LeadIs } from './compose';
import type { BenefitRow } from './contract';
import { NotDone } from './NotDone';
import { benefitHref } from './say';

interface BenefitsLeadProps {
  is: NonNullable<LeadIs>;
  at: SlipReader;
  drafts: number;
  /** What a benefit lacks, and the benefit. */
  gap: { gap: OpenGap; benefit: BenefitRow; lacks: string } | null;
  onRead: () => void;
  onAll: () => Promise<void>;
  onRecord: (id: string, on: string) => void;
  onExcuse: (gap: OpenGap) => void;
  onAdd: () => void;
  /** Alone in its row, or with something beside it. */
  size: TileSize;
}

/** The page's dark tile: the one thing that needs the reader now. */
export function BenefitsLead({ is, at, drafts, gap, onRead, onAll, onRecord, onExcuse, onAdd, size }: BenefitsLeadProps) {
  const { locale } = useLook();
  const w = benefitPageWords(locale);
  const { busy, error, save } = useSaving();
  if (is.is === 'drafts')
    return (
      <Tile tone="lead" size={size}>
        <LeadLine words={pluralise(locale, w.drafts.title, drafts)} />
        <LeadFoot>
          <Go arrow onPress={onRead}>
            {pluralise(locale, w.drafts.read, drafts)}
          </Go>
          <Second waiting={busy} onPress={() => save(onAll)}>
            {pluralise(locale, w.drafts.all, drafts)}
          </Second>
        </LeadFoot>
        {error ? <NotDone error={error} /> : null}
      </Tile>
    );
  if (is.is === 'due') {
    const { benefit, count, for: on } = is.next;
    const period = benefitWhen(at, benefit.measure.every, on);
    const name = benefitName(benefit.title);
    const ofPeriod = interpolate(w.page.record, { period });
    return (
      <Tile tone="lead" size={size}>
        <LeadLine words={count > 1 ? pluralise(locale, w.next.dueMore, count) : interpolate(w.next.due, { period })} />
        <Of name={name} />
        <LeadFoot>
          <Go arrow onPress={() => onRecord(benefit.id, on)} said={count > 1 ? `${ofPeriod}: ${isolateName(locale, name)}` : interpolate(w.next.recordSaid, { benefit: isolateName(locale, name), period })}>
            {count > 1 ? ofPeriod : w.next.record}
          </Go>
        </LeadFoot>
      </Tile>
    );
  }
  if (is.is === 'gap') {
    const { benefit, lacks } = gap!;
    const name = benefitName(benefit.title);
    const said = { benefit: isolateName(locale, name) };
    return (
      <Tile tone="lead" size={size}>
        <LeadLine words={lacks} />
        <Of name={name} />
        <LeadFoot>
          <Go arrow href={`${benefitHref(benefit.id)}?change=1`} said={interpolate(w.gaps.completeSaid, said)}>
            {w.gaps.complete}
          </Go>
          <Second onPress={() => onExcuse(gap!.gap)} said={interpolate(w.gaps.fineSaid, said)}>
            {w.gaps.fine}
          </Second>
        </LeadFoot>
      </Tile>
    );
  }
  if (is.is === 'unset' || is.is === 'often') {
    const name = benefitName(is.first.title);
    const words = is.is === 'often' ? w.page.setOften : w.page.setMeasure;
    return (
      <Tile tone="lead" size={size}>
        <LeadLine words={pluralise(locale, w[is.is], is.count)} />
        <Of name={name} />
        <LeadFoot>
          <Go arrow href={`${benefitHref(is.first.id)}?measure=1`} said={`${words}: ${isolateName(locale, name)}`}>
            {words}
          </Go>
        </LeadFoot>
      </Tile>
    );
  }
  return (
    <BeginTile words={w.none}>
      <Go arrow onPress={onAdd}>
        {w.add}
      </Go>
    </BeginTile>
  );
}

/** Which benefit it is about. */
function Of({ name }: { name: string }) {
  return (
    <Words tone="mute" record="longer" style={{ marginTop: 10 }}>
      {name}
    </Words>
  );
}

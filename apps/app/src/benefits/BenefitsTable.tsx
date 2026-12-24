import { useMemo, useState } from 'react';
import { benefitFigure, benefitName, benefitPageWords, clauseLabel, joinList, pluralise, slipDay, type SlipReader } from '@almodeer/i18n';
import { Act, Facts, FullTable, useInFrame, useLook, Workbench, Words, type Column } from '../kit';
import { BackTo } from '../kit/parts/BackTo';
import { Stone } from '../drawings/marks';
import { ExportPanel } from '../registers/ExportPanel';
import { stoneOf } from './compose';
import type { BenefitRow, BenefitsActs, BenefitsSeen } from './contract';
import { factsOf, standsOf } from './say';
import { StandsAt } from './StandsAt';

/** Every benefit with everything it has, a row each. A name opens its page. */
export function BenefitsTable({ seen: { today, manages, benefits }, acts, back, onOpen }: { seen: BenefitsSeen; acts: Pick<BenefitsActs, 'exportLink'>; back: string; onOpen: (id: string) => void }) {
  const { locale, m, layout } = useLook();
  const [exporting, setExporting] = useState(false);
  const w = benefitPageWords(locale);
  const name = pluralise(locale, w.all, benefits.length);
  const home = { words: w.table.back, href: back };
  useInFrame({ name, back: home });
  const columns = useMemo<Column<BenefitRow>[]>(() => {
    const at: SlipReader = { locale, today };
    const p = m.registerPages;
    const words = (id: string, title: string, width: number, of: (one: BenefitRow) => string | null): Column<BenefitRow> => ({ id, title, width, cell: (one) => <Words as="note">{of(one)}</Words>, sort: of });
    return [
      { id: 'name', title: p.columns.benefit, width: 'rest', cell: ({ title }) => benefitName(title), sort: ({ title }) => title },
      { id: 'number', title: p.columns.number, width: 70, cell: ({ label }) => <Words as="note">{label}</Words>, sort: ({ label }) => Number(label?.slice(1) ?? 0) },
      { id: 'stands', title: p.columns.status, width: 190, cell: (one) => <StandsAt benefit={one} today={today} />, sort: ({ state }) => state },
      words('latest', w.table.latest, 190, (one) => one.latest && benefitFigure(at, one.latest, one.measure).said),
      words('target', p.fields.target, 200, (one) => one.words.target && benefitName(one.words.target)),
      { id: 'by', title: p.fields.targetDate, width: 130, cell: ({ targetDate }) => <Words as="note">{targetDate && slipDay(at, targetDate, true)}</Words>, sort: ({ targetDate }) => targetDate },
      words('measure', p.fields.measure, 240, (one) => one.words.measure && benefitName(one.words.measure)),
      words('before', p.fields.startingValue, 170, (one) => (one.baseline ? benefitFigure(at, one.baseline, one.measure).said : one.words.startingValue)),
      words('owner', p.columns.owner, 150, ({ owner }) => owner?.name ?? null),
      words('rests', p.columns.restsOnDeliverables, 200, ({ restsOn }) => joinList(locale, restsOn) || null),
      ...(manages ? [words('sources', p.columns.sources, 150, ({ clauses, refs }) => joinList(locale, [...clauses.map((clause) => clauseLabel(locale, clause)), ...refs]) || null)] : []),
    ];
  }, [w, m, locale, today, manages]);
  return (
    <>
      <Workbench
        name={name}
        back={<BackTo {...home} />}
        end={
          <Act small={layout === 'phone'} onPress={() => setExporting(true)}>
            {w.values.export}
          </Act>
        }
      >
        <FullTable label={name} columns={columns} rows={benefits} idOf={({ id }) => id} entry={(one) => ({ mark: <Stone state={stoneOf(one)} />, note: <Facts of={[standsOf({ locale, today }, one), ...factsOf({ locale, today }, one)]} /> })} onOpen={({ id }) => onOpen(id)} />
      </Workbench>
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={w.values.exportTitle} external={manages} link={acts.exportLink} />
    </>
  );
}

import { formatNumber, interpolate, isolateName, pluralise, portfolioPageWords, type Locale } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { FigureLine, Go, LeadFoot, LeadLine, Tile, useLook, Words } from '../kit';
import { daysLate, daysPast, lateWork, noFinish, projectHeadline, type Late, type Row } from './compose';
import { projectHref } from './hrefs';
import { onlyWaits } from './Open';

/** "5 commitments are past their dates. 3 of them only wait for earlier work."; null where none is late. */
export function lateSaid(locale: Locale, { late, waiting }: Late): string | null {
  if (!late) return null;
  const { late: words, waits } = portfolioPageWords(locale).needs;
  const said = pluralise(locale, words, late);
  if (!waiting) return interpolate(waits.none, { late: said });
  return waiting === late ? interpolate(waits.all, { late: said }) : pluralise(locale, waits.some, waiting, { late: said });
}

/** What a project needs somebody for: one figure with its words, or words alone, and what is behind them. */
export function standsNow(locale: Locale, today: string, row: Row): { says: { figure?: string; words: string }; behind: string | null } {
  const w = portfolioPageWords(locale);
  const late = lateWork([row]);
  const days = daysLate(row);
  if (row.needsManager) return { says: { words: w.needs.noManager }, behind: w.needs.noManagerWhy };
  const past = daysPast(row, today);
  if (past) return { says: { figure: formatNumber(locale, past), words: pluralise(locale, w.needs.past, past) }, behind: noFinish(locale, row)?.why ?? null };
  if (days) return { says: { figure: formatNumber(locale, days), words: pluralise(locale, w.needs.days, days) }, behind: lateSaid(locale, late) };
  if (late.late) return { says: { figure: formatNumber(locale, late.late), words: pluralise(locale, w.open.late.words, late.late) }, behind: onlyWaits(locale, late) };
  return { says: { words: projectHeadline({ locale, today }, row).lines.join(' ') }, behind: row.status ? null : (noFinish(locale, row)?.why ?? null) };
}

const standsOf = (locale: Locale, today: string, row: Row): string | undefined => (row.status ? projectHeadline({ locale, today }, row).lines.join(' ') : undefined);

/** The project that needs attention most, and the way to what is behind it. */
export function ProjectLead({ row, today, size, told = false }: { row: Row; today: string; size: TileSize; /** What is late in it stands beside it already. */ told?: boolean }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).needs;
  const { says, behind } = standsNow(locale, today, row);
  const stands = standsOf(locale, today, row);
  return (
    <Tile tone="lead" size={size} name={row.name} record under={stands === says.words ? (row.client ?? undefined) : stands}>
      <LeadLine {...says} />
      <LeadFoot behind={behind && !told ? { words: behind } : undefined}>
        <Go arrow href={projectHref(row.id)} said={interpolate(w.seeSaid, { project: isolateName(locale, row.name) })}>
          {w.see}
        </Go>
      </LeadFoot>
    </Tile>
  );
}

/** Another project that needs attention. Its colour says how it stands, and so do its words. */
export function ProjectNeeds({ row, today, size, tinted = false }: { row: Row; today: string; size: TileSize; tinted?: boolean }) {
  const { locale } = useLook();
  const w = portfolioPageWords(locale).needs;
  const {
    says: { figure, words },
    behind,
  } = standsNow(locale, today, row);
  const stands = standsOf(locale, today, row);
  return (
    <Tile
      tone={tinted ? (row.status === 'off_track' ? 'late' : 'risk') : 'plain'}
      size={size}
      name={row.name}
      record
      under={stands === words ? (row.client ?? undefined) : stands}
      open={{ href: projectHref(row.id), words: w.see, said: interpolate(w.seeSaid, { project: isolateName(locale, row.name) }) }}
    >
      {figure ? (
        <FigureLine value={figure} words={words} tone="late" />
      ) : (
        <Words as="title" weight="500" balance style={{ marginTop: 10 }}>
          {words}
        </Words>
      )}
      {behind ? (
        <Words as="note" tone="mute" style={{ marginTop: 'auto', paddingTop: 14 }}>
          {behind}
        </Words>
      ) : null}
    </Tile>
  );
}

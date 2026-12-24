import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { archivePhrase, formatDate, headlines, interpolate, keepingLine, pluralise, portfolioPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Coming, PageHead, Tile, TilePage, TrackBars, useLook, useTilesInFrame, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { ArchivedPanel } from './ArchivedPanel';
import { Which } from './Which';

export type ArchivedList = AppRouterOutputs['retention']['archived'];
export type ArchivedRow = ArchivedList['projects'][number];

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** How much of its keeping period has gone by, from the day it was archived; none where it is kept until someone deletes it. */
export function keptShare({ archivedOn, keepUntil }: Pick<ArchivedRow, 'archivedOn' | 'keepUntil'>, today: string): number {
  return keepUntil ? Math.min(1, Math.max(0, days(archivedOn, today)) / Math.max(1, days(archivedOn, keepUntil))) : 0;
}

/** The archived projects, each on the time it is kept for. A press on one opens what can be done with it. */
export function Archived() {
  const { locale, m } = useLook();
  const router = useRouter();
  const { data, error, refetch } = useQuery(useTRPC().retention.archived.queryOptions());
  const [open, setOpen] = useState<string | null>(null);
  const w = portfolioPageWords(locale);
  useTilesInFrame({ name: w.title });
  const views = <Which view="archived" acts={{ onView: (view) => router.setParams({ view: view === 'archived' ? view : undefined }), onFilter: () => {}, onAll: () => {} }} />;
  if (!data) return <Coming title={w.title} views={views} failed={error} onRetry={() => void refetch()} />;
  const { projects, tombstones, today, years } = data;
  const at = { locale, today };
  const r = m.archive.retention;
  const day = (on: string) => formatDate(locale, on, 'long');
  const stands = ({ deletion, past, keepUntil }: ArchivedRow) =>
    deletion ? interpolate(w.archived.goes, { date: day(deletion.after) }) : past ? r.past : keepUntil ? interpolate(r.keepUntil, { date: day(keepUntil) }) : r.keptUntilDeleted;
  return (
    <>
      <TilePage
        head={
          <>
            <PageHead title={(projects.length ? headlines.archived.some(at, { n: projects.length }) : headlines.archived.none(at)).lines.join(' ')} line={projects.length ? keepingLine(locale, years) : undefined} />
            {views}
          </>
        }
      >
        <Tile size="full" name={projects.length ? w.archived.kept : undefined}>
          {projects.length ? null : <Words style={{ maxWidth: 560 }}>{`${w.archived.none} ${keepingLine(locale, years)}`}</Words>}
          <TrackBars
            none=""
            rows={projects.map((row) => ({
              id: row.id,
              name: row.name,
              amount: stands(row),
              share: keptShare(row, today),
              is: row.deletion ? 'late' : row.past ? 'risk' : 'done',
              open: { onPress: () => setOpen(row.id) },
            }))}
          />
        </Tile>
        {tombstones.length ? (
          <Tile size="full" name={w.archived.deleted}>
            {tombstones.map(({ name, code, deletedOn, by, files, records }) => (
              <Words key={code + deletedOn} as="note" tone="mute" style={{ marginTop: 10 }}>
                {interpolate(r.tombstone, {
                  name,
                  code,
                  date: day(deletedOn),
                  by: by ?? '',
                  files: archivePhrase(locale, 'files', files),
                  records: pluralise(locale, r.recordsCount, records),
                })}
              </Words>
            ))}
          </Tile>
        ) : null}
      </TilePage>
      {projects.map((row) => (row.id === open ? <ArchivedPanel key={row.id} row={row} list={data} onClose={() => setOpen(null)} onAgain={() => refetch()} /> : null))}
    </>
  );
}

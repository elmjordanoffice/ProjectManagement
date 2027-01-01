import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { archivedOnLine, formatDate, headlines, interpolate, keepingLine, portfolioPageWords, tombstoneLine } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Coming, PageHead, Tile, TilePage, TrackBars, useLook, useInFrame, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { ArchivedPanel } from './ArchivedPanel';
import { keptShare } from './compose';
import { Which } from './Which';

export type ArchivedList = AppRouterOutputs['retention']['archived'];
export type ArchivedRow = ArchivedList['projects'][number];

/** The archived projects, each on the time it is kept for. A press on one opens what can be done with it. */
export function Archived() {
  const { locale, m } = useLook();
  const router = useRouter();
  const { data, error, refetch } = useQuery(useTRPC().retention.archived.queryOptions());
  const { projects: mine, setProject } = useSession();
  const [open, setOpen] = useState<string | null>(null);
  const shut = useShut(open, setOpen);
  const w = portfolioPageWords(locale);
  useInFrame({ name: w.title });
  const views = <Which view="archived" acts={{ onView: (view) => router.setParams({ view: view === 'archived' ? view : undefined }), onFilter: () => {}, onAll: () => {} }} />;
  if (!data) return <Coming title={w.title} views={views} tiles="plain" failed={error} onRetry={() => void refetch()} />;
  const { projects, tombstones, today, years } = data;
  const at = { locale, today };
  const r = m.archive.retention;
  const day = (on: string) => formatDate(locale, on, 'long');
  // How long it is kept stands under its bar; beside its name only what is out of the ordinary.
  const stands = ({ deletion, past, keepUntil }: ArchivedRow) => (deletion ? interpolate(w.archived.goes, { date: day(deletion.after) }) : past ? r.past : keepUntil ? '' : r.keptUntilDeleted);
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
              ends: row.keepUntil ? [archivedOnLine(locale, { on: row.archivedOn, by: null }), interpolate(r.keepUntil, { date: day(row.keepUntil) })] : undefined,
              open: { onPress: () => setOpen(row.id) },
            }))}
          />
        </Tile>
        {tombstones.length ? (
          <Tile size="full" name={w.archived.deleted}>
            {tombstones.map((one) => (
              <Words key={one.code + one.deletedOn} as="note" tone="mute" style={{ marginTop: 10 }}>
                {tombstoneLine(locale, one)}
              </Words>
            ))}
          </Tile>
        ) : null}
      </TilePage>
      {projects.map((row) => (row.id === open ? <ArchivedPanel key={row.id} row={row} list={data} own={mine.find(({ id }) => id === row.id)?.myRole ?? null} onEnter={(stay) => setProject(row.id, { stay })} onClose={shut} onAgain={() => refetch()} /> : null))}
    </>
  );
}

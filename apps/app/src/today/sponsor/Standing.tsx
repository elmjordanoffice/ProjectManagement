import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { headlines, isolate, noteMeta, projectStatusWord, updatedLine, type Locale, type SponsorDayWords } from '@almodeer/i18n';
import { Stone } from '../../drawings';
import { Second, Third, Tile, TileActs, useLook, Words, type Headline } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import type { SponsorHome } from '../../status/data';
import { whyLines } from '../../status/words';
import { useSession } from '../../state/session';
import { useDayPage } from '../day';
import { spoken } from '../says';
import { useSponsorWords } from './Decide';
import { statusSaid, type Stood } from './sponsor';

/** How the project stands, in the words of the page's large thing. */
export function useStanding(home: Stood): Headline {
  const { locale } = useLook();
  const { today } = useDayPage();
  const start = useStart();
  const said = statusSaid(home, start);
  const at = { locale, today };
  switch (said.kind) {
    case 'began':
      return headlines.sponsor.began(at, said);
    case 'live':
      return headlines.project.live(at, said);
    case 'track':
      return headlines.project.track(at, said);
    case 'trouble':
      return headlines.project.status(at, said);
  }
}

/** The project's first day. */
export function useStart(): string | null {
  const { projectId } = useDayPage();
  return useSession().projects.find((p) => p.id === projectId)?.startsOn ?? null;
}

/** Why it stands so, a line for each cause. A date of the contract that was missed is said shortly, with where the contract sets it. */
function reasonsOf(locale: Locale, status: SponsorHome['status'], say: SponsorDayWords): { key: string; text: string; source?: string | null }[] {
  return status.reasons.flatMap((reason) =>
    reason.key === 'contract_date_missed' && reason.items.every((item) => item.due && !item.other)
      ? reason.items.map(({ name, due, source }) => ({ key: `${reason.key}:${name}`, text: say.missed(name, due!), source }))
      : whyLines(locale, { ...status, reasons: [reason] }),
  );
}

/** How many of the reasons stand on the page. All of them are behind "How we know". */
const REASONS = 2;

/** How the project stands and why, with the project manager's own words beside it. `leads`: how it stands is what the page itself says. */
export function StatusTile({ home, leads, preview = false, size }: { home: Stood; leads: boolean; /** The managers are reading the sponsor's page. */ preview?: boolean; size: TileSize }) {
  const { locale } = useLook();
  const { go, open, projectId } = useDayPage();
  const say = useSponsorWords();
  const says = useStanding(home);
  // The managers read other reports than the sponsor does, so theirs isn't offered in the preview.
  const reports = useQuery(useTRPC().reports.list.queryOptions({ projectId, view: 'sent' }, { enabled: !preview }));
  const latest = reports.data?.reports[0];
  const { updated, timeZone, note, reasons, shown } = home.status;
  const why = reasonsOf(locale, home.status, say).slice(0, REASONS);
  return (
    <Tile size={size} name={leads && reasons.length ? say.why(projectStatusWord(locale, shown)) : say.status.title}>
      {leads ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          {says.stone ? <Stone state={says.stone} size={1.25} /> : null}
          <Words as="title" heading={3} style={{ flexShrink: 1 }}>
            {spoken(says)}
          </Words>
        </View>
      )}
      <View style={{ marginTop: 8, gap: 6 }}>
        {why.map((line) => (
          <Words key={line.key} tone={leads ? 'ink' : 'mute'}>
            {line.text}
            {line.source ? (
              <Words as="small" tone="mute" piece>
                {`  ${isolate(line.source)}`}
              </Words>
            ) : null}
          </Words>
        ))}
        {why.length ? null : (
          <Words as="note" tone="mute">
            {updatedLine(locale, updated.at, timeZone, updated.on)}
          </Words>
        )}
      </View>
      {note ? <TheNote note={note} /> : null}
      <TileActs>
        <Second onPress={() => open('know')}>{say.status.how}</Second>
        {latest ? <Third {...go({ href: `/report/reports/${latest.id}` })}>{say.status.report}</Third> : null}
      </TileActs>
    </Tile>
  );
}

/** What the project manager wrote beside the status, in their own words, and the status it was written under. */
function TheNote({ note }: { note: NonNullable<SponsorHome['status']['note']> }) {
  const { c, locale, m } = useLook();
  return (
    <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderColor: c.hair, gap: 2, maxWidth: 720 }}>
      <Words record="whole">{note.body}</Words>
      <Words as="note" tone="mute">
        {[noteMeta(locale, note), note.changedSince ? m.sponsor.note.changed : null].filter(Boolean).join(' ')}
      </Words>
    </View>
  );
}

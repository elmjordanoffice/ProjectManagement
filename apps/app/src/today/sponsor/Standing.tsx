import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import type { Finish } from '@almodeer/domain';
import { acceptedOn, clauseLabel, finishedText, noteMeta, projectStatusWord } from '@almodeer/i18n';
import { Stone } from '../../drawings';
import { Second, Third, Tile, TileActs, useLook, Words, type Headline } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import type { SponsorHome } from '../../status/data';
import { workingSaid } from '../../status/words';
import { useSession } from '../../state/session';
import { useDayPage } from '../day';
import { spoken } from '../says';
import { useSponsorWords } from './Decide';
import { reasonsOf, standsSaid, type Stood } from './sponsor';

/** How the project stands, in the words of the page's large thing. */
export function useStanding(home: Stood): Headline {
  const { locale } = useLook();
  const { today } = useDayPage();
  return standsSaid({ locale, today }, home, useStart());
}

/** The project's first day. */
export function useStart(): string | null {
  const { projectId } = useDayPage();
  return useSession().projects.find((p) => p.id === projectId)?.startsOn ?? null;
}

/** How many of the reasons stand on the page. All of them are behind "How we know". */
const REASONS = 2;

interface OfHome {
  home: Stood;
  /** The managers are reading the sponsor's page. */
  preview?: boolean;
  size: TileSize;
}

/**
 * How the project stands and why, with the project manager's own words beside it. `leads`: how it stands is what the page
 * itself says. The organisation's leaders aren't given the reasons, so it says who reads them, and `ask` is the way to them.
 */
export function StatusTile({ home, leads, preview = false, size, ask }: OfHome & { leads: boolean; ask?: ReactNode }) {
  const { locale } = useLook();
  const say = useSponsorWords();
  const says = useStanding(home);
  const { note, reader, reasons, shown } = home.status;
  const untold = reader === 'leader' && (shown === 'at_risk' || shown === 'off_track');
  const why = reasonsOf(locale, home.status, say).slice(0, REASONS);
  return (
    <Tile size={size} name={!leads ? say.status.title : !shown ? say.know.whyNone : reasons.length || untold ? say.why(projectStatusWord(locale, shown)) : say.status.title}>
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
                {`  ${clauseLabel(locale, line.source)}`}
              </Words>
            ) : null}
          </Words>
        ))}
        {why.length ? null : (
          <Words tone={leads ? 'ink' : 'mute'}>{untold ? say.know.theirs : say.know.nothing}</Words>
        )}
      </View>
      {note ? <TheNote note={note} /> : null}
      <Behind status={home.status} preview={preview} ask={untold ? ask : null} />
    </Tile>
  );
}

/** How a project that is live ended, once: its day against the contract's, and the day the client accepted it. */
export function EndedTile({ home, preview = false, size, of }: OfHome & { of: NonNullable<Finish['finished']> }) {
  const { locale } = useLook();
  const say = useSponsorWords();
  const { note } = home.status;
  return (
    <Tile size={size} name={say.status.ended}>
      <Words as="title" heading={3} style={{ marginTop: 6 }}>
        {finishedText(locale, of.on, of.days)}
      </Words>
      {of.accepted ? (
        <Words tone="mute" style={{ marginTop: 6 }}>
          {acceptedOn(locale, of.accepted)}
        </Words>
      ) : null}
      {note ? <TheNote note={note} /> : null}
      <Behind status={home.status} preview={preview} />
    </Tile>
  );
}

/** How it is known, and the last report the sponsor was sent. Who can say more comes before both. */
function Behind({ status, preview, ask }: { status: SponsorHome['status']; preview: boolean; ask?: ReactNode }) {
  const { locale } = useLook();
  const How = ask ? Third : Second;
  const { go, open, projectId } = useDayPage();
  const say = useSponsorWords();
  // The managers read other reports than the sponsor does, so theirs isn't offered in the preview.
  const reports = useQuery(useTRPC().reports.list.queryOptions({ projectId, view: 'sent' }, { enabled: !preview }));
  const latest = reports.data?.reports[0];
  return (
    <TileActs>
      {ask}
      <How onPress={() => open('know')}>{workingSaid(locale, status)}</How>
      {latest ? <Third {...go({ href: `/report/reports/${latest.id}` })}>{say.status.report}</Third> : null}
    </TileActs>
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

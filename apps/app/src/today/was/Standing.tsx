import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { deliveryWords, headlines, isolate, landsWords, noteMeta, updatedLine, type Locale, type SponsorDayWords } from '@almodeer/i18n';
import { Post, Stone } from '../../drawings';
import { Act, Acts, useLook, Words, type Headline } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import type { SponsorHome } from '../../status/data';
import { whyLines } from '../../status/words';
import { useSession } from '../../state/session';
import { useDayPage } from '../day';
import { spoken } from '../says';
import { useSponsorWords } from '../sponsor/Decide';
import { goLiveDelivered, lanesOf, statusSaid, type Stood } from '../sponsor/sponsor';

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

/** Go-live delivered and waiting to be accepted, said by its own name: it has no forecast then. */
function deliveryOf(locale: Locale, home: Stood): { key: string; text: string; source?: null }[] {
  const waits = goLiveDelivered(home);
  const name = home.milestones.find((m) => m.key)?.name ?? home.status.forecast?.key?.name;
  return waits && name ? [{ key: 'delivered', text: landsWords(locale, home.today).named(name, [deliveryWords(locale, home.today, waits).line]) }] : [];
}

/** How many of the reasons stand on the page. All of them are behind "How we know". */
const REASONS = 2;

/** How the project stands and why, against what was promised in time and in money. `leads`: its words are the page's large thing already. */
export function Standing({ home, leads, preview = false }: { home: Stood; leads: boolean; /** The managers are reading the sponsor's page. */ preview?: boolean }) {
  const { layout, locale } = useLook();
  const say = useSponsorWords();
  const says = useStanding(home);
  const start = useStart();
  const phone = layout === 'phone';
  const { updated, timeZone } = home.status;
  const why = [...deliveryOf(locale, home), ...reasonsOf(locale, home.status, say).slice(0, REASONS)];
  const lanes = lanesOf(home, start);
  const reasons = why.map((line) => (
    <Words key={line.key} as={leads ? 'body' : 'note'} weight={leads ? '500' : undefined} tone={leads ? 'ink' : 'mute'}>
      {line.text}
      {line.source ? (
        <Words as="small" tone="mute" piece>
          {`  ${isolate(line.source)}`}
        </Words>
      ) : null}
    </Words>
  ));
  return (
    <View>
      <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: phone ? 'flex-start' : 'center', columnGap: 40, rowGap: 10 }}>
        <View style={{ flexShrink: 1, gap: 4 }}>
          {leads ? null : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {says.stone ? <Stone state={says.stone} size={phone ? 1.25 : 1.6} /> : null}
              <Words as="title" heading={2} style={{ flexShrink: 1 }}>
                {spoken(says)}
              </Words>
            </View>
          )}
          {reasons}
          {leads && !reasons.length ? (
            <Words as="note" tone="mute">
              {updatedLine(locale, updated.at, timeZone, updated.on)}
            </Words>
          ) : null}
        </View>
        <Acts>
          <WaysIn preview={preview} small={phone} />
        </Acts>
      </View>
      {home.status.note ? <TheNote note={home.status.note} /> : null}
      {lanes.length ? (
        <View style={{ marginTop: phone ? 24 : 32 }}>
          <Post lanes={lanes} />
        </View>
      ) : null}
    </View>
  );
}

/** Whether there is more to say of how it stands than the page's large thing. */
export const standsAlone = (home: Stood, start: string | null): boolean => !home.status.reasons.length && !home.status.note && !goLiveDelivered(home) && !lanesOf(home, start).length;

/** Behind the status: how it was reached, and the last report that was sent. */
export function WaysIn({ preview = false, small }: { preview?: boolean; small: boolean }) {
  const { go, open, projectId } = useDayPage();
  const say = useSponsorWords();
  // The managers read other reports than the sponsor does, so theirs isn't offered in the preview.
  const reports = useQuery(useTRPC().reports.list.queryOptions({ projectId, view: 'sent' }, { enabled: !preview }));
  const latest = reports.data?.reports[0];
  return (
    <>
      <Act small={small} onPress={() => open('know')}>
        {say.status.how}
      </Act>
      {latest ? (
        <Act small={small} {...go({ href: `/report/reports/${latest.id}` })}>
          {say.status.report}
        </Act>
      ) : null}
    </>
  );
}

/** What the project manager wrote beside the status, in their own words, and the status it was written under. */
function TheNote({ note }: { note: NonNullable<SponsorHome['status']['note']> }) {
  const { c, locale, m } = useLook();
  return (
    <View style={{ marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderColor: c.hair, gap: 2, maxWidth: 720 }}>
      <Words record="whole">{note.body}</Words>
      <Words as="note" tone="mute">
        {[noteMeta(locale, note), note.changedSince ? m.sponsor.note.changed : null].filter(Boolean).join(' ')}
      </Words>
    </View>
  );
}

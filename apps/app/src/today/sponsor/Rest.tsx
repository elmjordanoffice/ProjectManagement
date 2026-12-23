import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Slips, useSlipList } from '../../drawings';
import { Act, Acts, Col, Cols, DatedRow, Facts, Heading, Lines, ListPanel, Row, Rows, useLook, usePage, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { registerHref } from '../../registers/registerHref';
import { lineWords } from '../../since/lines';
import type { SponsorHome } from '../../status/data';
import { topRisks } from '../../status/words';
import { useDayPage } from '../day';
import { useSince } from '../useSince';
import { useSponsorWords } from './Asks';
import { everyDate, otherDates } from './sponsor';

/** The dates the contract sets, beside what could move them and what changed since the last visit. */
export function DatesAndRisks({ home }: { home: SponsorHome }) {
  const { wide } = usePage();
  const { layout, scale } = useLook();
  const say = useSponsorWords();
  const dates = otherDates(home.milestones, say.dates.pace);
  const risks = useRisks(home);
  const news = useNews(home);
  const { follow } = useSince(useDayPage());
  const aside = risks.length > 0 || news.length > 0;
  // Under the dates, there is room for the two of them side by side on a tablet.
  const across = !wide && layout !== 'phone' && scale < 1.3 && risks.length > 0 && news.length > 0;
  const share = across ? { flex: 1, minWidth: 0 } : undefined;
  if (!dates.length && !aside) return null;
  return (
    <Cols>
      {dates.length ? (
        <Col of={aside ? 7 : 12}>
          <Dates home={home} />
        </Col>
      ) : null}
      {aside ? (
        <Col of={dates.length ? 5 : 12}>
          <View style={{ paddingStart: wide && dates.length ? 40 : 0, flexDirection: across ? 'row' : 'column', gap: layout === 'phone' ? 36 : 40 }}>
            {risks.length ? (
              <View style={share}>
                <Risks of={risks} />
              </View>
            ) : null}
            {news.length ? (
              <View style={share}>
                <News of={news} follow={follow} />
              </View>
            ) : null}
          </View>
        </Col>
      ) : null}
    </Cols>
  );
}

/** The way to the whole of a list, under the part of it that stands on the page. */
const Below = ({ children }: { children: ReactNode }) => (
  <View style={{ marginTop: 6 }}>
    <Acts>{children}</Acts>
  </View>
);

function Dates({ home }: { home: SponsorHome }) {
  const { open, over, shut, today } = useDayPage();
  const say = useSponsorWords();
  const dates = otherDates(home.milestones, say.dates.pace);
  const every = everyDate(home.milestones);
  const planned = dates.some((d) => d.lands && !d.note);
  return (
    <View role="region" aria-label={say.dates.title}>
      <Heading>{say.dates.title}</Heading>
      {planned ? (
        <Words as="note" tone="mute" style={{ marginTop: 4 }}>
          {say.dates.plan}
        </Words>
      ) : null}
      <View style={{ marginTop: 14 }}>
        <Slips today={today} label={say.dates.title} dates={dates} onList={() => open('dates')} />
      </View>
      {every && every.milestones.length > dates.length + 1 ? (
        <Below>
          <Act small onPress={() => open('dates')}>
            {say.dates.all}
          </Act>
        </Below>
      ) : null}
      {every ? <EveryDate of={every} today={today} open={over === 'dates'} onClose={shut} /> : null}
    </View>
  );
}

function EveryDate({ of, today, open, onClose }: { of: NonNullable<ReturnType<typeof everyDate>>; today: string; open: boolean; onClose: () => void }) {
  return <ListPanel {...useSlipList({ today, ...of })} open={open} onClose={onClose} />;
}

type Entry = ReturnType<typeof useRisks>[number];

/** The confirmed risks that are open. Nothing can make a finished project worse. */
function useRisks({ status }: SponsorHome) {
  const { projectId } = useDayPage();
  const entries = useQuery(useTRPC().registers.entries.queryOptions({ projectId, view: 'risks' }));
  return (status.shown === 'finished' ? [] : (entries.data?.entries ?? [])).filter((e) => e.kind === 'risk' && e.state === 'confirmed' && e.open);
}

/** The three risks that matter most, each with what is planned for it, who looks after it and when it is looked at again. */
function Risks({ of }: { of: readonly Entry[] }) {
  const { go } = useDayPage();
  const say = useSponsorWords();
  const top = topRisks(of);
  return (
    <View role="region" aria-label={say.worse.title}>
      <Heading>{say.worse.title}</Heading>
      <Rows>
        {top.map((risk) => {
          const planned = 'response' in risk.fields ? (risk.fields.response?.trim() ?? '') : '';
          return (
            <Row
              key={risk.id}
              name={risk.title}
              note={
                <Lines
                  of={[
                    planned ? (
                      <Words key="planned" as="note" tone="mute" record>
                        {planned}
                      </Words>
                    ) : (
                      say.worse.nothing
                    ),
                    <Facts key="who" of={[risk.owner?.onProject ? say.owner(risk.owner.name) : say.worse.noOwner, risk.reviewOn ? say.review(risk.reviewOn) : null]} />,
                  ]}
                />
              }
              open={go({ href: registerHref('risks', risk.id) })}
            />
          );
        })}
      </Rows>
      {of.length > top.length ? (
        <Below>
          <Act small {...go({ href: registerHref('risks') })}>
            {say.allRisks(of.length)}
          </Act>
        </Below>
      ) : null}
    </View>
  );
}

/** What changed since their last visit. The managers' own visits aren't the sponsor's, so the preview has none. */
export function useNews({ preview }: Pick<SponsorHome, 'preview'>) {
  const { list } = useSince(useDayPage());
  return preview ? [] : (list.data?.lines ?? []);
}

/** How many of the changes stand on the page. */
const NEWS = 3;

/** What changed since the sponsor last looked, the newest first. */
function News({ of, follow }: { of: NonNullable<ReturnType<typeof useSince>['list']['data']>['lines']; follow: ReturnType<typeof useSince>['follow'] }) {
  const { locale } = useLook();
  const { open, today } = useDayPage();
  const say = useSponsorWords();
  return (
    <View role="region" aria-label={say.since.title}>
      <Heading>{say.since.title}</Heading>
      <Rows>
        {of.slice(0, NEWS).map((line) => (
          <DatedRow key={line.id} when={{ on: line.overdueOn ?? line.day }} today={today} name={<Words weight="500">{lineWords(locale, line).text}</Words>} note={line.who} open={{ onPress: () => follow(line) }} />
        ))}
      </Rows>
      <Below>
        <Act small onPress={() => open('since')}>
          {say.since.all}
        </Act>
      </Below>
    </View>
  );
}

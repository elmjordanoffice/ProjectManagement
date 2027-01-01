import { meetingWords } from '@almodeer/i18n';
import { useInFrame, useLook } from '@/kit';
import { HomeView } from '@/meetings/HomeView';
import type { MeetingsHome } from '@/meetings/types';
import { page, type Stories } from '../story';
import { HOMES, TODAY, ZONE } from './meetingsRecords';
import { inFrame } from './p3Frame';

/** Run, Meetings, as each person who reads it finds it. */

type Reader = Parameters<typeof inFrame>[0]['reader'];

function Home({ home, finished }: { home: MeetingsHome; finished?: boolean }) {
  const { locale, m } = useLook();
  useInFrame({ name: m.nav.meetings });
  return <HomeView w={meetingWords(locale, { today: TODAY, zone: ZONE })} home={home} finished={finished} onPropose={() => undefined} onAllPast={() => undefined} />;
}

const as = (home: MeetingsHome, reader: Reader = 'manager', finished = false) => page(() => inFrame({ here: { space: 'run', page: 'meetings' }, reader }, <Home home={home} finished={finished} />));

const stories: Stories = {
  /** A meeting today, and what is being arranged beside it. */
  today: as(HOMES.today),
  now: as(HOMES.now),
  /** Yousef's own, which everybody who is needed can make. */
  book: as(HOMES.book, 'team'),
  /** The client is asked about two. */
  answer: as(HOMES.answer, 'client'),
  next: as(HOMES.next),
  arranging: as(HOMES.arranging),
  finding: as(HOMES.finding),
  stuck: as(HOMES.stuck),
  first: as(HOMES.first),
  between: as(HOMES.between),
  invited: as(HOMES.invited, 'sponsor'),
  finished: as(HOMES.finished, 'manager', true),
  /** Long names, two at once, a day past its hours, an Arabic purpose, six past ones. */
  busy: as(HOMES.busy),
};

export default stories;

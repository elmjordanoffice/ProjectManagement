import { View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Act, Loading, NotLoaded, Row, Rows, Tile, useLook, Words } from '../../kit';
import { WriteTo } from '../../matters/WriteTo';
import { useDayPage } from '../day';
import { faceOf } from '../faces';
import { Kept } from '../hand/Passes';
import { whoToAsk } from './party';
import { usePartyWords, type PartyReads } from './usePartyDay';

const FEW = 4;

type Reads = Pick<PartyReads, 'papers' | 'people'>;

/** One they know of without being given it to read isn't shared with them. */
const papersOf = ({ papers }: Reads) => (papers.data ?? []).filter((d) => d.access === 'content');

function usePeople({ people }: Reads) {
  const { me } = useDayPage();
  return whoToAsk(people.data?.parties ?? []).filter((p) => p.name !== me);
}

/** Which of the two there is: a part with nothing in it isn't there. */
export function useAround(reads: Reads): { papers: boolean; people: boolean } {
  const people = usePeople(reads);
  return { papers: papersOf(reads).length > 0 || reads.papers.isError || reads.papers.isPending, people: people.length > 0 || reads.people.isError || reads.people.isPending };
}

/** The documents that were shared with the reader, beside who to ask, unless one of them has its place already. */
export function Around({ reads, placed }: { reads: Reads; placed?: 'papers' | 'people' | null }) {
  const there = useAround(reads);
  const [papers, people] = [there.papers && placed !== 'papers', there.people && placed !== 'people'];
  const size: TileSize = papers && people ? 'half' : 'full';
  return (
    <>
      {papers ? (
        <Kept key="papers" id="papers">
          <PapersTile reads={reads} size={size} />
        </Kept>
      ) : null}
      {people ? (
        <Kept key="people" id="people">
          <PeopleTile reads={reads} size={size} />
        </Kept>
      ) : null}
    </>
  );
}

export function PapersTile({ reads, size }: { reads: Reads; size: TileSize }) {
  const { m } = useLook();
  const { go } = useDayPage();
  const say = usePartyWords();
  const papers = papersOf(reads);
  return (
    <Tile size={size} name={say.papers.title} open={papers.length > FEW ? { words: say.papersAll(papers.length), ...go({ href: '/plan/documents' }) } : undefined}>
      <View style={{ marginTop: 4 }}>
        {reads.papers.isPending ? (
          <Loading blocks={[{ kind: 'rows', count: 2 }]} />
        ) : reads.papers.isError ? (
          <NotLoaded error={reads.papers.error} onRetry={() => void reads.papers.refetch()} />
        ) : (
          <Rows>
            {papers.slice(0, FEW).map((d) => (
              <Row key={d.id} name={d.title} note={m.documentKinds[d.kind]} open={go({ href: `/plan/documents/${d.id}` })} caret />
            ))}
          </Rows>
        )}
      </View>
    </Tile>
  );
}

export function PeopleTile({ reads, size }: { reads: Reads; size: TileSize }) {
  const { me } = useDayPage();
  const say = usePartyWords();
  const people = usePeople(reads);
  return (
    <Tile size={size} name={say.people.title}>
      <View style={{ marginTop: 4 }}>
        {reads.people.isPending ? (
          <Loading blocks={[{ kind: 'rows', count: 2 }]} />
        ) : reads.people.isError ? (
          <NotLoaded error={reads.people.error} onRetry={() => void reads.people.refetch()} />
        ) : (
          <Rows>
            {people.map((p) => (
              <Row
                key={p.id}
                face={<Face {...faceOf({ name: p.name, side: 'internal' }, me)} size="small" />}
                name={p.name}
                note={p.roleTitle ? <Words record>{p.roleTitle}</Words> : undefined}
                end={
                  p.email ? (
                    <WriteTo to={faceOf({ name: p.name, side: 'internal' }, me)} email={p.email}>
                      {(write) => (
                        <Act small said={say.messageTo(p.name)} onPress={write}>
                          {say.people.message}
                        </Act>
                      )}
                    </WriteTo>
                  ) : undefined
                }
              />
            ))}
          </Rows>
        )}
      </View>
    </Tile>
  );
}

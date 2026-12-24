import { Linking, View } from 'react-native';
import type { TileSize } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Act, Loading, NotLoaded, Row, Rows, Tile, useLook, Words } from '../../kit';
import { useDayPage } from '../day';
import { faceOf } from '../faces';
import { whoToAsk } from './party';
import { usePartyWords, type PartyReads } from './usePartyDay';

const FEW = 4;

/** The documents that were shared with the reader, beside who to ask. A part with nothing in it isn't there. */
export function Around({ reads }: { reads: Pick<PartyReads, 'papers' | 'people'> }) {
  const { m } = useLook();
  const { go, me } = useDayPage();
  const say = usePartyWords();
  // One they know of without being given it to read isn't shared with them.
  const papers = (reads.papers.data ?? []).filter((d) => d.access === 'content');
  const people = whoToAsk(reads.people.data?.parties ?? []).filter((p) => p.name !== me);
  const [papersThere, peopleThere] = [papers.length > 0 || reads.papers.isError || reads.papers.isPending, people.length > 0 || reads.people.isError || reads.people.isPending];
  const size: TileSize = papersThere && peopleThere ? 'half' : 'full';
  const shared = papersThere ? (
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
  ) : null;
  const asked = peopleThere ? (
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
                    <Act small said={say.messageTo(p.name)} onPress={() => void Linking.openURL(`mailto:${p.email}`)}>
                      {say.people.message}
                    </Act>
                  ) : undefined
                }
              />
            ))}
          </Rows>
        )}
      </View>
    </Tile>
  ) : null;
  return (
    <>
      {shared}
      {asked}
    </>
  );
}

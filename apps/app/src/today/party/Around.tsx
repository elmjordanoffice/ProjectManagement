import { Linking, View } from 'react-native';
import { Face } from '../../drawings';
import { Act, Col, Cols, Heading, Loading, NotLoaded, Row, Rows, useLook, Words } from '../../kit';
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
  const shared = papersThere ? (
    <View role="region" aria-label={say.papers.title}>
      <Heading end={papers.length > FEW ? <Act small {...go({ href: '/plan/documents' })}>{say.papersAll(papers.length)}</Act> : undefined}>{say.papers.title}</Heading>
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
    </View>
  ) : null;
  const asked = peopleThere ? (
    <View role="region" aria-label={say.people.title}>
      <Heading>{say.people.title}</Heading>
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
    </View>
  ) : null;
  if (!shared && !asked) return null;
  return (
    <Cols apart={40}>
      {shared ? <Col of={asked ? 6 : 7}>{shared}</Col> : null}
      {asked ? <Col of={shared ? 6 : 7}>{asked}</Col> : null}
    </Cols>
  );
}

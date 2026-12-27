import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import { keepTogether } from '@almodeer/i18n';
import { useLook } from '../look';
import { useSheet } from '../Paper';
import { useGrowth } from '../useGrowth';
import { Words } from '../Words';
import { HitWords } from './HitWords';
import { stretches, type Hit } from './runs';

type Node = ComponentRef<typeof View>;

/** Words of the document with every place marked that was looked for. */
const WithHits = ({ of, hits }: { of: string; hits: readonly Hit[] }) =>
  stretches(of, [], hits).flatMap((s) => {
    let at = s.start;
    return s.runs.map((r) => {
      const from = at;
      at += r.text.length;
      return r.hit ? <HitWords key={from} of={r.text} hit={r.hit} at={from} /> : keepTogether(r.text);
    });
  });

/** The document's own title. */
export function SheetTitle({ children, hits = [], quiet = false }: { children: string; hits?: readonly Hit[] | undefined; /** The line that the document opens with is its largest thing, not its name. */ quiet?: boolean }) {
  const { title, words } = useSheet();
  const as = quiet ? 'name' : 'title';
  const grows = useGrowth(words, [{ words: children, as }]);
  return (
    <Words as={as} heading={title} landing grows={grows}>
      {hits.length ? <WithHits of={children} hits={hits} /> : children}
    </Words>
  );
}

/** Where a page of the document starts, across the sheet from edge to edge. */
export function PageStart({ children, within = false }: { children: string; /** It falls among the clauses of one part, which go on under it. */ within?: boolean }) {
  const { c } = useLook();
  const { inside } = useSheet();
  const line = <View style={{ flex: 1, height: 1, backgroundColor: c.hair }} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: within ? 28 : 40, marginBottom: within ? 12 : 0, marginHorizontal: -inside }}>
      {line}
      <Words as="small" weight="500" tone="mute" piece>
        {children}
      </Words>
      {line}
    </View>
  );
}

/** The name of a part of the document, 40 under the part before it. */
export function SheetHeading({ children, hits = [], ref }: { children: string; hits?: readonly Hit[] | undefined; ref?: Ref<Node> }) {
  const { layout } = useLook();
  const { title, words } = useSheet();
  const grows = useGrowth(words, [{ words: children, as: 'name' }]);
  return (
    <View ref={ref} style={{ marginTop: layout === 'phone' ? 32 : 40 }}>
      <Words as="name" heading={title === 1 ? 2 : 3} landing grows={grows}>
        {hits.length ? <WithHits of={children} hits={hits} /> : children}
      </Words>
    </View>
  );
}

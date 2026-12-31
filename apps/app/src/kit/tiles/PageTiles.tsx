import { View } from 'react-native';
import { corner, tileLift } from '@almodeer/tokens';
import { edge } from '../edge';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { PageTile, PageTilesProps } from './contract';
import { OnTile, useTiled } from './look';

const RADIUS = 22;

/**
 * A space's pages on a phone, right under the line at the head of its home: two to a row, and one where the letters are large.
 * Where their number is odd the first has a row to itself, so that none is left with a hole beside it.
 */
export function PageTiles({ label, pages }: PageTilesProps) {
  const { scale } = useLook();
  const { space } = useTiled();
  const single = scale > 1.3;
  const odd = pages.length % 2 === 1;
  return (
    <View role="list" aria-label={label} style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: space.gap - 2 }}>
      {pages.map(({ key, ...page }, i) => (
        <View key={key} role="listitem" style={{ flexBasis: single || (odd && i === 0) ? '100%' : '45%', flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
          <OnTile tone="plain">
            <One {...page} />
          </OnTile>
        </View>
      ))}
    </View>
  );
}

function One({ name, href, fact, needs = false }: Omit<PageTile, 'key'>) {
  const { appearance } = useLook();
  const { soft, line } = useTiled();
  return (
    <Ground of="paper" style={[{ flexGrow: 1, borderRadius: RADIUS, ...corner }, line ? edge(line) : { boxShadow: tileLift[appearance].tile }]}>
      <Target to={{ href }} ring="inside" style={({ hovered }) => ({ flexGrow: 1, minHeight: 76, paddingHorizontal: 14, paddingVertical: 12, borderRadius: RADIUS, ...corner, gap: 4, backgroundColor: hovered ? soft : undefined })}>
        <Words weight="600">{name}</Words>
        {fact ? (
          <Words as="small" weight="400" tone={needs ? 'ink' : 'mute'}>
            {fact}
          </Words>
        ) : null}
      </Target>
    </Ground>
  );
}

/** What stands beside a sheet as cards, one under the other: how it is set up, what is worth knowing of it, and giving it away. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { corner, leadLight, spaceOf } from '@almodeer/tokens';
import { edge } from '../edge';
import { Ground } from '../Ground';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { OnTile, useTiled } from '../tiles/look';
import { Words, type TextNode } from '../Words';

/** Between two of them. */
const APART = 12;

export const BesideCards = ({ children }: { children: ReactNode }) => <View style={{ gap: APART }}>{children}</View>;

export interface BesideCardProps {
  title: string;
  /** The one that matters most, on black. The page has no other. */
  leads?: boolean;
  /** Where the keyboard is put on its title (`useLanding`). */
  place?: string;
  children?: ReactNode;
}

export function BesideCard({ leads = false, ...rest }: BesideCardProps) {
  if (!leads) return <Laid {...rest} />;
  return (
    <OnTile tone="lead">
      <OnBlack {...rest} />
    </OnTile>
  );
}

function Laid(props: Omit<BesideCardProps, 'leads'>) {
  const { lift } = useLook();
  return (
    <Ground of="raised" style={{ boxShadow: lift, ...shape(useLook().layout) }}>
      <Inside {...props} />
    </Ground>
  );
}

function OnBlack(props: Omit<BesideCardProps, 'leads'>) {
  const { appearance, layout, plain, rtl } = useLook();
  const { line } = useTiled();
  return (
    <Ground of="paper" style={[shape(layout), line ? edge(line) : null, plain ? null : { backgroundImage: leadLight(appearance, rtl) }]}>
      <Inside {...props} />
    </Ground>
  );
}

const shape = (layout: ReturnType<typeof useLook>['layout']) => {
  const { card, pad } = spaceOf(layout);
  return { borderRadius: card, ...corner, paddingHorizontal: pad, paddingTop: pad - 4, paddingBottom: pad };
};

function Inside({ title, place, children }: Omit<BesideCardProps, 'leads'>) {
  const node = usePlace<TextNode>(place);
  return (
    <>
      <Words as="name" weight="600" heading={2} landing ref={node}>
        {title}
      </Words>
      {children}
    </>
  );
}

import { Component, createRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { putOn } from '../../kit/parts/landing';
import type { KeptProps, PassesProps } from './contract';
import type { Passing, Snap } from './passing';
import { Shield } from './shield';

const inPlace = { display: 'contents' } as const;

/** One thing of the page, whatever its place is: by its name it is found again after the page has gone on. */
export const Kept = ({ id, as = 'tile', children }: KeptProps) => (
  <View {...{ dataSet: { kept: id, as } }} style={inPlace}>
    {children}
  </View>
);

/** The same for a line in a tile. */
export const line = (id: string): object => ({ dataSet: { kept: id, as: 'line' } });

/** One part of the thing in hand that gives way to the next. */
export const scope = (id: string): object => ({ dataSet: { scope: id } });

/** The page before it went on: how everything stood, once the engine is here, and whether the keyboard was on it. */
interface Before {
  stood: Snap | null;
  held: boolean;
}

/**
 * Holds the tiles of a page that goes on by itself: whenever `when` changes, what was answered leaves, and what stays is seen on
 * its way to where it stands now (`passing.ts`, which comes once the page is there; until then the page is simply what it is).
 */
export class Passes extends Component<PassesProps> {
  private readonly box = createRef<ComponentRef<typeof View>>();
  private readonly shield = new Shield();
  private passing: Passing | null = null;

  private node = () => this.box.current as unknown as HTMLElement | null;

  override componentDidMount(): void {
    this.shield.starts();
    void import('./passing').then(
      ({ Passing }) => {
        const node = this.node();
        if (node) this.passing = new Passing(node);
      },
      () => undefined,
    );
  }

  override getSnapshotBeforeUpdate(was: PassesProps): Before | null {
    if (was.when === this.props.when) return null;
    return { stood: this.passing?.stands() ?? null, held: !!this.node()?.contains(document.activeElement) };
  }

  override componentDidUpdate(_was: PassesProps, _state: unknown, before: Before | null): void {
    if (!before) return;
    this.shield.goes();
    if (before.stood) this.passing!.goes(before.stood, this.props.still);
    // What the keyboard was on has gone: it goes on to the next thing, by its heading.
    if (before.held && document.activeElement === document.body) {
      const next = this.node()?.querySelector<HTMLElement>('[data-as="hand"] [role="heading"], [data-as="calm"] [role="heading"]');
      if (next) putOn(next, true);
    }
  }

  override componentWillUnmount(): void {
    this.shield.ends();
    this.passing?.ends();
  }

  override render() {
    return (
      <View ref={this.box} style={inPlace}>
        {this.props.children}
      </View>
    );
  }
}

import { Component, createRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { web } from '../../ui/web';
import type { DealsProps, FrontPlaceProps } from './contract';
import type { Dealing, Stood } from './dealing';

/** This long after the stack is there, in milliseconds, what makes its cards move is fetched, unless it is pressed sooner. */
const STILL = 1500;

/** A stack of cards. When it is drawn otherwise each card finds its way from where it was seen to where it stands (`dealing.ts`). */
export class Deals extends Component<DealsProps> {
  private readonly box = createRef<ComponentRef<typeof View>>();
  private dealing: Dealing | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;

  private node = () => this.box.current as unknown as HTMLElement | null;
  private bring = () => {
    this.waits(false);
    void import('./dealing').then(
      ({ Dealing }) => {
        const node = this.node();
        if (node) this.dealing = new Dealing(node, () => this.props);
      },
      () => undefined,
    );
  };
  private waits(on: boolean): void {
    clearTimeout(this.wait);
    for (const what of ['pointerdown', 'focusin']) this.node()?.removeEventListener(what, this.bring);
    if (!on) return;
    this.wait = setTimeout(this.bring, STILL);
    for (const what of ['pointerdown', 'focusin']) this.node()?.addEventListener(what, this.bring);
  }

  override componentDidMount(): void {
    this.waits(true);
  }

  override getSnapshotBeforeUpdate(was: DealsProps): Stood | null {
    return was.when === this.props.when ? null : (this.dealing?.stands() ?? null);
  }

  override componentDidUpdate(_was: DealsProps, _state: unknown, stood: Stood | null): void {
    if (stood) this.dealing!.goes(stood);
  }

  override componentWillUnmount(): void {
    this.waits(false);
    this.dealing?.leaves();
  }

  override render() {
    return (
      <View ref={this.box} style={this.props.style}>
        {this.props.children}
      </View>
    );
  }
}

/** The place of a card in its stack, for what moves it there. */
export const placed = (place: 'waits' | 'under' | 'said' | 'none', id: string): object => ({ dataSet: { deals: place, dealt: id } });
export const answers = (id: string): object => ({ dataSet: { answer: id } });

/** Where the front card stands. What takes it along with a thumb takes it sideways, and leaves the page its scrolling. */
export const FrontPlace = ({ id, lifts, children }: FrontPlaceProps) => (
  <View key={id} {...{ dataSet: { deals: 'front', dealt: id } }} style={[{ flexGrow: 1 }, lifts ? web({ touchAction: 'pan-y' }) : null]}>
    {children}
  </View>
);

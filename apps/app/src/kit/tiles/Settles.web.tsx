import { Component, createRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import type { SettlesProps } from './contract';
import type { Settling, Stood } from './settling';

/**
 * The foot of a tile, whose press has an answer in its place. When it is drawn otherwise, what stays in it moves to its new
 * place, what comes is seen as it comes, and a question that was asked is seen on its way to whom it was asked of
 * (`settling.ts`, which is brought by the first press on it).
 */
export class Settles extends Component<SettlesProps> {
  private readonly box = createRef<ComponentRef<typeof View>>();
  private settling: Settling | null = null;
  private asked = false;

  private node = () => this.box.current as unknown as HTMLElement;
  private bring = () => {
    if (this.asked) return;
    this.asked = true;
    void import('./settling').then(
      ({ Settling }) => {
        this.settling = new Settling();
      },
      () => {
        this.asked = false;
      },
    );
  };

  override componentDidMount(): void {
    for (const what of ['pointerdown', 'focusin']) this.node().addEventListener(what, this.bring);
  }

  override getSnapshotBeforeUpdate(was: SettlesProps): Stood | null {
    return was.when === this.props.when ? null : (this.settling?.stands(this.node()) ?? null);
  }

  override componentDidUpdate(_was: SettlesProps, _state: unknown, stood: Stood | null): void {
    if (stood) this.settling!.goes(this.node(), stood, this.props);
  }

  override componentWillUnmount(): void {
    for (const what of ['pointerdown', 'focusin']) this.node().removeEventListener(what, this.bring);
    this.settling?.ends();
  }

  override render() {
    return (
      <View ref={this.box} style={this.props.style}>
        {this.props.children}
      </View>
    );
  }
}

/** What of the tile finds its own way when its foot is drawn otherwise: a part of the foot, each thing in it, or a tick on a face. */
export const settles = (what: 'part' | 'each' | 'tick', id = ''): object => ({ dataSet: { [what === 'tick' ? 'tick' : 'settles']: what === 'tick' ? id : what } });

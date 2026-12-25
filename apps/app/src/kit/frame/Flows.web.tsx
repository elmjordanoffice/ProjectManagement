import { Component } from 'react';
import type { FlowsProps } from './Flows';
import type { Flowing, Stood } from './flowing';

/** This long after the bar is there, in milliseconds, what makes its dark place flow is fetched, unless a thumb comes sooner. */
const STILL = 1500;

/** Draws nothing itself: it sees the bar before and after another tab is the one, and shows the way between (`flowing.ts`). With less motion the place is there at once. */
export class Flows extends Component<FlowsProps> {
  private flowing: Flowing | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;
  private bar: HTMLElement | null = null;

  private bring = () => {
    this.waits(false);
    void import('./flowing').then(
      ({ Flowing }) => {
        if (!this.bar) return;
        this.flowing = new Flowing(this.bar);
        this.flowing.whole = this.whole();
      },
      () => undefined,
    );
  };
  private waits(on: boolean): void {
    clearTimeout(this.wait);
    this.bar?.removeEventListener('pointerdown', this.bring);
    if (!on) return;
    this.wait = setTimeout(this.bring, STILL);
    this.bar?.addEventListener('pointerdown', this.bring);
  }
  private whole = () => !this.props.small && !this.props.still;

  override componentDidMount(): void {
    this.bar = this.props.bar.current as unknown as HTMLElement;
    this.waits(true);
  }

  override getSnapshotBeforeUpdate(was: FlowsProps): Stood | null {
    return was.on === this.props.on ? null : (this.flowing?.stands() ?? null);
  }

  override componentDidUpdate(was: FlowsProps, _state: unknown, stood: Stood | null): void {
    if (!this.flowing) return;
    this.flowing.whole = this.whole();
    if (stood && this.flowing.whole) this.flowing.goes(stood);
    else if (was.on !== this.props.on || !this.flowing.whole) this.flowing.ends();
  }

  override componentWillUnmount(): void {
    this.waits(false);
    this.flowing?.leaves();
    this.bar = null;
  }

  override render() {
    return null;
  }
}

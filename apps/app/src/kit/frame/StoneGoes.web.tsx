import { Component } from 'react';
import type { StoneGoesProps } from './StoneGoes';
import type { StoneGoing } from './stoneGoing';
import type { Flying } from './stoneWay';

/** This long after the page is there, in milliseconds, what makes the stone go is fetched, unless something is pressed sooner. */
const STILL = 1500;
const PRESSES = ['pointerdown', 'keydown'] as const;

/**
 * Draws nothing itself: when Deputy's panel opens or goes, its stone is seen on its way between the button and the panel's title
 * (`stoneGoing.ts`). It stands before the panel, so it sees where that is at rest before it starts to move.
 */
export class StoneGoes extends Component<StoneGoesProps> {
  private going: StoneGoing | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;
  private here = false;

  private bring = () => {
    this.waits(false);
    void import('./stoneGoing').then(
      ({ StoneGoing }) => {
        if (this.here) this.going = new StoneGoing();
      },
      () => undefined,
    );
  };
  private waits(on: boolean): void {
    clearTimeout(this.wait);
    for (const what of PRESSES) window.removeEventListener(what, this.bring, true);
    if (!on) return;
    this.wait = setTimeout(this.bring, STILL);
    for (const what of PRESSES) window.addEventListener(what, this.bring, true);
  }

  override componentDidMount(): void {
    this.here = true;
    this.waits(true);
  }

  override getSnapshotBeforeUpdate(was: StoneGoesProps): Flying | null {
    return was.open === this.props.open ? null : (this.going?.stands() ?? null);
  }

  override componentDidUpdate(was: StoneGoesProps, _state: unknown, from: Flying | null): void {
    const { open, phone, still } = this.props;
    if (!this.going || was.open === open) return;
    if (still) this.going.ends();
    else if (open) this.going.comes(from, phone);
    else this.going.returns(from, phone);
  }

  override componentWillUnmount(): void {
    this.here = false;
    this.waits(false);
    this.going?.ends();
  }

  override render() {
    return null;
  }
}

import { createRef, PureComponent, type ComponentRef } from 'react';
import { View } from 'react-native';
import { rulerCentre, type RulerMoving } from '@almodeer/charts';
import type { RulerBandProps, RulerHand } from './RulerBand';
import { RulerDays, type RulerDrawn } from './RulerDays';
import type { ROLLS } from './rolling';
import type { RulerRolls } from './rulerRolls';

/**
 * The days of a ruler under their mark. They go with the hand and run on when it lets go of them, and they go to every other day
 * that the page gives (`rulerRolls.ts`, fetched once the ruler is there). Until then, and with less motion, they go a day at a time.
 */
export class RulerBand extends PureComponent<Omit<RulerBandProps, 'ref'>, { moving: RulerMoving | null }> implements RulerHand {
  override state: { moving: RulerMoving | null } = { moving: null };
  private readonly box = createRef<ComponentRef<typeof View>>();
  private rolls: RulerRolls | null = null;
  private drawn: RulerDrawn | null = null;
  private here = false;

  private readonly onDrawn = (drawn: RulerDrawn) => {
    this.drawn = drawn;
  };
  private readonly show = (moving: RulerMoving | null) => {
    if (this.here) this.setState({ moving });
  };

  takes(): number | null {
    return this.props.still ? null : (this.rolls?.takes() ?? null);
  }
  follows(day: number): void {
    this.rolls?.follows(day);
  }
  lets(speed: number, how: keyof typeof ROLLS): void {
    this.rolls?.lets(speed, how);
  }

  private tells(): void {
    const { width, still, rtl, today, value } = this.props;
    this.rolls?.stands({ to: this.drawn && width > 0 ? rulerCentre(this.drawn.room, { today: this.drawn.data.today, value }) : null, width, still, rtl, today, moving: this.state.moving });
  }

  override componentDidMount(): void {
    this.here = true;
    void import('./rulerRolls').then(
      ({ RulerRolls }) => {
        if (!this.here) return;
        this.rolls = new RulerRolls(
          () => this.box.current as unknown as HTMLElement,
          () => this.drawn!,
          this.show,
        );
        this.tells();
      },
      () => undefined,
    );
  }

  override componentDidUpdate(): void {
    this.tells();
  }

  override componentWillUnmount(): void {
    this.here = false;
    this.rolls?.ends();
  }

  override render() {
    const { width: _width, still: _still, rtl: _rtl, ...days } = this.props;
    return (
      <View ref={this.box} style={{ overflow: 'hidden' }}>
        <RulerDays {...days} moving={this.state.moving} onDrawn={this.onDrawn} />
      </View>
    );
  }
}

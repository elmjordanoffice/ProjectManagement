import { Component, type ReactNode, type RefObject } from 'react';
import { movement } from '@almodeer/tokens';
import { isWeb } from '../../ui/web';
import { LEAVING } from '../frame/smooth';
import type { TargetNode } from '../Target';
import { asItLooked } from './looked';

interface Yielding {
  look: 'go' | 'line' | 'off';
  still: boolean;
  /** The button. */
  of: RefObject<TargetNode | null>;
  children: ReactNode;
}

/**
 * The page's orange button as a panel's takes its place, and as it comes back. It is what it is at once, and what it was
 * fades out over it. In the apps, and with less motion, it only changes.
 */
export class Yields extends Component<Yielding> {
  private node = () => this.props.of.current as unknown as HTMLElement | null;

  override getSnapshotBeforeUpdate({ look: was }: Yielding): { looked: HTMLElement; strong: number } | null {
    const { look, still } = this.props;
    const node = this.node();
    if (!isWeb || still || !node || was === look || was === 'off' || look === 'off') return null;
    // Turned round on its way, it goes on from as strong as it is seen.
    const before = node.querySelector(`:scope > [${LEAVING}]`);
    const strong = before ? 1 - Number(getComputedStyle(before).opacity) : 1;
    before?.remove();
    return { looked: asItLooked(node), strong };
  }

  override componentDidUpdate(_was: Yielding, _state: unknown, was: { looked: HTMLElement; strong: number } | null): void {
    const node = this.node();
    if (!was || !node) return;
    const { looked, strong } = was;
    looked.setAttribute(LEAVING, '');
    looked.setAttribute('aria-hidden', 'true');
    looked.inert = true;
    Object.assign(looked.style, { position: 'absolute', inset: '0 auto auto 0', width: `${node.offsetWidth}px`, height: `${node.offsetHeight}px`, margin: `${-node.clientTop}px 0 0 ${-node.clientLeft}px`, maxWidth: 'none', pointerEvents: 'none' });
    node.append(looked);
    looked.animate([{ opacity: strong }, { opacity: 0 }], { duration: movement.quick, easing: 'linear', fill: 'forwards' }).onfinish = () => looked.remove();
  }

  override render() {
    return this.props.children;
  }
}

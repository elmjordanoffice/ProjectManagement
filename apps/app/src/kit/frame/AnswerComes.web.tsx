import { Component, createRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { web } from '../../ui/web';
import type { AnswerComesProps } from './AnswerComes';
import type { AnswerComing } from './answerComing';

/**
 * The place of an answer: what it stands in grows with it, it is seen to come, and a line is drawn under the words that answer
 * (`answerComing.ts`, fetched while the question is read).
 */
export class AnswerComes extends Component<AnswerComesProps> {
  private readonly box = createRef<ComponentRef<typeof View>>();
  private coming: AnswerComing | null = null;
  private here = false;

  private node(): HTMLElement {
    return this.box.current as unknown as HTMLElement;
  }

  override componentDidMount(): void {
    this.here = true;
    void import('./answerComing').then(
      ({ AnswerComing }) => {
        if (this.here) this.coming = new AnswerComing();
      },
      () => undefined,
    );
  }

  override getSnapshotBeforeUpdate(was: AnswerComesProps): null {
    if (was.when !== this.props.when) this.coming?.changes(this.node(), was.when === null);
    return null;
  }

  override componentDidUpdate(was: AnswerComesProps): void {
    const { when, still } = this.props;
    if (was.when !== when) this.coming?.changed(this.node(), when !== null, still);
  }

  override componentWillUnmount(): void {
    this.here = false;
    this.coming?.ends();
  }

  override render() {
    const { when: _when, still: _still, ...place } = this.props;
    return <View {...place} ref={this.box} />;
  }
}

/** The line under the words that answer, by which `answerComing.ts` finds them. It stands below the box of their letters, clear of every tail, in the room between two lines. */
export const underlined = (colour: string): object => ({
  dataSet: { answers: '' },
  style: web({ backgroundImage: `linear-gradient(${colour}, ${colour})`, backgroundRepeat: 'no-repeat', backgroundPosition: '0 100%', backgroundSize: '100% 2.5px', paddingBottom: 3 }),
});

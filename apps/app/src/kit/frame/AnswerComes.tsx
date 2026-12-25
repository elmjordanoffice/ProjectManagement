import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

export interface AnswerComesProps extends Omit<ViewProps, 'children'> {
  /** What is there now: when it is another, it comes. Null while there is no answer yet. */
  when: string | null;
  still: boolean;
  children: ReactNode;
}

/** The place of an answer. In the apps it is there at once. */
export function AnswerComes({ when: _when, still: _still, ...place }: AnswerComesProps) {
  return <View {...place} />;
}

/** The words that answer have a line under them in a browser alone, where it can be drawn close under them. */
export const underlined = (_colour: string): object => ({});

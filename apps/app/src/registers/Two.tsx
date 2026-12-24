import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Col, Cols, usePage } from '../kit';

/** Between the first part and the second, over the columns' own gutter, so that a figure at the first one's end never reads into the second. */
const AIR = 40;

/** Two parts of a page side by side, the first `of` twelve columns; under each other where the page is narrow. `narrow` keeps them beside each other there, half and half. */
export function Two({ of = 7, apart, narrow = 12, children: [first, second] }: { of?: number; apart?: number; narrow?: number; children: readonly [ReactNode, ReactNode] }) {
  const { wide } = usePage();
  return (
    <Cols apart={apart}>
      <Col of={of} narrow={narrow}>
        {first}
      </Col>
      <Col of={12 - of} narrow={narrow}>
        <View style={wide ? { paddingStart: AIR } : null}>{second}</View>
      </Col>
    </Cols>
  );
}

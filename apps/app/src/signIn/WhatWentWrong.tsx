import { View } from 'react-native';
import { signInWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { Warning } from '../kit/parts/Warning';
import type { Wrong } from './useSignIn';

/** What happened to the sign-in, and what to do. Nothing went wrong where somebody turned back themselves, so no mark says it did. */
export function WhatWentWrong({ why }: { why: Wrong['why'] }) {
  const { locale } = useLook();
  const { what, next } = signInWords(locale).wrong[why];
  return (
    <Ground of="quiet" role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 18, borderRadius: corners.choice }}>
      {why === 'cancelled' ? null : <Warning beside="note" size={18} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="note" weight="600">
          {what}{' '}
          <Words weight="400" tone="mute">
            {next}
          </Words>
        </Words>
      </View>
    </Ground>
  );
}

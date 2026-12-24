import { View } from 'react-native';
import { interpolate, signInWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Ground, useLook, Words } from '../kit';
import { Warning } from '../kit/parts/Warning';
import type { Wrong } from './useSignIn';

const NAMES = { google: 'Google', microsoft: 'Microsoft' };

/** What happened to the sign-in, and what to do. Nothing went wrong where somebody turned back themselves, so no mark says it did. */
export function WhatWentWrong({ of: { why, way } }: { of: Wrong }) {
  const { locale } = useLook();
  const { what, next } = signInWords(locale).wrong[why];
  return (
    <Ground of="quiet" role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 18, borderRadius: corners.choice }}>
      {why === 'cancelled' ? null : <Warning beside="note" size={18} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="note" weight="600">
          {way ? interpolate(what, { provider: NAMES[way] }) : what}{' '}
          <Words weight="400" tone="mute">
            {next}
          </Words>
        </Words>
      </View>
    </Ground>
  );
}

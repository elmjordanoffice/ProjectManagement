import { useState } from 'react';
import { View } from 'react-native';
import { callDayWords } from '@almodeer/i18n';
import { Act, Acts, useCopy, useLook } from '../../kit';
import { canPrint, printHtml } from '../../lib/print';

/** A brief on paper, or as text to paste into notes. What was copied says so for as long as it is what the page still says. */
export function Tools({ title, text, html }: { title: string; text: () => string; html: () => string }) {
  const { locale } = useLook();
  const w = callDayWords(locale, '');
  const { copy, byHand } = useCopy();
  const [copied, setCopied] = useState<string | null>(null);
  const now = text();
  return (
    <View style={{ gap: 8 }}>
      <Acts>
        {canPrint ? (
          <Act small onPress={() => printHtml(html(), title)}>
            {w.print}
          </Act>
        ) : null}
        <Act small onPress={() => void copy(now, w.copy.done).then((ok) => setCopied(ok ? now : null))}>
          {copied === now ? w.copy.done : w.copy.act}
        </Act>
      </Acts>
      {byHand}
    </View>
  );
}

import { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { callDayWords } from '@almodeer/i18n';
import { Act, Acts, useLook, useTell } from '../../kit';
import { canPrint, printHtml } from '../../lib/print';

/** A brief on paper, or as text to paste into notes. What was copied says so for as long as it is what the page still says. */
export function Tools({ title, text, html }: { title: string; text: () => string; html: () => string }) {
  const { locale } = useLook();
  const tell = useTell();
  const w = callDayWords(locale, '');
  const [copied, setCopied] = useState<{ words: string; kept: boolean } | null>(null);
  const now = text();
  const said = copied?.words !== now ? w.copy.act : copied.kept ? w.copy.done : w.copy.failed;
  const copy = async () => {
    const kept = await Clipboard.setStringAsync(now).then(
      () => true,
      () => false,
    );
    setCopied({ words: now, kept });
    tell(kept ? w.copy.done : w.copy.failed);
  };
  return (
    <Acts>
      {canPrint ? (
        <Act small onPress={() => printHtml(html(), title)}>
          {w.print}
        </Act>
      ) : null}
      <Act small onPress={() => void copy()}>
        {said}
      </Act>
    </Acts>
  );
}

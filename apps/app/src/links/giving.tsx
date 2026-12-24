/** What giving a paper away is made of, whichever paper it is: its link, the people it went to, how often it was opened. Almodeer sends nothing itself. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { pluralise, reportPaperWords, type Locale } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Words, type TextNode } from '../kit';
import { usePlace } from '../kit/parts/landing';
import { initialsOf } from '../ui';

/** A link that was just made. The server keeps no copy of it, so it lives only as long as the page. */
export interface Made {
  url: string;
  until: string;
}

export function Block({ title, first = false, size = 'name', place, children }: { title: string; first?: boolean; size?: 'name' | 'body'; place?: string; children?: ReactNode }) {
  const node = usePlace<TextNode>(place);
  return (
    <View style={{ marginTop: first ? 0 : 28 }}>
      <Words as={size} weight="600" heading={first ? 2 : 3} landing ref={node}>
        {title}
      </Words>
      {children}
    </View>
  );
}

export const Note = ({ ink = false, children }: { /** What somebody said, over what is said of it. */ ink?: boolean; children: string }) => (
  <Words as="note" tone={ink ? 'ink' : 'mute'}>
    {children}
  </Words>
);

/** Copies a link, and says so. False where the browser refused, so the page shows the link itself. */
export async function copied(url: string): Promise<boolean> {
  try {
    return await Clipboard.setStringAsync(url);
  } catch {
    return false;
  }
}

/** Where the browser refused to copy it, or it is shown the one time it can be. */
export function ShownLink({ url, words }: { url: string; words: string }) {
  return (
    <View testID="live-link-url">
      <Note>{words}</Note>
      <Words as="note" record="whole">
        {url}
      </Words>
    </View>
  );
}

export function People({ of, client }: { of: readonly { name: string; party: string }[]; client: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {of.map((r) => (
        <View key={`${r.name}${r.party}`} style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
          <Face initials={initialsOf(r.name)} side={client ? 'client' : 'us'} size="small" />
          <View style={{ flexShrink: 1 }}>
            <Words as="note" weight="600" record>
              {r.name}
            </Words>
            <Words as="note" tone="mute" record>
              {r.party}
            </Words>
          </View>
        </View>
      ))}
    </View>
  );
}

/** "Opened 2 times, the last on 10 March." */
export function opened(locale: Locale, date: (day: string) => string, link: { opens: number; lastOpenedOn: string | null }): string {
  const w = reportPaperWords(locale).links;
  return `${link.opens && link.lastOpenedOn ? pluralise(locale, w.opened, link.opens, { date: date(link.lastOpenedOn) }) : w.notOpened}.`;
}

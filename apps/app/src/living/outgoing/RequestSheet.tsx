/**
 * What the client reads of a paper that goes out. The one who approves it and the one who gets it see the same sheet, laid
 * out by the server as its Word and PDF files are. A payment request opens with what it asks.
 */
import { View } from 'react-native';
import { interpolate, outgoingPageWords } from '@almodeer/i18n';
import { Part, useLook, Words, type PartNote } from '../../kit';
import { LaidPart, Letterhead, SheetFoot, SheetLead, SheetTitle, type Spots } from '../../kit/sheet';
import type { OutgoingPage } from '../data';

export function RequestSheet({ page: { head, doc }, noteOf, spot }: { page: Pick<OutgoingPage, 'head' | 'doc'>; noteOf?: (key: string) => PartNote | undefined; spot?: Spots['spot'] }) {
  const { layout } = useLook();
  const w = outgoingPageWords(doc.language);
  return (
    <>
      <Part first>
        <Letterhead from={head.from} project={head.project} />
        <SheetTitle quiet={!!doc.lead}>{doc.title}</SheetTitle>
        <Words tone="mute" record style={{ marginTop: doc.lead ? 0 : 4 }}>
          {interpolate(w.for, { client: head.to })}
        </Words>
        {doc.lead ? <SheetLead>{doc.lead}</SheetLead> : null}
      </Part>
      {doc.sections.map((section, i) => {
        const key = section.key ?? String(i);
        return (
          <Part key={key} note={noteOf?.(key)}>
            <View ref={spot?.(key)}>
              <LaidPart heading={section.heading} blocks={section.blocks} />
            </View>
          </Part>
        );
      })}
      <View style={{ marginTop: layout === 'phone' ? 0 : 8 }}>
        <SheetFoot by={doc.footer}>{head.status}</SheetFoot>
      </View>
    </>
  );
}

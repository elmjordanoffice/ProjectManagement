import { packSentence, type Locale } from '@almodeer/i18n';
import type { ClosureCardData } from './data';

type Pack = Extract<ClosureCardData, { visible: true }>['packs'][number];

/** A pack's answer first, as its own page says it (section 3.2). */
export function packLine(locale: Locale, p: Pack): string {
  switch (p.state) {
    case 'draft':
      return packSentence(locale, { state: 'draft', party: p.party, items: p.items, milestones: p.milestones, flags: p.flags, done: p.done });
    case 'approved':
      return packSentence(locale, { state: 'approved', approvedOn: p.approvedOn ?? p.answerBy });
    case 'sent':
      return packSentence(locale, { state: 'sent', party: p.party, sentOn: p.sentOn ?? '', answerBy: p.answerBy });
    case 'accepted':
      return packSentence(locale, { state: 'accepted', on: p.outcomeOn ?? '', name: p.outcomeBy ?? '' });
    case 'signed':
      return packSentence(locale, { state: 'signed', on: p.outcomeOn ?? '', copy: p.signedCopy });
    case 'returned':
      return packSentence(locale, { state: 'returned', on: p.outcomeOn ?? '', party: p.party, reason: p.reason ?? '' });
    case 'cancelled':
      return packSentence(locale, { state: 'cancelled', party: p.party });
  }
}

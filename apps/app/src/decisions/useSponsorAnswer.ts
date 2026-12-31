import { needsReason, type SponsorAsk } from '@almodeer/domain';
import type { SponsorDayWords } from '@almodeer/i18n';
import { useForm } from '../drafts/useDraft';
import { NO_ANSWER } from './draft';

/** The server keeps a reason of one line. */
const MOST = 500;
const ONE_LINE = /[\r\n\u2028\u2029]+/g;

/** The sponsor's answer to one question as they give it, on their Today and on the decision's own page: what they chose, the line of why, and what is missing before it can be sent. */
export function useSponsorAnswer({ id, asks, options, say }: { id: string; asks: SponsorAsk; options: readonly { id: string }[]; say: SponsorDayWords }) {
  const form = useForm('sponsorAnswer', id, NO_ANSWER);
  const { why } = form.written;
  const chosen = options.some((o) => o.id === form.written.chosen) ? form.written.chosen : null;
  const guides = chosen === 'back_to_project';
  const needed = chosen !== null && needsReason(asks, chosen);
  const missing = guides ? say.notYet.guidance : say.notYet.reason;
  return {
    form,
    chosen,
    choose: (option: string) => form.set({ chosen: option }),
    /** What goes to the server: an approval may go without it. */
    reason: why.trim() || null,
    missing,
    notYet: needed && !why.trim() ? missing : undefined,
    field: { label: guides ? say.guidance : needed ? say.reason : say.reasonToo, value: why, onChange: (typed: string) => form.set({ why: typed.replace(ONE_LINE, ' ').slice(0, MOST) }) },
  };
}

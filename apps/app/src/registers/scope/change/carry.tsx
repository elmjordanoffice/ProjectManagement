/**
 * What a signed change leaves to do is done where the project keeps it: its date with the project's dates, its fee with the contract's,
 * its work in the Schedule. The form there is opened from the change and says what both sides agreed to, in the paper's own words.
 */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { ChangePart } from '@almodeer/domain';
import { interpolate, requestName, scopePageWords, slipDay, type Locale } from '@almodeer/i18n';
import { Act, useLook, Words } from '../../../kit';
import { useTRPC } from '../../../lib/trpc';
import { useSession } from '../../../state/session';
import { changeHref } from './hrefs';

export interface SignedChange {
  id: string;
  /** "Request CR-2, signed 10 March". */
  says: string;
  /** What the change request says of this part of it. */
  words: string;
}

/** The change a form was opened for, in the reader's language. Null where there is none, nothing of this part waits any more, or the reader doesn't manage the project: the form then stands on its own. */
export function useSignedChange(id: string | null, part: ChangePart): { change: SignedChange | null; coming: boolean } {
  const { locale } = useLook();
  const { project } = useSession();
  const read = useQuery(useTRPC().changes.get.queryOptions({ projectId: project?.id ?? '', id: id ?? '' }, { enabled: !!project && !!id, retry: false }));
  return { change: read.data ? signedChange(locale, read.data, part) : null, coming: !!id && read.isLoading };
}

type Read = { today: string; isPm: boolean; request: { id: string; label: string; parts: { part: ChangePart; words: string; carried: object | null }[] | null; document: { outcomeOn: string | null } | null } };
function signedChange(locale: Locale, { today, isPm, request }: Read, part: ChangePart): SignedChange | null {
  const of = request.parts?.find((one) => one.part === part && !one.carried);
  const on = request.document?.outcomeOn;
  if (!isPm || !of || !on) return null;
  return { id: request.id, says: interpolate(scopePageWords(locale).change.carry.from, { label: requestName(locale, request.label), day: slipDay({ locale, today }, on) }), words: of.words };
}

/** Over the form: whose change it is, what it says, and the way back to it. */
export function FromChange({ change }: { change: SignedChange | null }) {
  const { locale } = useLook();
  if (!change) return null;
  return (
    <View style={{ gap: 4 }}>
      <Words weight="600">{change.says}</Words>
      <Words record="whole">{change.words}</Words>
      <Act href={changeHref(change.id)}>{scopePageWords(locale).change.carry.open}</Act>
    </View>
  );
}

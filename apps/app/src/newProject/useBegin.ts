/**
 * Starting the project that is filled in, and seeing it through (docs/delivery-and-agile.md section 4.2). It opens on its Today, which
 * says once how long it runs (`began.ts`). Once this page was left, it is said over whichever page the person is on by then, and the
 * project open there stays open: theirs is one press away.
 */
import { useRouter, type Href } from 'expo-router';
import { interpolate, isolate, joinList, personName, pluralise } from '@almodeer/i18n';
import { useLook } from '../kit';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, openOrg } from '../lib/trpc';
import { LANDING, NEW_PROJECT, PAGE_HREF } from '../shell/navOrder';
import { useSession } from '../state/session';
import { useToast } from '../ui';
import { beganOf, keepBegan, type Began } from './began';
import { useStartProject } from './data';
import { draftKey, draftOf, keepDraft } from './draft';
import { createInput } from './form';
import { goingOf, isWatched, keepGoing } from './going';
import type { Made } from './project';
import type { SoFarFacts } from './SoFar';
import { useStart } from './start';

/** More than these are counted, not named. */
const NAMED = 3;

export function useBegin(manager: SoFarFacts['manager']): { busy: boolean; refusal: string | null; error: unknown; begin: () => void } {
  const { locale, m } = useLook();
  const { org, me, setOrg, setProject } = useSession();
  const { w, setup, draft, form, way, going, kept } = useStart();
  const start = useStartProject();
  const router = useRouter();
  const toast = useToast();
  const key = draftKey(org.id, me.user.id);
  const project = isolate(form.name.trim());
  /** Why the server refused it, where that is a thing to put right here. */
  const refusalOf = (error: unknown): string | null =>
    ({ notAllowed: w.refused.notAllowed, clientNeeded: w.refused.clientNeeded, duplicate: w.refused.duplicate, filesChanged: w.refused.filesChanged, codeTaken: interpolate(w.details.codeTaken, { code: form.code }) })[errorCode(error) ?? ''] ?? null;

  /** From the page the person is on by then, which may be in another organisation. */
  const goTo = (to: string) => (openOrg() === org.id ? router.push(to as Href) : setOrg(org.id, to as Href));
  const open = (made: Made, page: string) => {
    setProject(made.id, { stay: true });
    goTo(page);
  };

  /** `here`: the project's own page is opening. */
  const sayStarted = (made: Made, here: boolean, began: Began | null) => {
    const { notInvited: names } = made;
    if (names.length) {
      const words = names.length > NAMED ? pluralise(locale, w.away.uninvitedMany, names.length, { project }) : interpolate(w.away.uninvited, { project, list: joinList(locale, names.map((name) => personName(locale, name))) });
      toast.error(words, { label: w.away.people, run: () => open(made, PAGE_HREF.team) });
    } else if (!here || !began) {
      const run = () => {
        keepBegan(began);
        open(made, LANDING);
      };
      toast.success(interpolate(made.already ? w.away.already : w.away.started, { project }), here || !made.joined ? undefined : { label: w.away.open, run });
    }
  };

  const run = async () => {
    keepGoing(key, { state: 'going', draft, kept });
    try {
      const made = await start(createInput(form, setup.templates, locale, kept?.files.map(({ id }) => id) ?? []));
      const seen = isWatched(key);
      const began = beganOf(made, form, kept, setup.today);
      // The project is there, so there is no draft of it to start again.
      keepGoing(key, !seen ? null : made.joined ? { state: 'opens', draft, kept } : { state: 'theirs', started: { made, form, way, manager, contract: !!kept } });
      keepDraft(key, null);
      if (seen && made.joined) {
        keepBegan(began);
        setProject(made.id, { stay: true });
        router.replace(LANDING as Href);
      }
      if (!seen || made.joined) sayStarted(made, seen, began);
    } catch (error) {
      const taken = errorCode(error) === 'codeTaken';
      const now = draftOf(key);
      if (taken && now) keepDraft(key, { ...now, taken: [...now.taken, form.code], step: 'details' });
      // Said at the code itself, where its page is open.
      keepGoing(key, taken ? null : { state: 'refused', error });
      if (!isWatched(key)) toast.error(interpolate(w.away.refused, { project, why: refusalOf(error) ?? saveErrorText({ m }, error) }), { label: w.away.back, run: () => goTo(NEW_PROJECT) });
    }
  };
  const error = going?.state === 'refused' ? going.error : null;
  return { busy: going?.state === 'going' || going?.state === 'opens', refusal: error ? refusalOf(error) : null, error, begin: () => void (goingOf(key)?.state === 'going' || run()) };
}

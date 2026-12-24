/**
 * Starting the project that is filled in, and seeing it through (docs/delivery-and-agile.md section 4.2). What came of it stands
 * on its page while that is open. Once the page was left, it is said over whichever page the person is on by then, and the project
 * open there stays open: theirs is one press away.
 */
import { useRouter } from 'expo-router';
import { interpolate, isolateName, joinList, personName, pluralise } from '@almodeer/i18n';
import { useLook } from '../kit';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, openOrg } from '../lib/trpc';
import { NEW_PROJECT } from '../shell/navOrder';
import { useSession } from '../state/session';
import { useToast } from '../ui';
import { useStartProject } from './data';
import { draftKey, draftOf, keepDraft } from './draft';
import { createInput } from './form';
import { goingOf, isWatched, keepGoing, leftOf } from './going';
import type { Made } from './project';
import type { SoFarFacts } from './SoFar';
import { useStart } from './start';

/** More than these are counted, not named. */
const NAMED = 3;

export function useBegin(manager: SoFarFacts['manager']): { busy: boolean; refusal: string | null; error: unknown; begin: () => void } {
  const { locale, m } = useLook();
  const { org, me, setOrg, setProject } = useSession();
  const { w, setup, draft, form, way, sprints, going } = useStart();
  const { start } = useStartProject();
  const router = useRouter();
  const toast = useToast();
  const key = draftKey(org.id, me.user.id);
  const project = form.name.trim();
  /** Why the server refused it, where that is a thing to put right here. */
  const refusalOf = (error: unknown): string | null =>
    ({ notAllowed: w.refused.notAllowed, clientNeeded: w.refused.clientNeeded, duplicate: w.refused.duplicate, codeTaken: interpolate(w.details.codeTaken, { code: form.code }) })[errorCode(error) ?? ''] ?? null;

  /** Back to it from the page the person is on by then, which may be in another organisation. */
  const back = () => (openOrg() === org.id ? router.push(NEW_PROJECT) : setOrg(org.id, NEW_PROJECT));
  const open = (made: Made) => {
    setOrg(org.id);
    setProject(made.id);
  };

  const sayStarted = (made: Made) => {
    const { files, people } = leftOf(made);
    const count = files.length + people.length;
    if (!count) {
      toast.success(interpolate(w.away.started, { project }), made.joined ? { label: w.ready.open, run: () => open(made) } : undefined);
      return;
    }
    const left = [...files.map((name) => isolateName(locale, name)), ...people.map((name) => interpolate(w.away.invitation, { name: personName(locale, name) }))];
    const words = count > NAMED ? pluralise(locale, w.away.withoutMany, count, { project }) : interpolate(w.away.without, { project, list: joinList(locale, left) });
    toast.error(words, { label: w.away.see, run: back });
  };

  const run = async () => {
    keepGoing(key, { state: 'going', draft });
    try {
      // The project is there from here on, so there is no draft of it to start again.
      const made = await start(createInput(form, setup.templates, locale), form.managerId === null ? form.files : [], () => keepDraft(key, null));
      const seen = isWatched(key);
      const { files, people } = leftOf(made);
      keepGoing(key, seen || files.length + people.length ? { state: 'started', started: { made, form, way, sprints, manager } } : null);
      if (!seen) sayStarted(made);
    } catch (error) {
      const taken = errorCode(error) === 'codeTaken';
      const now = draftOf(key);
      if (taken && now) keepDraft(key, { ...now, taken: [...now.taken, form.code], step: 'details' });
      // Said at the code itself, where its page is open.
      keepGoing(key, taken ? null : { state: 'refused', error });
      if (!isWatched(key)) toast.error(interpolate(w.away.refused, { project, why: refusalOf(error) ?? saveErrorText({ m }, error) }), { label: w.away.back, run: back });
    }
  };
  const error = going?.state === 'refused' ? going.error : null;
  return { busy: going?.state === 'going', refusal: error ? refusalOf(error) : null, error, begin: () => void (goingOf(key)?.state === 'going' || run()) };
}

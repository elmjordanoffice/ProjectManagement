/** A letter to the client that asks one point of the contract, in the language of the words it is about. */
import { contractPaperWords, firstName, interpolate, isolateName, questionLetter, questionWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { useLetter } from '../matters/letter';
import type { AskedQuestion } from '../matters/questions';
import { useSession } from '../state/session';
import { initialsOf } from '../ui';
import type { ContractData } from './useContract';

export function AskOne({ asked, data, language = asked.of.quotes[0]?.language ?? 'en', small = false }: { asked: AskedQuestion; data: ContractData; language?: 'en' | 'ar'; small?: boolean }) {
  const { locale } = useLook();
  const { project } = useSession();
  const w = questionWords(locale).letter;
  const { ask } = contractPaperWords(locale).point;
  const person = data.questions.for?.person?.name ?? null;
  const called = person ?? data.questions.for?.partyName ?? w.client;
  const letter = questionLetter(language, data.dates.today, person, [asked.words]);
  const { button, panel } = useLetter(`contract:${project!.id}:${asked.key}`, { to: { name: called, initials: initialsOf(called), side: 'client' }, language, ...letter });
  return (
    <>
      {button({ as: 'act', small, name: person ? interpolate(ask[asked.answers.length ? 'which' : asked.by === 'file' ? 'file' : 'any'], { name: isolateName(locale, firstName(person)) }) : ask.anyone })}
      {panel}
    </>
  );
}

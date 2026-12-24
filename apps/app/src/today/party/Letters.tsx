import { useState } from 'react';
import { MessageButton, useLook, type MessageButtonProps } from '../../kit';
import { faceOf } from '../faces';
import { useDayPage } from '../day';
import { useKeptLetter } from '../letter';
import { LetterPanel } from '../Panels';
import { usePartySides, usePartyWords } from './usePartyDay';

type About = { name: string } & ({ needs: number; deliveredOn?: undefined } | { needs?: undefined; deliveredOn: string });

/** A question to whoever runs the project, from the reader's own email: what they need first, or a delivery. */
export function AskThem({ id, about, words, ...as }: { id: string; about: About; words: string } & Pick<MessageButtonProps, 'as' | 'wide' | 'arrow'>) {
  const { locale } = useLook();
  const { me, projectId, projectName, today } = useDayPage();
  const { between, manager } = usePartySides();
  const say = usePartyWords();
  const [open, setOpen] = useState(false);
  const letter = useKeptLetter({
    at: `letter.${projectId}.${id}`,
    about: `${id} ${about.needs ?? about.deliveredOn} ${locale}`,
    today,
    to: faceOf({ name: between.managerName ?? say.manager, side: 'internal' }, me),
    email: manager?.email ?? '',
    language: locale,
    fresh: () => say.write({ project: projectName, manager: between.managerName, from: me, ...about }),
  });
  return (
    <>
      <MessageButton
        {...as}
        name={words}
        step={letter.step}
        onDraft={() => {
          letter.draft();
          setOpen(true);
        }}
        onRead={() => setOpen(true)}
        onUndo={letter.back}
      />
      <LetterPanel letter={letter} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

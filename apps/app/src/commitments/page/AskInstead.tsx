import type { CommitmentPageWords, WaitWords } from '@almodeer/i18n';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Act, Acts, Go, NotSaved, Panel, Words, type Person } from '../../kit';
import { useLetter, type Letter } from '../../matters/letter';
import type { AskedHow } from './asks';
import { letterKey } from './dateLetter';
import { PieceHead } from './PieceHead';

export interface AskedInstead {
  id: string;
  name: string;
  /** Whoever has it, the first of them drawn. */
  owners: readonly Person[];
  /** They work for another company, so an email is as likely as a word. */
  elsewhere: boolean;
  /** How it stands, in a line. */
  state: ReactNode;
  letter: Letter;
}

interface AskInsteadProps {
  w: CommitmentPageWords;
  t: WaitWords;
  /** What is asked about; null while the panel is closed. */
  about: AskedInstead | null;
  saving: boolean;
  error: unknown;
  /** They were asked: by a message that was sent, or in person. */
  onAsked: (how: Exclude<AskedHow, 'here'>) => void;
  /** Writes down the day they gave; null where that is theirs to do in the app. */
  onDay: (() => void) | null;
  onClose: () => void;
}

/** Asking somebody the app can't reach for a day: why it can't, a message that is ready to send, and what came of it. */
export function AskInstead({ about, ...rest }: AskInsteadProps) {
  return about ? <Open key={about.id} about={about} {...rest} /> : null;
}

function Open({ w, t, about, saving, error, onAsked, onDay, onClose }: AskInsteadProps & { about: AskedInstead }) {
  const names = about.owners.map((p) => p.name);
  const { button, panel, reading } = useLetter(letterKey(about), about.letter, () => onAsked('letter'));
  return (
    <>
      <Panel
        open={!reading}
        onClose={onClose}
        title={w.askFor(names, true)}
        about={about.name}
        foot={
          <>
            <Go wide onPress={() => onAsked('person')} waiting={saving}>
              {w.inPerson}
            </Go>
            {error ? <NotSaved error={error} /> : null}
          </>
        }
      >
        <PieceHead who={about.owners[0] ?? null} name={about.name} state={about.state} />
        <View style={{ gap: 16, alignItems: 'flex-start' }}>
          <Words>{w.unreached(names, about.elsewhere)}</Words>
          {button({ as: 'second', name: t.messageTo(about.letter.to.name) })}
          {onDay ? (
            <Acts>
              <Act onPress={onDay}>{t.gaveDay}</Act>
            </Acts>
          ) : null}
        </View>
      </Panel>
      {panel}
    </>
  );
}

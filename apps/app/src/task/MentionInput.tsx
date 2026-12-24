import { useMemo, useState, type ReactNode } from 'react';
import { mentionMatches, mentionQuery, mentionRuns } from '@almodeer/domain';
import { Writing } from '../kit/parts';
import { Words } from '../kit/Words';
import { toChoose } from '../lib/toChoose';
import { FaceOf } from './parts';
import { useTaskPage } from './useTask';
import { sideOf } from './view';

/** The most letters a comment holds. */
const MOST = 5000;

/** Somewhere to write that offers the people on the project when "@" starts a word. Enter sends; with Shift it starts a new line. */
export function MentionInput({ label, value, onChange, onSend, end, focused = false }: { label: string; value: string; onChange: (value: string) => void; onSend: () => void; /** At its end: a paperclip, an arrow. */ end?: ReactNode; focused?: boolean }) {
  const { w, snapshot } = useTaskPage();
  const [caret, setCaret] = useState(value.length);
  const query = mentionQuery(value, caret);
  const matches = useMemo(() => (query ? mentionMatches(toChoose(snapshot.people), query.query) : []), [query, snapshot.people]);
  const naming = matches.length > 0 || mentionRuns(value, snapshot.people).some((run) => run.personId);
  return (
    <Writing
      label={label}
      value={value}
      onChange={(words) => onChange(words.slice(0, MOST))}
      onCaret={setCaret}
      onSend={onSend}
      end={end}
      focused={focused}
      offers={query ? { at: query.start, label: w.said.names, of: matches.map((p) => ({ id: p.id, words: p.name, note: p.roleTitle, mark: <FaceOf name={p.name} side={sideOf(p, snapshot.myPersonId)} /> })) } : null}
      onPick={(id) => {
        const { name } = matches.find((p) => p.id === id)!;
        // What was typed after "@" is replaced; the text after the caret is kept once.
        const after = value.slice(query!.start + 1 + query!.query.length).replace(/^ /, '');
        return { value: `${value.slice(0, query!.start)}@${name} ${after}`, caret: query!.start + name.length + 2 };
      }}
      note={
        naming ? (
          <Words as="small" tone="mute" style={{ marginTop: 6 }}>
            {w.said.namesNote}
          </Words>
        ) : null
      }
    />
  );
}

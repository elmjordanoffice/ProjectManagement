/** The contract's words while a project is only being started: they came with what they prove, and the file isn't kept anywhere yet, so there is no page of it to open. */
import type { ReactNode } from 'react';
import { clausePlace, isolate, textDirection } from '@almodeer/i18n';
import { quotedIn } from '../contract/quoted';
import { SourceCard, SourceLink, Sources, useLook } from '../kit';
import type { ContractClause } from './form';

export function ContractClauses({ children }: { children: ReactNode }) {
  return (
    <Sources
      card={({ source, onClose }) => {
        const { text, quote, document } = JSON.parse(source.id) as ContractClause;
        return <SourceCard source={source} place={document} quote={quotedIn(text, quote, textDirection(text, 'ltr') === 'rtl' ? 'ar' : 'en')} ways={[]} onClose={onClose} />;
      }}
    >
      {children}
    </Sources>
  );
}

/** Where words of the contract stand: their clause, or the file where they stand in none. */
export function ClauseLink({ of }: { of: ContractClause }) {
  const { locale } = useLook();
  return <SourceLink source={{ id: JSON.stringify(of), label: clausePlace(locale, of.clause, of.document) ?? isolate(of.document) }} />;
}

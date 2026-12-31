/** The contract's words while a project is only being started: they came with what they prove, and there is no page of the file to open before the project has it. */
import type { ReactNode } from 'react';
import { textDirection } from '@almodeer/i18n';
import { quotedIn } from '../contract/quoted';
import { SourceCard, SourceLink, Sources, useLook } from '../kit';
import type { ContractClause } from './form';
import { sourceOfClause } from './kept';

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

/** Where words of the contract stand: their clause, or the file where they stand in none, which a narrow place says `short`. */
export function ClauseLink({ of, short }: { of: ContractClause; short?: string }) {
  const { locale } = useLook();
  const source = sourceOfClause(locale, of);
  return <SourceLink source={of.clause || !short ? source : { ...source, label: short }} />;
}

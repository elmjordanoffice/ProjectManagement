import { Words, type WordsProps } from '../../../kit';

/** What a person wrote, or a document says, in its own letters and direction whatever the page's language is. */
export const Said = (props: Omit<WordsProps, 'record' | 'balance'>) => <Words record="whole" balance={false} {...props} />;

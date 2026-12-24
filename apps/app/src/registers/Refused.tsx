import { NotSaved, useLook } from '../kit';
import { whyNot } from '../money/why';

/** What a press failed with, and why where the server says. */
export const Refused = ({ error }: { error: unknown }) => <NotSaved error={error} why={whyNot(useLook().m, error)} />;

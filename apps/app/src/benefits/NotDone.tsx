import { NotSaved, useLook } from '../kit';
import { whyRefused } from './why';

/** What a press on a benefit failed with, and why where the server says. */
export const NotDone = ({ error }: { error: unknown }) => <NotSaved error={error} why={whyRefused(useLook().m, error)} />;

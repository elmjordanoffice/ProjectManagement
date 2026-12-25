import { NotSaved, useLook } from '../kit';
import { whyRefused } from './why';

/** What a press on a benefit failed with, and why where the server says. `why` is what somebody else changed meanwhile. */
export const NotDone = ({ error, why }: { error: unknown; why?: string | undefined }) => {
  const { m } = useLook();
  return <NotSaved error={error} why={why ?? whyRefused(m, error)} />;
};

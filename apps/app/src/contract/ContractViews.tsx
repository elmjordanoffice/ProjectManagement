import { runsProject } from '@almodeer/domain';
import { contractPageWords } from '@almodeer/i18n';
import { useLook, Views } from '../kit';
import { useToView } from '../lib/toView';
import { useSession } from '../state/session';

type ContractView = 'terms' | 'documents';
const HREF: Record<ContractView, string> = { terms: '/plan/contract', documents: '/plan/documents' };

/** The two views of Contract, each at an address of its own: what it settles, and the files it stands in. Whoever has the documents alone has no other view of them. */
export function ContractViews({ shown }: { shown: ContractView }) {
  const { locale, m } = useLook();
  const show = useToView();
  const { projectRole } = useSession();
  const of = [{ id: 'terms' as const, words: contractPageWords(locale).terms }, { id: 'documents' as const, words: m.nav.documents }];
  return <Views of={runsProject(projectRole) ? of : []} shown={shown} onShow={(id) => show(HREF[id])} />;
}

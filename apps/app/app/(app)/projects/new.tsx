import { useRouter } from 'expo-router';
import { landingFor } from '../../../src/shell/nav';
import { NewProjectSheet } from '../../../src/newProject/NewProjectSheet';
import { useSession } from '../../../src/state/session';

/**
 * The New project sheet's own address (docs/delivery-and-agile.md section 3.1), for a link or a
 * bookmark: it opens the sheet, and closing it goes to the person's landing page.
 */
export default function NewProjectRoute() {
  const router = useRouter();
  const { projectRole } = useSession();
  return <NewProjectSheet open onClose={() => router.replace(landingFor(projectRole))} />;
}

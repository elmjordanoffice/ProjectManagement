import { Redirect } from 'expo-router';
import { PAGE_HREF } from '../../../src/shell/nav';

/** Until step 3c, Report's home is Stages (docs/spaces-and-registers.md section 3.3). */
export default function ReportHome() {
  return <Redirect href={PAGE_HREF.stages} />;
}

import { Redirect } from 'expo-router';
import { CUSTOM_HREF } from '../../../../../src/customReports/SavedReportScreen';

/** The custom reports are Report → Reports' Custom view (docs/reports-and-sponsor.md section 3). */
export default function CustomReportsPage() {
  return <Redirect href={CUSTOM_HREF} />;
}

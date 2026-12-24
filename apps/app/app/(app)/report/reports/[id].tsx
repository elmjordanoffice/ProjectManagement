import { useLocalSearchParams } from 'expo-router';
import { ReportPage } from '../../../../src/reports/paper/ReportPage';

/** A report as its reader gets it, and what is said about it beside it (docs/reports-and-sponsor.md section 3). */
export default function ReportRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReportPage key={id} id={id ?? ''} />;
}

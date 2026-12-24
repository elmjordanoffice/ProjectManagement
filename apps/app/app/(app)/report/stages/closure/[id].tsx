import { useLocalSearchParams } from 'expo-router';
import { PackPage } from '../../../../../src/closure/paper/PackPage';

/** A closure pack (docs/ui/pages/paper.md section 3). */
export default function ClosurePack() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PackPage id={id ?? ''} />;
}

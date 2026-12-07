import { Redirect } from 'expo-router';
import { LANDING } from '../../src/shell/nav';

/** Where someone lands after signing in: Today, for every role (decisions E1 and E10). */
export default function Landing() {
  return <Redirect href={LANDING} />;
}

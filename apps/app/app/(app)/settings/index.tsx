import { Settings } from '../../../src/settings/SettingsPage';

/** The person's own settings, from the account menu. */
export default function SettingsRoute() {
  return <Settings view="yours" />;
}

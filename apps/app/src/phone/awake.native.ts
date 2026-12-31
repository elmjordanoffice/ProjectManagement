import { AppState } from 'react-native';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, NetworkStateType, type NetworkState } from 'expo-network';
import { isSignedIn } from '../lib/authClient.native';
import { apiUrl } from '../lib/config.native';
import { signedInAs } from '../lib/safe.native';

/**
 * What a browser tells its pages by itself and a phone tells an app only when asked: whether there is a connection, and whether the
 * app is in front. What is on the page is read again when either comes back, and nothing is asked for meanwhile.
 */
onlineManager.setEventListener((online) => {
  // Any connection counts: a server may be on the office's own network, without the internet behind it.
  const say = ({ type }: NetworkState) => online(type !== NetworkStateType.NONE);
  void getNetworkStateAsync().then(say, () => undefined);
  const heard = addNetworkStateListener(say);
  return () => heard.remove();
});

focusManager.setEventListener((focused) => {
  // An iPhone is `inactive` for a moment under its own sheets and calls: the app is still what the person looks at.
  const heard = AppState.addEventListener('change', (state) => state !== 'inactive' && focused(state === 'active'));
  return () => heard.remove();
});

const DAY = 24 * 60 * 60_000;
/** The first pages come before it. */
const AFTER = 5_000;
let asked = 0;

/** The server lengthens a session that is used, but only where it is asked for the session itself. Asked once a day, nobody who works with the app is signed out by the calendar. */
async function stayIn(): Promise<void> {
  if (!apiUrl() || Date.now() - asked < DAY || !(await signedInAs()).cookie) return;
  asked = Date.now();
  await isSignedIn().catch(() => {
    asked = 0;
  });
}

setTimeout(() => void stayIn(), AFTER);
AppState.addEventListener('change', (state) => state === 'active' && void stayIn());

import { isWeb } from '../../ui/web';

/** Marks Deputy's stone where it stands: at `home`, in what opens Deputy's panel, or `here`, beside the panel's title. */
export const stoneMark = (at: 'home' | 'here'): object => (isWeb ? { dataSet: { stone: at } } : {});

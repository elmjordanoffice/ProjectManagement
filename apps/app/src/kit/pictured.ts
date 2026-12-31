import { createContext, useContext } from 'react';

/** What stands within is a picture of somebody else's page: it can be read, and its buttons are faded, with no orange among them. */
export const Pictured = createContext(false);

const FADED = { opacity: 0.45 };

/** How a button in a picture is drawn; null where it can be pressed. */
export const useFaded = () => (useContext(Pictured) ? FADED : null);

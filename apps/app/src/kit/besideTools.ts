import { web } from '../ui/web';

/**
 * A page's name in a line with its tools. It takes the room they leave, over as many lines as that needs; where that isn't
 * room for its longest word, the tools go to a line of their own instead of lying on it.
 */
export const BESIDE_TOOLS = web({ flexBasis: 'min-content', flexGrow: 1, maxWidth: 'max-content' });

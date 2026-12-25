import { View } from 'react-native';
import type { SettlesProps } from './contract';

/** The foot of a tile. In the apps for phones it is drawn as it stands now. */
export const Settles = ({ children, style }: SettlesProps) => <View style={style}>{children}</View>;

/** What of the tile finds its own way when its foot is drawn otherwise. */
export const settles = (_what: 'part' | 'each' | 'tick', _id?: string): object => ({});

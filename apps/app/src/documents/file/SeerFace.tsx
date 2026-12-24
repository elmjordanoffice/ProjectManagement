import { Face } from '../../drawings';
import { initialsOf } from '../../ui';
import type { Seer } from './seers';

/** A person's face before who can see a file; none before a team. */
export const SeerFace = ({ of }: { of: Seer }) => (of.face ? <Face initials={initialsOf(of.face.name)} side={of.face.side} size="small" /> : null);

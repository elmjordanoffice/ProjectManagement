import type { Role } from '@almodeer/charts';
import type { ColorRoles } from '@almodeer/tokens';

/** A mark's colour role in the theme's colours for the current appearance (docs/design-system.md section 14.2). */
export function roleColour(c: ColorRoles, role: Role): string {
  return { ink: c.ink, inkMuted: c.inkMuted, fill: c.fill, line: c.line, link: c.link, red: c.red, amber: c.amber }[role];
}


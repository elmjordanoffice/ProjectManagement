/**
 * Phones and tablets without a pointer have no hover, and their screen readers already speak each
 * button's name: the label on hover is drawn on the web only (Tooltip.web.tsx).
 */
export interface TooltipProps {
  label: string;
  /** The control's aria-keyshortcuts value, shown as printed on the keyboard. */
  shortcut?: string;
  show: boolean;
}

export function Tooltip(_: TooltipProps) {
  return null;
}

/** What a pointer over a card shows, said to the browser once: the card a little higher, and the way to move it in its corner. */
export function CardStyle({ lifted, over, quiet }: { lifted: string; over: string; quiet: boolean }) {
  return (
    <style>
      {`[data-card]:not([data-flat]):hover{box-shadow:${lifted}!important}
[data-column][data-over]{outline:1.5px solid ${over};outline-offset:10px;border-radius:12px}
${quiet ? `[data-more]:not(:focus-visible):not([aria-expanded=true]){opacity:0}
[data-card]:hover [data-more]{opacity:1}` : ''}`}
    </style>
  );
}

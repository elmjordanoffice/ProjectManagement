/** What a pointer over a card shows, said to the browser once: the card a little higher, and the way to move it in its corner. */
export function CardStyle({ lifted, over, quiet }: { lifted: string; over: string; quiet: boolean }) {
  return (
    <style>
      {`[data-card]:not([data-flat]):hover{box-shadow:${lifted}!important}
[data-column][data-over]::after{content:'';position:absolute;inset:0 -10px -10px;border:1.5px solid ${over};border-radius:20px;pointer-events:none;z-index:4}
${quiet ? `[data-more]:not(:focus-visible):not([aria-expanded=true]){opacity:0}
[data-card]:hover [data-more]{opacity:1}` : ''}`}
    </style>
  );
}

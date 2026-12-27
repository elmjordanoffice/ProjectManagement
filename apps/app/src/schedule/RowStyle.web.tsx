/** What a pointer over a row does, said to the browser once: hundreds of rows are never drawn again as it passes over them. */
export function RowStyle({ hover }: { hover: string }) {
  return (
    <style>
      {`[data-line]:hover{background-color:${hover}}
[data-line]:hover :is([data-names],[data-patch]){background-image:linear-gradient(${hover},${hover})}
[data-ring=off]:not(:focus-visible){opacity:0}
[data-line]:hover [data-ring]{opacity:1}`}
    </style>
  );
}

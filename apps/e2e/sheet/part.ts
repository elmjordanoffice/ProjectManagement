/** A check shared by several machines: `--part=1/4` is the first of four, and without it a check reads everything. */
export function shareOf(args: readonly string[]): { named: string[]; mine: (at: number) => boolean } {
  const [part, parts] = (args.find((one) => one.startsWith('--part='))?.slice('--part='.length).split('/') ?? ['1', '1']).map(Number) as [number, number];
  if (!(part >= 1 && part <= parts)) throw new Error('A part is named as in --part=1/4.');
  return { named: args.filter((one) => !one.startsWith('--')), mine: (at) => at % parts === part - 1 };
}

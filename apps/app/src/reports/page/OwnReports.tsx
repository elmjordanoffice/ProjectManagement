import { interpolate, personName, reportsPageWords } from '@almodeer/i18n';
import { useReadsCustomReports, useSaved } from '../../customReports/data';
import { Row, Rows, Second, Tile, TileActs, useLook, Words } from '../../kit';
import { lostOf } from '../../ui/untilHere';
import { CUSTOM_PAGE } from './hrefs';

/** Holds the line's place until it is known whether Deputy is here to be asked. */
const NBSP = '\u00a0';

/** The kept ones that stand on the page itself. */
const FEW = 3;

/** Reports asked for in words, or by what they count, and the ones that were kept. Our own side alone has them. */
export function OwnReports({ manages }: { manages: boolean }) {
  const { locale } = useLook();
  const { own: w } = reportsPageWords(locale);
  const reads = useReadsCustomReports();
  const kept = useSaved();
  const saved = kept.data?.reports ?? [];
  const lost = lostOf(kept);
  if (!reads || (!manages && !saved.length && !lost)) return null;
  return (
    <Tile size="full" name={w.name} open={saved.length > FEW ? { href: CUSTOM_PAGE, words: w.all } : undefined}>
      <Words tone="mute" style={{ marginTop: 2, marginBottom: saved.length ? 8 : 0 }}>
        {!manages ? w.reader : kept.data?.deputy ? w.ask : kept.isPending ? NBSP : w.choose}
      </Words>
      {saved.length ? (
        <Rows label={w.all}>
          {saved.slice(0, FEW).map((r) => (
            <Row key={r.id} name={r.name} note={interpolate(w.by, { name: personName(locale, r.owner) })} open={{ href: `${CUSTOM_PAGE}/${r.id}` }} caret />
          ))}
        </Rows>
      ) : (
        lost
      )}
      {manages ? (
        <TileActs>
          <Second href={CUSTOM_PAGE}>{w.go}</Second>
        </TileActs>
      ) : null}
    </Tile>
  );
}

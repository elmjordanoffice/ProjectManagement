import { useLook } from '../kit/look';
import { Paper } from '../kit/Paper';
import { Loading } from '../kit/parts/States';
import { OtherLanguage } from './Gone';

/** A paper on its way to whoever opened its link: the empty sheet at once, and the shape of its lines. Whose it is comes with it: the link alone doesn't say. */
export function Arriving() {
  const { m } = useLook();
  return (
    <Paper alone name={m.common.loading} end={<OtherLanguage />} aside={<Loading blocks={[{ kind: 'words', count: 1 }]} />}>
      <Loading blocks={[{ kind: 'title' }, { kind: 'large' }, { kind: 'words', count: 6 }]} />
    </Paper>
  );
}

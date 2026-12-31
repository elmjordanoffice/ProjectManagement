import { Waited } from '../kit/longWait';
import { useLook } from '../kit/look';
import { Paper } from '../kit/Paper';
import { Loading } from '../kit/parts/States';
import { OtherLanguage } from './Gone';

/**
 * A paper on its way to whoever opened its link: the empty sheet at once, and the shape of its lines. Whose it is comes with it:
 * the link alone doesn't say. The server has drawn the same outline already, before the app was here (apps/server/src/outline.ts).
 */
export function Arriving() {
  const { m } = useLook();
  return (
    <Waited.Provider value>
      <Paper alone name={m.common.loading} end={<OtherLanguage />} aside={<Loading blocks={[{ kind: 'words', count: 1 }]} />}>
        <Loading blocks={[{ kind: 'title' }, { kind: 'large' }, { kind: 'words', count: 6 }]} />
      </Paper>
    </Waited.Provider>
  );
}

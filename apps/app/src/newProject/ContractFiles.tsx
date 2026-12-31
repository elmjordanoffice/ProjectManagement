import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { fileSize, firstContractWords, interpolate, pluralise } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Acts, Ground, NotSaved, Row, Rows, Second, useLook, Words } from '../kit';
import { Warning } from '../kit/parts/Warning';
import { Icon } from '../ui/Icon';
import { FileTextIcon } from '../ui/icons';
import { Spinner } from '../ui/Spinner';
import type { Rising } from './rising';
import { useStart } from './start';
import { Out } from './Word';

/** As many as the server keeps for one project. */
const MOST = 10;

/** The files the project starts with: those that are there, and those on their way with how far each is. */
export function ContractFiles({ held = false }: { /** Files are held over the page. */ held?: boolean }) {
  const { m, locale } = useLook();
  const { w, kept, rising, choose, again, takeOut, letGo } = useStart();
  const f = firstContractWords(locale);
  const here = kept?.files ?? [];
  const contract = here.some((one) => one.kind === 'contract');
  return (
    <Ground of="quiet" style={{ borderRadius: corners.choice, paddingTop: 6, paddingBottom: contract ? 10 : 6, paddingHorizontal: 18 }}>
      {held ? (
        <Words weight="600" style={{ paddingTop: 10 }}>
          {w.contract.letGo}
        </Words>
      ) : null}
      <Rows label={w.file.list}>
        {here.map((file) => (
          <Row
            key={file.id}
            mark={<Paper />}
            name={file.name}
            note={interpolate(f.file, { kind: w.file.kinds[file.kind], pages: pluralise(locale, f.pages, file.pages) })}
            // The contract goes with all that came out of it, by "Start over". An annex can go alone.
            end={file.kind === 'annex' ? <Out label={interpolate(w.file.remove, { name: file.name })} onPress={() => takeOut(file)} /> : undefined}
          />
        ))}
        {rising.map((file) => (
          <Row
            key={file.key}
            mark={<Paper />}
            name={file.file.name}
            note={
              file.state === 'sending' || file.state === 'reading' ? (
                <Busy>{file.state === 'reading' ? f.reading : leaves(file, (bytes) => fileSize(locale, bytes), f)}</Busy>
              ) : file.kind === 'annex' && file.state !== 'waiting' ? (
                <View style={{ gap: 4 }}>
                  <Said>{file.state === 'refused' ? m.documents.refusals[file.why!] : file.state === 'lost' ? f.lostAnnex : f.failed}</Said>
                  <Act small onPress={() => (file.state === 'refused' ? choose(file) : again(file))}>
                    {file.state === 'refused' ? w.file.other : file.state === 'lost' ? f.now : f.again}
                  </Act>
                </View>
              ) : (
                f.row[file.state]
              )
            }
            end={<Out label={interpolate(w.file.remove, { name: file.file.name })} onPress={() => letGo(file)} />}
          />
        ))}
      </Rows>
      {contract ? <Below more={here.length + rising.length < MOST} /> : null}
    </Ground>
  );
}

/** Another annex, or all of it again from the start. That deletes the contract, so it asks first, in the same place. */
function Below({ more }: { more: boolean }) {
  const { w, choose, over, clearing } = useStart();
  const [sure, setSure] = useState(false);
  return (
    <>
      {clearing.error ? <NotSaved error={clearing.error} /> : null}
      {sure ? (
        <View style={{ gap: 8, paddingVertical: 10 }}>
          <Words>{w.contract.overAsk}</Words>
          <Acts>
            <Second landing="over" waiting={clearing.waiting} onPress={over}>
              {w.contract.overDo}
            </Second>
            <Act onPress={() => setSure(false)}>{w.contract.overNot}</Act>
          </Acts>
        </View>
      ) : (
        <Acts>
          {more ? <Act onPress={() => choose()}>{w.file.annex}</Act> : null}
          <Act landing="over" onPress={() => setSure(true)}>
            {w.contract.over}
          </Act>
        </Acts>
      )}
    </>
  );
}

/** Where they are until the project starts, and for how long. */
export function KeptHere() {
  const { locale } = useLook();
  return (
    <Words as="note" tone="mute" style={{ marginTop: 14, maxWidth: 560 }}>
      {firstContractWords(locale).kept}
    </Words>
  );
}

/** How much of it has left, where that can be told: "1.2 of 3.4 MB". */
function leaves({ sent, file }: Rising, size: (bytes: number) => string, f: ReturnType<typeof firstContractWords>): string {
  return sent === null || !file.size ? f.sendingBare : interpolate(f.sending, { sent: size((file.size * sent) / 100), size: size(file.size) });
}

function Paper() {
  const { c, scale } = useLook();
  return (
    <View style={{ top: 3 }}>
      <Icon icon={FileTextIcon} size={20 * Math.min(scale, 1.6)} color={c.ink} />
    </View>
  );
}

function Busy({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Spinner label={null} size={14} />
      <Words as="note" tone="mute" figures style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </View>
  );
}

function Said({ children }: { children: string }) {
  return (
    <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
      <Warning beside="note" size={16} />
      <Words as="note" style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </View>
  );
}

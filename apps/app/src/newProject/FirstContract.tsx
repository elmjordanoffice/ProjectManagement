import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { newProjectPageWords } from '@almodeer/i18n';
import { Act, Acts, Go, LeadFoot, LeadLine, Tile, useLook, Words } from '../kit';
import { NEW_PROJECT } from '../shell/navOrder';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import { useChooses, useSendsFiles } from './choose';
import { useCreateAccess } from './data';
import { draftKey, emptyDraft, keepDraft, useDraftOf } from './draft';
import { isBegun } from './form';
import { useRising } from './rising';
import { useDropped } from './useDropped';

/**
 * How the first project starts, on a page that has none and for somebody who may start one: its contract is chosen on that page
 * itself, or let go anywhere on it, and its dates come on the project's own page. One that was begun is gone on with.
 */
export function FirstContract() {
  const { layout, locale, touch } = useLook();
  const phone = layout === 'phone';
  const w = newProjectPageWords(locale);
  const router = useRouter();
  const { org, me } = useSession();
  const waits = !!useCreateAccess().data?.contractWaits;
  const key = draftKey(org.id, me.user.id);
  const draft = useDraftOf(key);
  const rising = useRising(key);
  const begun = waits || rising.length > 0 || (!!draft && (draft.step !== 'contract' || isBegun(draft.form, draft.form.ourParty)));
  const open = () => router.push(NEW_PROJECT as Href);
  const choose = useChooses();
  const send = useSendsFiles();
  const held = useDropped(!begun, (files) => {
    send(files);
    open();
  });
  const without = () => {
    keepDraft(key, { ...emptyDraft(org.name), step: 'details' });
    open();
  };
  return (
    <Tile tone="lead" size="full">
      <LeadLine words={!begun ? w.first.says : waits ? w.first.waits : w.first.waitsBare} />
      <LeadFoot>
        {begun ? (
          <Go arrow wide={phone} href={NEW_PROJECT}>
            {w.first.goOn}
          </Go>
        ) : (
          <View style={{ gap: 14, ...(phone ? { width: '100%' } : null) }}>
            <View style={phone ? null : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 8 }}>
              <Go wide={phone} onPress={() => choose(undefined, open)}>
                {w.contract.choose}
              </Go>
              {isWeb && !touch ? (
                <Words tone={held ? 'ink' : 'mute'} weight={held ? '600' : '400'}>
                  {held ? w.contract.letGo : w.contract.drop}
                </Words>
              ) : null}
            </View>
            <Acts>
              <Act onPress={without}>{w.contract.blank}</Act>
            </Acts>
          </View>
        )}
      </LeadFoot>
    </Tile>
  );
}

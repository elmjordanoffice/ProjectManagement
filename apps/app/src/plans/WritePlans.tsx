/** Having plans written: which they are and what each says, and the language that they are written in. */
import { useState } from 'react';
import { View } from 'react-native';
import { isRegisterPlan } from '@almodeer/domain';
import { plansPageWords, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { Acts, Choices, Go, NotSaved, Panel, Row, Rows, useLook, useTell, Words } from '../kit';
import { Named } from '../documents/FileFields';
import { usePlanWork, type Plan } from './usePlansPage';

export function WritePlans({ plans, deputy, again = false, onClose }: { plans: readonly Pick<Plan, 'of' | 'name' | 'named'>[]; deputy: boolean; /** A draft of it is there already. */ again?: boolean; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = plansPageWords(locale).write;
  const tell = useTell();
  const { write, why } = usePlanWork();
  const [language, setLanguage] = useState<Locale>(locale);
  const n = plans.length;
  const one = plans[0];
  const save = () =>
    write.mutate(
      { kinds: plans.map((p) => p.of.kind), language },
      {
        onSuccess: (done) => {
          tell(pluralise(locale, done.deputy ? w.told : w.toldAlone, n));
          onClose();
        },
      },
    );
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={n === 1 && one ? interpolate(w.one, { plan: one.named }) : pluralise(locale, w.many, n)}
      foot={
        <>
          <Acts>
            <Go waiting={write.isPending} onPress={save}>
              {pluralise(locale, deputy ? w.go : w.alone, n)}
            </Go>
          </Acts>
          {write.error ? <NotSaved error={write.error} why={why(write.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 28 }}>
        {again ? <Words>{w.again}</Words> : null}
        <Named title={w.language}>
          <Choices label={w.language} choices={(['en', 'ar'] as const).map((id) => ({ id, words: w.languages[id] }))} chosen={language} onChoose={setLanguage} />
        </Named>
        <Rows label={plansPageWords(locale).shelf}>
          {plans.map((p) => (
            <Row key={p.of.kind} name={p.name} note={isRegisterPlan(p.of.kind) ? `${m.planKindSummaries[p.of.kind]} ${w.register}.` : m.planKindSummaries[p.of.kind]} />
          ))}
        </Rows>
      </View>
    </Panel>
  );
}

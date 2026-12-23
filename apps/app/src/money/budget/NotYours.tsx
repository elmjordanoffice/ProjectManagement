import { headlines } from '@almodeer/i18n';
import { Act, Acts, Brief, LargeThing, useInFrame, useLook } from '../../kit';

/** The managers keep the budget. Anyone else who follows a link here is told so, and nothing of what is in it. */
export function NotYours() {
  const { locale, m } = useLook();
  const name = m.money.budget.title;
  const plan = { words: m.nav.spaces.plan, href: '/plan' };
  useInFrame({ name, back: plan });
  return (
    <Brief
      name={name}
      top={
        <>
          <LargeThing says={headlines.states.refused({ locale, today: '' })} />
          <Acts>
            <Act href={plan.href}>{plan.words}</Act>
          </Acts>
        </>
      }
    />
  );
}

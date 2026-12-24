import { useLocalSearchParams } from 'expo-router';
import { Project } from '../../../../src/portfolio/Project';

/** A project in the portfolio, for owners, admins and portfolio leads. */
export default function PortfolioProjectRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Project key={id} id={typeof id === 'string' ? id : ''} />;
}

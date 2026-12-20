import { useLocalSearchParams } from 'expo-router';
import { PortfolioProjectPage } from '../../../../src/portfolio/ProjectPage';

/** A project in the portfolio, for owners, admins and portfolio leads (docs/closure-and-portfolio.md section 6.3). */
export default function PortfolioProjectRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PortfolioProjectPage projectId={typeof id === 'string' ? id : ''} />;
}

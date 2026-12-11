import { SpaceHome } from '../../../src/spaces/SpaceHome';

/**
 * Report's home. While Report holds Stages alone it opens there (docs/spaces-and-registers.md section
 * 3.3); once it holds Reports too it lists its pages, each two taps from its tab.
 */
export default function ReportHome() {
  return <SpaceHome space="report" />;
}

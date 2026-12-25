import { ScheduleScreen } from '../../../src/schedule/ScheduleScreen';
import { Between } from '../../../src/shell/between';

export default function Schedule() {
  return (
    <Between side="schedule">
      <ScheduleScreen />
    </Between>
  );
}

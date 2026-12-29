import TaskFormModal from './TaskFormModal';
import TaskView from './TaskView';
import type { Options } from '../hooks/useGet';
import type { Task } from './taskTypes';

export type { Task } from './taskTypes';
export { PRIORITIES, STATUSES } from './taskTypes';

export const same = (list: string[]) => list.map((x): [string, string] => [x, x]);

export default function TaskModal({
  task,
  options,
  initialProject = '',
  initialStatus = 'To Do',
  onClose,
}: {
  task: Task | 'new';
  options: Options;
  initialProject?: string;
  initialStatus?: string;
  onClose: (saved: boolean) => void;
}) {
  if (task === 'new') {
    return (
      <TaskFormModal
        options={options}
        initialProject={initialProject}
        initialStatus={initialStatus}
        onClose={onClose}
      />
    );
  }
  return <TaskView task={task} options={options} onClose={onClose} />;
}
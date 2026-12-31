import { useState } from 'react';
import TaskFormModal from './TaskFormModal';
import TaskView from './TaskView';
import type { Task } from './taskTypes';

export type { Task } from './taskTypes';
export { PRIORITIES, STATUSES } from './taskTypes';

export default function TaskModal({
  task,
  initialStatus = 'To Do',
  initialProjectId = '',
  initialEdit = false,
  onClose,
}: {
  task: Task | 'new';
  initialStatus?: string;
  initialProjectId?: string;
  initialEdit?: boolean;
  onClose: (saved: boolean) => void;
}) {
  const [editing, setEditing] = useState(task === 'new' || initialEdit);
  const [current, setCurrent] = useState<Task | undefined>(task === 'new' ? undefined : task);

  if (editing) {
    return (
      <TaskFormModal
        task={current}
        initialStatus={initialStatus}
        initialProjectId={initialProjectId}
        onClose={(saved) => {
          if (saved) onClose(true);
          else if (current) setEditing(false);
          else onClose(false);
        }}
      />
    );
  }

  if (!current) return null;

  return (
    <TaskView
      task={current}
      onEdit={(updated) => {
        setCurrent(updated);
        setEditing(true);
      }}
      onClose={onClose}
    />
  );
}

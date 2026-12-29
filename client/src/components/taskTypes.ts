export type Task = {
  id: string;
  taskId: string;
  title: string;
  description?: string;
  project?: string;
  projectName?: string;
  assignedTo?: string;
  assigneeName?: string;
  creatorName?: string;
  status: string;
  priority: string;
  startDate?: string;
  dueDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  tags: string[];
  overdue: boolean;
  editable: string[];
};

export const STATUSES = ['Backlog', 'To Do', 'In Progress', 'In Review', 'Testing', 'Completed', 'On Hold'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const BOARD_COLUMNS = STATUSES.filter((status) => status !== 'Backlog');

export function statusSlug(status: string) {
  return status.toLowerCase().replace(/\s+/g, '-');
}

export function formatDate(value?: string) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function dueLabel(task: Pick<Task, 'dueDate' | 'overdue'>) {
  if (!task.dueDate) return 'No due date';
  if (task.overdue) return `Overdue · ${formatDate(task.dueDate)}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.dueDate);
  due.setHours(0, 0, 0, 0);
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return `Due today · ${formatDate(task.dueDate)}`;
  if (diff === 1) return `Due tomorrow · ${formatDate(task.dueDate)}`;
  return formatDate(task.dueDate);
}

export function timeAgo(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}
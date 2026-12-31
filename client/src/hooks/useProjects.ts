import { useGet } from './useGet';
import { useTasksChanged } from './useTasksChanged';

export type ProjectStatus = 'Active' | 'Planned' | 'Completed' | 'Archived';

export type Project = {
  id: string;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  tasks: number;
  completed: number;
  pending: number;
  todo: number;
  inProgress: number;
  inReview: number;
  overdue: number;
  progress: number;
  createdAt?: string;
  updatedAt?: string;
};

export const PROJECT_STATUSES: ProjectStatus[] = ['Active', 'Planned', 'Completed', 'Archived'];

export function useProjects() {
  const { data, error, reload } = useGet<Project[]>('/projects');
  // Project renames, deletions and task counts change together with task data.
  useTasksChanged(reload);
  const projects = Array.isArray(data) ? data : [];
  return { projects, loaded: data !== undefined, error, reload };
}

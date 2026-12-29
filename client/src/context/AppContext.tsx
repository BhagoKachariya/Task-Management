import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGet, type Options } from '../hooks/useGet';

export type Project = {
  id: string;
  name: string;
  key: string;
  description?: string;
  status: string;
  manager?: string;
  members: string[];
  startDate?: string;
  endDate?: string;
  tasks: number;
  progress: number;
};

type AppContextValue = {
  projects: Project[];
  options: Options | undefined;
  currentProject: Project | undefined;
  setProject: (id: string | null) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const projects = useGet<Project[]>('/projects').data ?? [];
  const options = useGet<Options>('/options').data;
  const [searchParams, setSearchParams] = useSearchParams();
  const projectId = searchParams.get('project') ?? '';
  const currentProject = useMemo(
    () => (projectId ? projects.find((project) => project.id === projectId) : undefined),
    [projects, projectId],
  );

  const setProject = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(searchParams);
      if (id) next.set('project', id);
      else next.delete('project');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const value = useMemo(
    () => ({ projects, options, currentProject, setProject }),
    [projects, options, currentProject, setProject],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used inside AppProvider');
  return context;
}
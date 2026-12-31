import { useEffect, useRef } from 'react';

export const TASKS_CHANGED_EVENT = 'flowline:tasks-changed';

/** Tell every mounted page (My Day, Board, layout) that task data changed. */
export function emitTasksChanged() {
  window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));
}

/** Run a callback whenever a task is created, edited, moved or deleted anywhere in the app. */
export function useTasksChanged(callback: () => void) {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener(TASKS_CHANGED_EVENT, handler);
    return () => window.removeEventListener(TASKS_CHANGED_EVENT, handler);
  }, []);
}

type Short = { id: string; taskId: string; title: string; dueDate?: string };
type Count = { name: string; value: number };
export type Overview = { byStatus: Count[]; byPriority: Count[]; upcoming: Short[]; recent: Short[]; projects: { id: string; name: string; progress: number }[] };
export type MemberStat = { id: string; name: string; total: number; completed: number; pending: number; overdue: number; rate: number };

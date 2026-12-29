export type Role = 'admin' | 'manager' | 'member';
export interface User { id: string; fullName: string; email: string; role: Role; department?: string; designation?: string; isActive?: boolean }

export type Role = 'admin' | 'manager' | 'member';
export type UserStatus = 'pending' | 'approved' | 'rejected';
export interface User { id: string; fullName: string; email: string; role: Role; department?: string; designation?: string; isActive?: boolean; status?: UserStatus; manager?: string }

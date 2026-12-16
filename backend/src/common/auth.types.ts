export type AppRole = 'VISITOR' | 'OPERATOR' | 'ADMIN';
export interface AuthenticatedUser { id: string; email: string; displayName: string; role: AppRole }

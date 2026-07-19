/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'Manager' | 'Employee';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  is2FAEnabled: boolean;
  secret2FA: string; // Base32 secret for Google Authenticator TOTP
  createdAt: string;
}

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Stuck';

export interface TaskUpdate {
  id: string;
  text: string;
  timestamp: string;
  authorName: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  deadline: string;
  assignedTo: string[]; // Array of User IDs (Employees)
  status: TaskStatus;
  updates: TaskUpdate[];
  createdBy: string; // Manager User ID
  createdAt: string;
}

export type AuditEventType = 
  | 'REGISTER' 
  | 'LOGIN_ATTEMPT' 
  | '2FA_SETUP' 
  | '2FA_VERIFIED' 
  | '2FA_FAILED' 
  | 'LOGOUT'
  | 'EMPLOYEE_CREATION';

export interface AuditLog {
  id: string;
  userId: string | null;
  email: string;
  eventType: AuditEventType;
  timestamp: string;
  status: 'SUCCESS' | 'FAILURE';
  details: string;
  ipAddress: string;
}

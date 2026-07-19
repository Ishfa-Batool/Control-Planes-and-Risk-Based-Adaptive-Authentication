/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as OTPAuth from 'otpauth';
import { User, Task, AuditLog, UserRole, TaskStatus, AuditEventType } from '../types';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  deleteDoc, 
  limit
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';

// Storage keys for localStorage fallback
const STORAGE_KEYS = {
  USERS: 'uni_project_users',
  TASKS: 'uni_project_tasks',
  LOGS: 'uni_project_logs',
  SESSION: 'uni_project_session',
};

// Simple helper to generate unique IDs
const generateId = () => Math.random().toString(36).substring(2, 11);

// Simulated network latency (in milliseconds) for realistic full-stack database feel
const LATENCY = 300;
const delay = (ms: number = LATENCY) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper to simulate fetching client IP
const getMockIp = (): string => {
  return '192.168.1.' + Math.floor(Math.random() * 254 + 1);
};

// Initial Seed Data to populate the app on first load
const INITIAL_USERS: User[] = [
  {
    id: 'user-manager-1',
    email: 'manager@uni.edu',
    name: 'Dr. Helen Carter',
    role: 'Manager',
    is2FAEnabled: false,
    secret2FA: '', // Will be generated dynamically on first 2FA setup
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(), // 5 days ago
  },
  {
    id: 'user-emp-1',
    email: 'employee@uni.edu',
    name: 'Alex Rivera',
    role: 'Employee',
    is2FAEnabled: false,
    secret2FA: '', // Will be generated dynamically on first 2FA setup
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(), // 4 days ago
  },
  {
    id: 'user-emp-2',
    email: 'sarah.jones@uni.edu',
    name: 'Sarah Jones',
    role: 'Employee',
    is2FAEnabled: false,
    secret2FA: '',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
  }
];

// Initial Seed Tasks
const INITIAL_TASKS: Task[] = [
  {
    id: 'task-1',
    title: 'University Website Redesign',
    description: 'Redesign the computer science department homepage to be modern, responsive, and accessible. Please focus on standard navigation, clear layout grid, and high contrast.',
    deadline: '2026-08-15',
    assignedTo: ['user-emp-1'],
    status: 'In Progress',
    updates: [
      {
        id: 'update-11',
        text: 'Completed initial wireframes and font selections.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(), // 5 hours ago
        authorName: 'Alex Rivera'
      }
    ],
    createdBy: 'user-manager-1',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
  },
  {
    id: 'task-2',
    title: 'Database Security Audit',
    description: 'Perform a comprehensive security audit of the mock relational tables and Firestore configurations, checking access controls.',
    deadline: '2026-07-30',
    assignedTo: ['user-emp-1', 'user-emp-2'],
    status: 'Pending',
    updates: [],
    createdBy: 'user-manager-1',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
  }
];

// Pre-seeded Passwords (using simple storage for standard simulation)
const PASSWORDS: Record<string, string> = {
  'manager@uni.edu': 'password123',
  'employee@uni.edu': 'password123',
  'sarah.jones@uni.edu': 'password123',
};

// Seeding Firestore mechanism
let isSeeding = false;
export async function seedFirestoreIfNeeded(): Promise<void> {
  if (!isFirebaseConfigured || !db || isSeeding) return;
  isSeeding = true;
  try {
    const usersCol = collection(db, 'users');
    const userSnapshot = await getDocs(usersCol);
    if (userSnapshot.empty) {
      console.log('[Firestore] Seeding initial data collection...');
      
      // Seed users and default passwords in separate Firestore collections
      for (const user of INITIAL_USERS) {
        await setDoc(doc(db, 'users', user.id), user);
        await setDoc(doc(db, 'passwords', user.email.toLowerCase()), { 
          password: PASSWORDS[user.email] || 'password123' 
        });
      }

      // Seed standard compliance tasks
      for (const task of INITIAL_TASKS) {
        await setDoc(doc(db, 'tasks', task.id), task);
      }

      console.log('[Firestore] Seed data collections initialized successfully.');
    }
  } catch (error) {
    console.error('[Firestore] Error seeding initial collections:', error);
  } finally {
    isSeeding = false;
  }
}

// Local Storage Fallback helpers
function getStoredUsers(): User[] {
  const data = localStorage.getItem(STORAGE_KEYS.USERS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    localStorage.setItem('uni_passwords', JSON.stringify(PASSWORDS));
    return INITIAL_USERS;
  }
  return JSON.parse(data);
}

function saveStoredUsers(users: User[]) {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
}

function getStoredPasswords(): Record<string, string> {
  const data = localStorage.getItem('uni_passwords');
  return data ? JSON.parse(data) : PASSWORDS;
}

function saveStoredPasswords(passwords: Record<string, string>) {
  localStorage.setItem('uni_passwords', JSON.stringify(passwords));
}

function getStoredTasks(): Task[] {
  const data = localStorage.getItem(STORAGE_KEYS.TASKS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(INITIAL_TASKS));
    return INITIAL_TASKS;
  }
  return JSON.parse(data);
}

function saveStoredTasks(tasks: Task[]) {
  localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
}

export function getStoredLogs(): AuditLog[] {
  const data = localStorage.getItem(STORAGE_KEYS.LOGS);
  return data ? JSON.parse(data) : [];
}

function saveStoredLogs(logs: AuditLog[]) {
  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
}

// Security Audit Log Helper
export async function logAuditEvent(
  userId: string | null,
  email: string,
  eventType: AuditEventType,
  status: 'SUCCESS' | 'FAILURE',
  details: string
): Promise<AuditLog> {
  const newLog: AuditLog = {
    id: 'log-' + generateId(),
    userId,
    email,
    eventType,
    timestamp: new Date().toISOString(),
    status,
    details,
    ipAddress: getMockIp(),
  };
  
  if (isFirebaseConfigured && db) {
    try {
      await seedFirestoreIfNeeded();
      await setDoc(doc(db, 'logs', newLog.id), newLog);
    } catch (e) {
      console.error('[Firestore] Failed to post audit log event:', e);
    }
  } else {
    const logs = getStoredLogs();
    logs.unshift(newLog); // Newest logs first
    saveStoredLogs(logs);
  }
  return newLog;
}

// Database Services Layer
export const dbService = {
  // --- AUTH SERVICES ---
  auth: {
    // Basic sign in (Checks credentials, creates initial session status)
    signIn: async (email: string, password: string): Promise<{ user: User; requires2FA: boolean }> => {
      await delay();
      const trimmedEmail = email.trim().toLowerCase();
      
      let user: User | undefined;
      let isPasswordCorrect = false;

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const passDoc = await getDoc(doc(db, 'passwords', trimmedEmail));
          if (passDoc.exists()) {
            const dbPass = passDoc.data().password;
            if (dbPass === password) {
              isPasswordCorrect = true;
            }
          }

          if (isPasswordCorrect) {
            const q = query(collection(db, 'users'), where('email', '==', trimmedEmail), limit(1));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
              user = querySnapshot.docs[0].data() as User;
            }
          }
        } catch (e) {
          console.error('[Firestore] Sign-in error:', e);
          throw new Error('Database sign-in error occurred.');
        }
      } else {
        const users = getStoredUsers();
        user = users.find((u) => u.email.toLowerCase() === trimmedEmail);
        const passwords = getStoredPasswords();
        if (user && passwords[trimmedEmail] === password) {
          isPasswordCorrect = true;
        }
      }
      
      if (!user || !isPasswordCorrect) {
        await logAuditEvent(
          user ? user.id : null,
          trimmedEmail,
          'LOGIN_ATTEMPT',
          'FAILURE',
          'Invalid email or password'
        );
        throw new Error('Invalid email or password.');
      }

      // Log successful credentials verification
      await logAuditEvent(
        user.id,
        user.email,
        'LOGIN_ATTEMPT',
        'SUCCESS',
        'Credentials verified. Proceeding to 2FA stage.'
      );

      return {
        user,
        requires2FA: true, // System demands 2FA for all users
      };
    },

    // 2FA Secret Generation (Generates TOTP Setup)
    generate2FASetup: (user: User): { secret: string; qrCodeUrl: string } => {
      // Check if user already has a secret, if not, generate one
      let secretBase32 = user.secret2FA;
      if (!secretBase32) {
        const secret = new OTPAuth.Secret({ size: 20 });
        secretBase32 = secret.base32;
      }

      const totp = new OTPAuth.TOTP({
        issuer: 'UniProject',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: secretBase32,
      });

      const otpauthUri = totp.toString();
      // Use qrserver API to render scannable QR Code dynamically (safe & lightweight)
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
        otpauthUri
      )}`;

      return {
        secret: secretBase32,
        qrCodeUrl,
      };
    },

    // Verify TOTP code
    verify2FA: async (userId: string, code: string, tempSecret?: string): Promise<User> => {
      await delay();
      
      let user: User | undefined;
      let userIdx = -1;
      let users: User[] = [];

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const userDoc = await getDoc(doc(db, 'users', userId));
          if (userDoc.exists()) {
            user = userDoc.data() as User;
          }
        } catch (e) {
          console.error('[Firestore] verify2FA fetch error:', e);
        }
      } else {
        users = getStoredUsers();
        userIdx = users.findIndex((u) => u.id === userId);
        if (userIdx !== -1) {
          user = users[userIdx];
        }
      }
      
      if (!user) {
        throw new Error('User not found.');
      }

      const activeSecret = tempSecret || user.secret2FA;

      if (!activeSecret) {
        throw new Error('2FA has not been initiated for this user.');
      }

      const totp = new OTPAuth.TOTP({
        issuer: 'UniProject',
        label: user.email,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: activeSecret,
      });

      // Validate the 6-digit code
      const delta = totp.validate({
        token: code.trim(),
        window: 2, // Allow 60 second clock drift
      });

      if (delta === null) {
        await logAuditEvent(
          user.id,
          user.email,
          '2FA_FAILED',
          'FAILURE',
          'Invalid TOTP code entered'
        );
        throw new Error('Invalid verification code. Please check your authenticator app.');
      }

      // If verifying for the setup stage, activate 2FA in database
      const isFirstTimeSetup = !user.is2FAEnabled;
      if (isFirstTimeSetup) {
        user.is2FAEnabled = true;
        user.secret2FA = activeSecret;
        
        if (isFirebaseConfigured && db) {
          try {
            await setDoc(doc(db, 'users', user.id), user);
          } catch (e) {
            console.error('[Firestore] verify2FA write user error:', e);
          }
        } else {
          users[userIdx] = user;
          saveStoredUsers(users);
        }

        await logAuditEvent(
          user.id,
          user.email,
          '2FA_SETUP',
          'SUCCESS',
          'Completed first-time Google Authenticator setup successfully.'
        );
      } else {
        await logAuditEvent(
          user.id,
          user.email,
          '2FA_VERIFIED',
          'SUCCESS',
          '2FA authentication token verified successfully.'
        );
      }

      // Set active user session
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
      return user;
    },

    // Log Out
    signOut: async (user: User | null): Promise<void> => {
      await delay();
      if (user) {
        await logAuditEvent(user.id, user.email, 'LOGOUT', 'SUCCESS', 'User logged out.');
      }
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    },

    // Get current logged-in user session
    getCurrentUser: (): User | null => {
      const data = localStorage.getItem(STORAGE_KEYS.SESSION);
      return data ? JSON.parse(data) : null;
    }
  },

  // --- USER SERVICES ---
  users: {
    // Get list of employees
    getEmployees: async (): Promise<User[]> => {
      await delay();
      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const q = query(collection(db, 'users'), where('role', '==', 'Employee'));
          const querySnapshot = await getDocs(q);
          const list: User[] = [];
          querySnapshot.forEach((doc) => {
            list.push(doc.data() as User);
          });
          return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        } catch (e) {
          console.error('[Firestore] getEmployees error:', e);
        }
      }
      const users = getStoredUsers();
      return users.filter((u) => u.role === 'Employee');
    },

    // Get all users
    getAllUsers: async (): Promise<User[]> => {
      await delay();
      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const querySnapshot = await getDocs(collection(db, 'users'));
          const list: User[] = [];
          querySnapshot.forEach((doc) => {
            list.push(doc.data() as User);
          });
          return list;
        } catch (e) {
          console.error('[Firestore] getAllUsers error:', e);
        }
      }
      return getStoredUsers();
    },

    // Create an employee (Only Manager can do this)
    createEmployee: async (
      managerId: string,
      managerEmail: string,
      email: string,
      name: string,
      temporaryPassword = 'password123'
    ): Promise<User> => {
      await delay();
      const trimmedEmail = email.trim().toLowerCase();
      let emailExists = false;

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const userDoc = await getDoc(doc(db, 'passwords', trimmedEmail));
          if (userDoc.exists()) {
            emailExists = true;
          }
        } catch (e) {
          console.error('[Firestore] check exists error:', e);
        }
      } else {
        const users = getStoredUsers();
        emailExists = users.some((u) => u.email.toLowerCase() === trimmedEmail);
      }

      if (emailExists) {
        await logAuditEvent(
          managerId,
          managerEmail,
          'EMPLOYEE_CREATION',
          'FAILURE',
          `Failed to create employee: Email ${trimmedEmail} already exists`
        );
        throw new Error('User with this email already exists.');
      }

      const newEmployee: User = {
        id: 'user-' + generateId(),
        email: trimmedEmail,
        name: name.trim(),
        role: 'Employee',
        is2FAEnabled: false,
        secret2FA: '',
        createdAt: new Date().toISOString(),
      };

      if (isFirebaseConfigured && db) {
        try {
          await setDoc(doc(db, 'users', newEmployee.id), newEmployee);
          await setDoc(doc(db, 'passwords', trimmedEmail), { password: temporaryPassword });
        } catch (e) {
          console.error('[Firestore] createEmployee error:', e);
          throw new Error('Failed to save new user to Firestore database.');
        }
      } else {
        const users = getStoredUsers();
        users.push(newEmployee);
        saveStoredUsers(users);

        const passwords = getStoredPasswords();
        passwords[trimmedEmail] = temporaryPassword;
        saveStoredPasswords(passwords);
      }

      await logAuditEvent(
        managerId,
        managerEmail,
        'EMPLOYEE_CREATION',
        'SUCCESS',
        `Successfully created employee profile: ${name} (${trimmedEmail})`
      );

      return newEmployee;
    }
  },

  // --- TASK SERVICES ---
  tasks: {
    getTasks: async (): Promise<Task[]> => {
      await delay();
      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const querySnapshot = await getDocs(collection(db, 'tasks'));
          const list: Task[] = [];
          querySnapshot.forEach((doc) => {
            list.push(doc.data() as Task);
          });
          return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } catch (e) {
          console.error('[Firestore] getTasks error:', e);
        }
      }
      return getStoredTasks();
    },

    createTask: async (
      managerId: string,
      title: string,
      description: string,
      deadline: string,
      assignedTo: string[]
    ): Promise<Task> => {
      await delay();
      const newTask: Task = {
        id: 'task-' + generateId(),
        title: title.trim(),
        description: description.trim(),
        deadline,
        assignedTo,
        status: 'Pending',
        updates: [],
        createdBy: managerId,
        createdAt: new Date().toISOString(),
      };

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          await setDoc(doc(db, 'tasks', newTask.id), newTask);
        } catch (e) {
          console.error('[Firestore] createTask error:', e);
          throw new Error('Failed to save new task to Firestore.');
        }
      } else {
        const tasks = getStoredTasks();
        tasks.unshift(newTask);
        saveStoredTasks(tasks);
      }
      return newTask;
    },

    updateTaskStatus: async (
      taskId: string,
      status: TaskStatus,
      userId: string,
      userName: string
    ): Promise<Task> => {
      await delay();
      let task: Task | undefined;
      let taskIdx = -1;
      let tasks: Task[] = [];

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const taskDoc = await getDoc(doc(db, 'tasks', taskId));
          if (taskDoc.exists()) {
            task = taskDoc.data() as Task;
          }
        } catch (e) {
          console.error('[Firestore] getTask for update error:', e);
        }
      } else {
        tasks = getStoredTasks();
        taskIdx = tasks.findIndex((t) => t.id === taskId);
        if (taskIdx !== -1) {
          task = tasks[taskIdx];
        }
      }

      if (!task) {
        throw new Error('Task not found.');
      }

      const oldStatus = task.status;
      task.status = status;

      const updateText = `Status updated from "${oldStatus}" to "${status}".`;
      task.updates.unshift({
        id: 'update-' + generateId(),
        text: updateText,
        timestamp: new Date().toISOString(),
        authorName: userName,
      });

      if (isFirebaseConfigured && db) {
        try {
          await setDoc(doc(db, 'tasks', task.id), task);
        } catch (e) {
          console.error('[Firestore] updateTaskStatus error:', e);
          throw new Error('Failed to update task status in Firestore.');
        }
      } else {
        tasks[taskIdx] = task;
        saveStoredTasks(tasks);
      }
      return task;
    },

    addTaskUpdate: async (
      taskId: string,
      text: string,
      userId: string,
      userName: string
    ): Promise<Task> => {
      await delay();
      let task: Task | undefined;
      let taskIdx = -1;
      let tasks: Task[] = [];

      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const taskDoc = await getDoc(doc(db, 'tasks', taskId));
          if (taskDoc.exists()) {
            task = taskDoc.data() as Task;
          }
        } catch (e) {
          console.error('[Firestore] getTask for text update error:', e);
        }
      } else {
        tasks = getStoredTasks();
        taskIdx = tasks.findIndex((t) => t.id === taskId);
        if (taskIdx !== -1) {
          task = tasks[taskIdx];
        }
      }

      if (!task) {
        throw new Error('Task not found.');
      }

      task.updates.unshift({
        id: 'update-' + generateId(),
        text: text.trim(),
        timestamp: new Date().toISOString(),
        authorName: userName,
      });

      if (isFirebaseConfigured && db) {
        try {
          await setDoc(doc(db, 'tasks', task.id), task);
        } catch (e) {
          console.error('[Firestore] addTaskUpdate error:', e);
          throw new Error('Failed to add update comment to Firestore.');
        }
      } else {
        tasks[taskIdx] = task;
        saveStoredTasks(tasks);
      }
      return task;
    }
  },

  // --- AUDIT LOGGER ---
  auditLogs: {
    getLogs: async (): Promise<AuditLog[]> => {
      await delay();
      if (isFirebaseConfigured && db) {
        await seedFirestoreIfNeeded();
        try {
          const querySnapshot = await getDocs(collection(db, 'logs'));
          const list: AuditLog[] = [];
          querySnapshot.forEach((doc) => {
            list.push(doc.data() as AuditLog);
          });
          return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        } catch (e) {
          console.error('[Firestore] getLogs error:', e);
        }
      }
      return getStoredLogs();
    },
    clearLogs: async (): Promise<void> => {
      await delay();
      if (isFirebaseConfigured && db) {
        try {
          const querySnapshot = await getDocs(collection(db, 'logs'));
          for (const d of querySnapshot.docs) {
            await deleteDoc(doc(db, 'logs', d.id));
          }
          return;
        } catch (e) {
          console.error('[Firestore] clearLogs error:', e);
        }
      }
      saveStoredLogs([]);
    }
  }
};

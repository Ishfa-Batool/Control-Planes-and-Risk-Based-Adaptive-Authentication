/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { dbService } from './services/db';
import { User } from './types';
import Navbar from './components/Navbar';
import AuthCard from './components/AuthCard';
import ManagerDashboard from './components/ManagerDashboard';
import EmployeeDashboard from './components/EmployeeDashboard';
import { ShieldCheck, Info } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Load session from browser's storage on startup
  useEffect(() => {
    const sessionUser = dbService.auth.getCurrentUser();
    if (sessionUser) {
      setCurrentUser(sessionUser);
    }
    setIsInitializing(false);
  }, []);

  // Set logged-in session state
  const handleAuthSuccess = (user: User) => {
    setCurrentUser(user);
  };

  // Terminate session state
  const handleLogout = async () => {
    if (currentUser) {
      await dbService.auth.signOut(currentUser);
      setCurrentUser(null);
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-600 border-t-transparent"></div>
        <p className="text-[10px] font-bold text-slate-400 font-mono tracking-widest uppercase">
          Initializing Secure Shield Environment...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100 selection:text-indigo-900" id="app-root-container">
      {currentUser ? (
        // Authenticated Environment
        <div className="flex flex-col min-h-screen" id="authenticated-layout">
          <Navbar user={currentUser} onLogout={handleLogout} />
          
          <main className="flex-1 bg-slate-50/50 py-4">
            {currentUser.role === 'Manager' ? (
              <ManagerDashboard currentManager={currentUser} />
            ) : (
              <EmployeeDashboard currentEmployee={currentUser} />
            )}
          </main>

          <footer className="bg-white border-t border-slate-200 py-6 text-center text-[10px] text-slate-400 font-mono uppercase tracking-wider">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
              <span id="footer-copyright">
                © {new Date().getFullYear()} UniTask Secure Inc. • Academic Compliance Edition
              </span>
              <span className="flex items-center space-x-1.5 text-indigo-600 font-bold">
                <ShieldCheck className="h-4 w-4" />
                <span>2FA Activated via Google Authenticator</span>
              </span>
            </div>
          </footer>
        </div>
      ) : (
        // Access Gateway (Unauthenticated Environment)
        <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-slate-50" id="gateway-layout">
          <div className="sm:mx-auto sm:w-full sm:max-w-md">
            <AuthCard onAuthSuccess={handleAuthSuccess} />
          </div>

          <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start space-x-3 text-slate-700 shadow-xs">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
              <div className="text-[11px] leading-relaxed">
                <p className="font-bold text-slate-800 uppercase tracking-wider text-[10px] font-mono">Security Compliance Notice</p>
                <p className="mt-1 text-slate-500 font-sans">
                  All security operations, access authorizations, and workspace updates are logged to immutable audit trails. Multi-Factor Authentication (MFA) is strictly enforced for all portal accounts.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

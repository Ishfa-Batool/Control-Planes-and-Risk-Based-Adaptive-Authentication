/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LogOut, Shield, User as UserIcon, Cloud, CloudOff } from 'lucide-react';
import { User } from '../types';
import { isFirebaseConfigured } from '../services/firebase';

interface NavbarProps {
  user: User;
  onLogout: () => void;
}

export default function Navbar({ user, onLogout }: NavbarProps) {
  return (
    <header id="app-header" className="bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo Section */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="bg-indigo-600 text-white p-2 rounded-xl flex items-center justify-center shadow-sm">
                <Shield className="h-5 w-5" id="navbar-shield-icon" />
              </div>
              <div>
                <span className="text-lg font-bold text-slate-800 tracking-tight block leading-tight font-display">
                  UniTask Pro
                </span>
                <span className="text-[10px] text-slate-400 font-mono tracking-wider uppercase block font-semibold">
                  Security & Audit Portal
                </span>
              </div>
            </div>

            {/* Firebase Sync Status Badge */}
            <div className="hidden md:flex items-center">
              {isFirebaseConfigured ? (
                <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2.5 py-1 rounded-md border border-emerald-200 flex items-center gap-1.5 font-mono shadow-xs">
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
                  <span>FIRESTORE ONLINE</span>
                </span>
              ) : (
                <span 
                  className="bg-amber-50 text-amber-700 text-[10px] font-bold px-2.5 py-1 rounded-md border border-amber-200 flex items-center gap-1.5 font-mono cursor-help shadow-xs"
                  title="Running locally on localStorage. Data is securely saved in your browser."
                >
                  <CloudOff className="h-3.5 w-3.5 text-amber-600" />
                  <span>LOCAL DATABASE</span>
                </span>
              )}
            </div>
          </div>

          {/* User Information & Actions */}
          <div className="flex items-center space-x-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-800">{user.name}</span>
              <div className="flex items-center justify-end space-x-2 mt-0.5">
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold tracking-wide uppercase ${
                  user.role === 'Manager' 
                    ? 'bg-indigo-100 text-indigo-700' 
                    : 'bg-slate-100 text-slate-700'
                }`}>
                  {user.role}
                </span>
                {user.is2FAEnabled && (
                  <span className="bg-emerald-50 text-emerald-700 text-[9px] px-1.5 py-0.5 rounded flex items-center space-x-1 font-bold font-mono border border-emerald-200">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                    <span>2FA VERIFIED</span>
                  </span>
                )}
              </div>
            </div>

            <div className="h-8 w-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 border border-slate-200 font-bold text-xs">
              {user.name.split(' ').map(n => n[0]).join('')}
            </div>

            <button
              id="btn-sign-out"
              onClick={onLogout}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-150 border border-slate-200 hover:border-red-200"
              title="Log Out of Session"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

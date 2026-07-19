/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  KeyRound, 
  ShieldCheck, 
  ShieldAlert, 
  Copy, 
  Check, 
  AlertCircle, 
  ArrowLeft, 
  Lock, 
  Smartphone,
  Eye,
  EyeOff
} from 'lucide-react';
import { dbService } from '../services/db';
import { User } from '../types';

interface AuthCardProps {
  onAuthSuccess: (user: User) => void;
}

type AuthStage = 'CREDENTIALS' | 'SETUP_2FA' | 'VERIFY_2FA';

export default function AuthCard({ onAuthSuccess }: AuthCardProps) {
  const [stage, setStage] = useState<AuthStage>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  
  // Transient state during login process
  const [tempUser, setTempUser] = useState<User | null>(null);
  const [temp2FASecret, setTemp2FASecret] = useState('');
  const [tempQRUrl, setTempQRUrl] = useState('');
  
  // Feedback states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copied, setCopied] = useState(false);

  // Copy secret code to clipboard
  const handleCopySecret = () => {
    navigator.clipboard.writeText(temp2FASecret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Step 1: Submit Credentials
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const result = await dbService.auth.signIn(email, password);
      const user = result.user;
      setTempUser(user);

      if (!user.is2FAEnabled) {
        // First-time login: needs to set up 2FA
        const { secret, qrCodeUrl } = dbService.auth.generate2FASetup(user);
        setTemp2FASecret(secret);
        setTempQRUrl(qrCodeUrl);
        setStage('SETUP_2FA');
        setSuccessMessage('Credentials verified. Complete Google Authenticator 2FA activation to enter.');
      } else {
        // Subsequent login: verify active 2FA
        setStage('VERIFY_2FA');
        setSuccessMessage('Credentials verified. Enter your authenticator security token.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2 & 3: Submit 2FA Token
  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempUser) return;

    if (totpCode.trim().length !== 6 || isNaN(Number(totpCode))) {
      setErrorMessage('Please enter a valid 6-digit numeric security token.');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');

    try {
      // If setup stage, verify against temp secret. Else, verify against saved user secret.
      const isSetup = stage === 'SETUP_2FA';
      const verifiedUser = await dbService.auth.verify2FA(
        tempUser.id, 
        totpCode, 
        isSetup ? temp2FASecret : undefined
      );
      
      setSuccessMessage('2FA Verification successful! Loading portal...');
      setTimeout(() => {
        onAuthSuccess(verifiedUser);
      }, 500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid verification token.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset state to credentials login
  const resetToCredentials = () => {
    setStage('CREDENTIALS');
    setTempUser(null);
    setTemp2FASecret('');
    setTempQRUrl('');
    setTotpCode('');
    setErrorMessage('');
    setSuccessMessage('');
  };

  return (
    <div className="w-full max-w-md mx-auto" id="auth-card-container">
      {/* Visual Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center bg-slate-50 p-3.5 rounded-xl mb-4 border border-slate-200 shadow-xs">
          <ShieldCheck className="h-8 w-8 text-indigo-600" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 font-display">
          {stage === 'CREDENTIALS' && 'Sign In to Portal'}
          {stage === 'SETUP_2FA' && 'Enforce MFA Security'}
          {stage === 'VERIFY_2FA' && '2-Factor Verification'}
        </h1>
        <p className="text-xs text-slate-500 mt-2">
          {stage === 'CREDENTIALS' && 'Access your University Task Management system safely.'}
          {stage === 'SETUP_2FA' && 'Pair your device with Google Authenticator.'}
          {stage === 'VERIFY_2FA' && 'Enter your 6-digit Authenticator code.'}
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-8 relative overflow-hidden transition-all duration-300">
        
        {/* State Banner Feedback */}
        {errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-3 text-red-700 animate-fadeIn" id="auth-error-banner">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
            <div className="text-xs font-semibold leading-relaxed">{errorMessage}</div>
          </div>
        )}

        {successMessage && !errorMessage && (
          <div className="mb-6 p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl flex items-start space-x-3 text-emerald-800 animate-fadeIn" id="auth-success-banner">
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600" />
            <div className="text-xs font-semibold leading-relaxed">{successMessage}</div>
          </div>
        )}

        {/* --- CREDENTIALS SCREEN --- */}
        {stage === 'CREDENTIALS' && (
          <form onSubmit={handleCredentialsSubmit} className="space-y-5" id="form-login-credentials">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 font-mono">
                University Email Address
              </label>
              <div className="relative">
                <input
                  id="input-login-email"
                  type="email"
                  required
                  placeholder="name@uni.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600 transition-all text-sm text-slate-800 placeholder:text-slate-400 font-medium"
                />
                <span className="absolute inset-y-0 right-4 flex items-center text-slate-400 font-mono text-sm">@</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 font-mono">
                Password
              </label>
              <div className="relative">
                <input
                  id="input-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-4 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600 transition-all text-sm text-slate-800 placeholder:text-slate-400 font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              id="btn-login-verify"
              type="submit"
              disabled={isLoading}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></span>
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Verify Credentials</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* --- SETUP 2FA SCREEN (FOR FIRST-TIME USERS) --- */}
        {stage === 'SETUP_2FA' && (
          <form onSubmit={handle2FASubmit} className="space-y-6" id="form-setup-2fa">
            <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 flex items-start space-x-3 text-amber-800">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <h4 className="font-bold text-[10px] uppercase tracking-wider font-mono">First-Time Setup Required</h4>
                <p className="text-xs mt-1 leading-relaxed text-amber-700">
                  As a university security directive, all portals require a paired Google Authenticator token prior to accessing dashboards.
                </p>
              </div>
            </div>

            {/* QR Code and secret container */}
            <div className="flex flex-col items-center py-5 bg-slate-50 rounded-2xl border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 mb-3 uppercase tracking-wider font-mono">
                1. Scan QR Code
              </p>
              
              <div className="bg-white p-3 rounded-xl shadow-xs border border-slate-200">
                <img 
                  src={tempQRUrl} 
                  alt="MFA QR Code" 
                  className="w-40 h-40 pointer-events-none" 
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="mt-4 px-4 w-full text-center">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider font-bold mb-2 font-mono">
                  Or manual secret key entry
                </p>
                <div className="inline-flex items-center space-x-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                  <span className="text-xs font-mono font-bold text-indigo-700 select-all tracking-wider">{temp2FASecret}</span>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors"
                    title="Copy secret key"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center font-mono">
                2. Enter 6-Digit Authenticator Token
              </label>
              <input
                id="input-setup-totp"
                type="text"
                required
                maxLength={6}
                placeholder="000 000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600 transition-all text-xl font-bold font-mono tracking-[0.3em] text-slate-800 placeholder:text-slate-300"
              />
            </div>

            <div className="flex flex-col space-y-3">
              <button
                id="btn-confirm-setup-2fa"
                type="submit"
                disabled={isLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></span>
                    <span>Validating Setup...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>Verify & Save Setup</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetToCredentials}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center justify-center space-x-1 py-1 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Go back to Login</span>
              </button>
            </div>
          </form>
        )}

        {/* --- VERIFY 2FA TOKEN SCREEN (SUBSEQUENT LOGINS) --- */}
        {stage === 'VERIFY_2FA' && (
          <form onSubmit={handle2FASubmit} className="space-y-6" id="form-verify-2fa">
            <div className="flex flex-col items-center py-5 bg-slate-50 rounded-2xl border border-slate-200">
              <Smartphone className="h-10 w-10 text-slate-600 mb-3" />
              <p className="text-xs font-medium text-slate-600 text-center max-w-xs px-4 leading-relaxed">
                Open your <span className="text-slate-800 font-bold">Google Authenticator</span> app and submit the dynamic 6-digit passcode for <span className="font-mono text-[11px] text-slate-500 block mt-1">{tempUser?.email}</span>
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center font-mono">
                Security Passcode
              </label>
              <input
                id="input-verify-totp"
                type="text"
                required
                maxLength={6}
                placeholder="000 000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600 transition-all text-xl font-bold font-mono tracking-[0.3em] text-slate-800 placeholder:text-slate-300"
              />
            </div>

            <div className="flex flex-col space-y-3">
              <button
                id="btn-authenticate-totp"
                type="submit"
                disabled={isLoading}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl shadow-xs transition-all duration-150 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></span>
                    <span>Validating Passcode...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Authorize Access</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetToCredentials}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center justify-center space-x-1 py-1 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Go back to Login</span>
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}

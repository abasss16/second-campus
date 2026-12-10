/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Lock, Mail, User, School, Phone, ArrowRight, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { appStore } from '../lib/store';

import { Profile } from '../types';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccess: (profile?: Profile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  
  // Login State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUniversity, setRegUniversity] = useState('Universitas Indonesia');
  const [regFaculty, setRegFaculty] = useState('Fakultas Teknik');
  const [regPhone, setRegPhone] = useState('081234567890');
  const [regPassword, setRegPassword] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const loggedProfile = await appStore.loginUser(loginEmail.trim(), loginPassword.trim());
      onSuccess(loggedProfile);
    } catch (err: any) {
      console.warn('[AuthModal Login Notice]', err?.message || err);
      setErrorMessage(err.message || 'Gagal masuk akun. Periksa kembali email dan password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!regName.trim() || !regEmail.trim()) {
      setErrorMessage('Nama dan email kampus wajib diisi.');
      return;
    }

    if (regPassword && regPassword.length < 6) {
      setErrorMessage('Password minimal 6 karakter untuk keamanan akun Anda.');
      return;
    }

    setIsLoading(true);

    try {
      const newProfile = await appStore.registerUser(
        regName.trim(),
        regEmail.trim(),
        regPassword.trim() || 'Campus2026!',
        regUniversity.trim(),
        regFaculty.trim(),
        regPhone.trim()
      );
      onSuccess(newProfile);
    } catch (err: any) {
      console.warn('[AuthModal Register Notice]', err?.message || err);
      setErrorMessage(err.message || 'Gagal mendaftar akun.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        
        {/* Header Tabs */}
        <div className="bg-[#FAF6F0]/95 backdrop-blur-md px-6 pt-5 pb-3 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setMode('login'); setErrorMessage(null); }}
              className={`text-sm font-bold pb-1 transition-all border-b-2 ${
                mode === 'login' ? 'border-[#B8860B] text-[#B8860B]' : 'border-transparent text-[#6B6560] hover:text-[#1A1818]'
              }`}
            >
              Masuk Akun
            </button>
            <span className="text-[#6B6560]">·</span>
            <button
              onClick={() => { setMode('register'); setErrorMessage(null); }}
              className={`text-sm font-bold pb-1 transition-all border-b-2 ${
                mode === 'register' ? 'border-[#B8860B] text-[#B8860B]' : 'border-transparent text-[#6B6560] hover:text-[#1A1818]'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-2xl text-xs space-y-1.5 shadow-xs">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="font-semibold leading-snug">{errorMessage}</div>
              </div>
              {(errorMessage.toLowerCase().includes('database error querying schema') || errorMessage.toLowerCase().includes('skema internal')) && (
                <div className="text-[11px] text-red-700 bg-red-100/70 p-2.5 rounded-xl mt-1.5 leading-relaxed space-y-1 border border-red-200/60">
                  <p className="font-semibold">Langkah Perbaikan di Supabase:</p>
                  <ol className="list-decimal pl-4 space-y-0.5 text-[10px]">
                    <li>Buka Dashboard Supabase → Pilih menu <strong>SQL Editor</strong>.</li>
                    <li>Jalankan skrip pembersihan: <code>supabase/migrations/20261025_cleanup_auth_triggers_and_rls.sql</code>.</li>
                    <li>Skrip ini akan menghapus trigger lawas yang memblokir login dan mengaktifkan akun Super Admin.</li>
                  </ol>
                </div>
              )}
              {(errorMessage.toLowerCase().includes('rate limit') || errorMessage.toLowerCase().includes('konfirmasi email')) && (
                <div className="text-[11px] text-amber-900 bg-amber-50 p-2.5 rounded-xl mt-1.5 leading-relaxed space-y-1 border border-amber-200">
                  <p className="font-semibold">Solusi di Supabase Dashboard:</p>
                  <ol className="list-decimal pl-4 space-y-0.5 text-[10px]">
                    <li>Buka Supabase Dashboard → <strong>Authentication</strong> → <strong>Providers</strong> → <strong>Email</strong>.</li>
                    <li><strong>Matikan (OFF)</strong> toggle <strong>Confirm email</strong> lalu klik <strong>Save</strong>.</li>
                    <li>Dengan begitu pendaftaran tidak terkena limit email bawaan Supabase (2 email/jam) dan akun langsung aktif.</li>
                  </ol>
                </div>
              )}
            </div>
          )}

          {mode === 'login' ? (
            /* Login Form */
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Email Mahasiswa</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="nama@student.ui.ac.id"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    placeholder="Masukkan kata sandi akun"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-xs transition-all shadow-md mt-2 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Memproses Masuk...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk Sekarang</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* Register Form */
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Nama Lengkap</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Farhan Ramadhan"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Email Mahasiswa / Umum</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="farhan@student.ac.id"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Password Akun</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    placeholder="Minimal 6 karakter"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1A1818] mb-1">Kampus / Universitas</label>
                  <input
                    type="text"
                    value={regUniversity}
                    onChange={(e) => setRegUniversity(e.target.value)}
                    className="w-full p-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1A1818] mb-1">Fakultas</label>
                  <input
                    type="text"
                    value={regFaculty}
                    onChange={(e) => setRegFaculty(e.target.value)}
                    className="w-full p-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1A1818] mb-1">Nomor WhatsApp Aktif</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="081234567890"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
              </div>

              <div className="bg-[#C5A880]/15 border border-[#C5A880]/20 p-2.5 rounded-xl text-[11px] text-[#B8860B]">
                ✓ Satu akun otomatis dapat membeli, menawar, dan menjual barang di lingkungan kampus.
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-xs transition-all shadow-md mt-2 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Mendaftarkan Akun...</span>
                  </>
                ) : (
                  <>
                    <span>Daftar Akun Mahasiswa</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};

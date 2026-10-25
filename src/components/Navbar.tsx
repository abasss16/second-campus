/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Bell, User, ShoppingBag, Store, 
  Clock, ShieldAlert, LogOut, ChevronDown, CheckCheck, 
  HelpCircle, RefreshCw, Menu, X, Compass
} from 'lucide-react';
import { Profile, AppNotification } from '../types';
import { appStore, formatDateId } from '../lib/store';

interface NavbarProps {
  currentUser: Profile | null;
  currentView: string;
  onNavigate: (view: string, param?: string) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenSell: () => void;
  onOpenHowItWorks: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  currentView,
  onNavigate,
  onOpenAuth,
  onOpenHowItWorks,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateNotifs = () => {
      if (currentUser) {
        setNotifications(appStore.getNotifications(currentUser.id));
        setUnreadCount(appStore.getUnreadNotificationCount(currentUser.id));
      } else {
        setNotifications([]);
        setUnreadCount(0);
      }
    };
    updateNotifs();
    return appStore.subscribe(updateNotifs);
  }, [currentUser]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = (notif: AppNotification) => {
    appStore.markNotificationAsRead(notif.id);
    setNotifDropdownOpen(false);
    if (notif.reference_type === 'transaction') {
      onNavigate('riwayat', notif.reference_id);
    } else if (notif.reference_type === 'offer') {
      if (currentUser?.is_seller) {
        onNavigate('toko-saya');
      } else {
        onNavigate('tawaran-saya');
      }
    } else if (notif.reference_type === 'product' && notif.reference_id) {
      onNavigate('detail', notif.reference_id);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-[#FAF6F0]/90 border-b border-[#EFECE6] transition-all shadow-2xs">
      <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between gap-4">
        
        {/* SISI KIRI: Brand Logo + Text */}
        <div className="flex items-center shrink-0">
          <button 
            onClick={() => onNavigate('beranda')}
            className="flex items-center gap-2.5 sm:gap-3 text-left group cursor-pointer focus:outline-none shrink-0"
            aria-label="Kembali ke Beranda Second Campus"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#1A1818] border border-[#C5A880]/40 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform overflow-hidden shrink-0 aspect-square">
              {!logoError ? (
                <img 
                  src="/logo.png" 
                  alt="Logo Second Campus" 
                  className="w-full h-full object-cover" 
                  onError={() => setLogoError(true)}
                />
              ) : (
                <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-[#D4AF37]" />
              )}
            </div>

            <div className="flex flex-col justify-center">
              <span className="font-['Inter_Tight'] font-bold text-base sm:text-xl tracking-tight text-[#1A1818] whitespace-nowrap leading-none">
                Second Campus
              </span>
              <p className="text-[11px] text-[#524B46] mt-0.5 font-medium hidden sm:block">
                Give Your Stuff a Second Story
              </p>
            </div>
          </button>
        </div>

        {/* TENGAH: Navigasi Utama Desktop */}
        <nav className="hidden md:flex items-center justify-center gap-1.5 text-sm font-medium text-[#1A1818] absolute left-1/2 -translate-x-1/2">
          <button
            onClick={() => onNavigate('beranda')}
            className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
              currentView === 'beranda'
                ? 'bg-[#C5A880]/20 text-[#B8860B] font-bold shadow-2xs'
                : 'hover:text-[#B8860B] hover:bg-[#E8E2D5]/50'
            }`}
          >
            Beranda
          </button>
          <button
            onClick={() => onNavigate('jelajahi')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
              currentView === 'jelajahi'
                ? 'bg-[#C5A880]/20 text-[#B8860B] font-bold shadow-2xs'
                : 'hover:text-[#B8860B] hover:bg-[#E8E2D5]/50'
            }`}
          >
            Jelajahi Barang
          </button>
          <button
            onClick={onOpenHowItWorks}
            className="px-4 py-2 rounded-xl hover:text-[#B8860B] hover:bg-[#E8E2D5]/50 transition-all flex items-center gap-1.5 text-[#524B46] cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#C5A880]" />
            Cara Kerja
          </button>
        </nav>

        {/* SISI KANAN: Akses Pengguna & Notifikasi */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">

          {!currentUser ? (
            <div className="flex items-center gap-2">
              <button 
                onClick={() => onOpenAuth('login')} 
                className="px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#1A1818] hover:bg-[#E8E2D5] rounded-full transition-all border border-[#C5A880]/40 cursor-pointer"
              >
                Masuk
              </button>
              <button 
                onClick={() => onOpenAuth('register')} 
                className="px-4 py-1.5 text-xs sm:text-sm font-bold bg-[#C5A880] text-[#1A1818] hover:bg-[#B8860B] hover:text-white rounded-full transition-all shadow-xs cursor-pointer"
              >
                Daftar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">

              {/* Lonceng Notifikasi */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                  className="relative p-2 sm:p-2.5 rounded-full bg-white hover:bg-[#FAF6F0] text-[#1A1818] border border-[#EFECE6] transition-all cursor-pointer focus:outline-none shrink-0 shadow-2xs"
                  aria-label="Notifikasi"
                >
                  <Bell className="w-4 h-4 text-[#B8860B]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 bg-amber-600 text-white text-[10px] sm:text-[11px] font-bold rounded-full flex items-center justify-center ring-2 ring-[#FAF6F0] animate-pulse">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white/95 backdrop-blur-xl border border-[#EFECE6] rounded-2xl shadow-xl z-50 p-3 overflow-hidden">
                    <div className="flex items-center justify-between px-2 pb-2 border-b border-[#EFECE6]">
                      <span className="font-bold text-sm text-[#1A1818] flex items-center gap-1.5">
                        <Bell className="w-4 h-4 text-[#B8860B]" /> Notifikasi Kampus
                      </span>
                      {unreadCount > 0 && (
                        <button onClick={() => appStore.markAllNotificationsAsRead(currentUser.id)} className="text-xs text-[#B8860B] hover:underline flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Tandai semua dibaca
                        </button>
                      )}
                    </div>
                    
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EFECE6] py-1">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-xs text-[#524B46]">Belum ada notifikasi baru.</div>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} onClick={() => handleNotificationClick(n)} className={`p-2.5 rounded-xl cursor-pointer transition-colors text-left ${n.is_read ? 'hover:bg-[#FAF6F0]' : 'bg-[#E8E2D5]/40 hover:bg-[#E8E2D5]/70 font-medium'}`}>
                            <div className="flex items-start justify-between gap-1 mb-1">
                              <span className="text-xs font-bold text-[#1A1818]">{n.title}</span>
                              <span className="text-[10px] text-[#524B46] whitespace-nowrap">{formatDateId(n.created_at)}</span>
                            </div>
                            <p className="text-xs text-[#524B46] leading-relaxed line-clamp-2">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Dropdown Profil User */}
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-1 p-1 sm:pr-2.5 rounded-full bg-white hover:bg-[#FAF6F0] border border-[#EFECE6] transition-all cursor-pointer focus:outline-none shrink-0 shadow-2xs"
                >
                  <img
                    src={currentUser.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80'}
                    alt={currentUser.display_name}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover ring-1 ring-[#C5A880]/50"
                  />
                  <ChevronDown className="w-3.5 h-3.5 text-[#524B46] hidden sm:block" />
                </button>

                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white/95 backdrop-blur-xl border border-[#EFECE6] rounded-2xl shadow-xl z-50 py-2">
                    <div className="px-4 py-3 border-b border-[#EFECE6]">
                      <p className="font-bold text-sm text-[#1A1818] truncate">{currentUser.display_name}</p>
                      <p className="text-xs text-[#524B46] truncate">{currentUser.email}</p>
                      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8E2D5] text-[#1A1818]">
                          {currentUser.role === 'admin' ? 'Role: Admin Kampus' : currentUser.is_seller ? 'Role: Penjual & Pembeli' : 'Role: Pembeli'}
                        </span>
                      </div>
                    </div>

                    <div className="py-1 text-sm text-[#1A1818]">
                      <button onClick={() => { onNavigate('tawaran-saya'); setProfileDropdownOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-[#FAF6F0] flex items-center gap-2.5"><Clock className="w-4 h-4 text-[#B8860B]" /> Tawaran Saya</button>
                      <button onClick={() => { onNavigate('toko-saya'); setProfileDropdownOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-[#FAF6F0] flex items-center gap-2.5"><Store className="w-4 h-4 text-[#B8860B]" /> Toko Saya</button>
                      <button onClick={() => { onNavigate('riwayat'); setProfileDropdownOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-[#FAF6F0] flex items-center gap-2.5"><ShoppingBag className="w-4 h-4 text-[#B8860B]" /> Riwayat Transaksi</button>
                      {(currentUser.role === 'admin' || currentUser.role === 'super_admin') && (
                        <button onClick={() => { onNavigate('admin'); setProfileDropdownOpen(false); }} className="w-full text-left px-4 py-2 bg-[#E8E2D5]/50 text-[#1A1818] font-bold flex items-center gap-2.5"><ShieldAlert className="w-4 h-4 text-[#B8860B]" /> Dashboard Admin</button>
                      )}
                      <button onClick={() => { onNavigate('profil'); setProfileDropdownOpen(false); }} className="w-full text-left px-4 py-2 hover:bg-[#FAF6F0] flex items-center gap-2.5"><User className="w-4 h-4 text-[#B8860B]" /> Pengaturan Akun</button>
                    </div>

                    <div className="border-t border-[#EFECE6] pt-1">
                      <button onClick={() => { appStore.logoutUser(); setProfileDropdownOpen(false); onNavigate('beranda'); }} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2.5"><LogOut className="w-4 h-4" /> Keluar</button>
                    </div>
                  </div>
                )}
              </div>

              {/* Hamburger Menu Mobile */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-1.5 rounded-xl text-[#1A1818] hover:bg-[#E8E2D5] transition-colors shrink-0"
                aria-label="Toggle Mobile Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

            </div>
          )}

        </div>

      </div>

      {/* Drawer Menu Navigasi Mobile */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#EFECE6] bg-[#FAF6F0] px-4 py-3 space-y-2">
          <button onClick={() => { onNavigate('beranda'); setMobileMenuOpen(false); }} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium ${currentView === 'beranda' ? 'bg-[#C5A880]/20 text-[#B8860B] font-bold' : 'text-[#1A1818]'}`}>Beranda</button>
          <button onClick={() => { onNavigate('jelajahi'); setMobileMenuOpen(false); }} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-2 ${currentView === 'jelajahi' ? 'bg-[#C5A880]/20 text-[#B8860B] font-bold' : 'text-[#1A1818]'}`}><Compass className="w-4 h-4" /> Jelajahi Barang</button>
          <button onClick={() => { onOpenHowItWorks(); setMobileMenuOpen(false); }} className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-[#524B46] flex items-center gap-2"><HelpCircle className="w-4 h-4 text-[#C5A880]" /> Cara Kerja</button>
        </div>
      )}
    </header>
  );
};
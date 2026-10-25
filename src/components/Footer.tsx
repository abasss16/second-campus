/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RefreshCw, MapPin, Mail, Phone, Clock, ShieldCheck, Heart } from 'lucide-react';

interface FooterProps {
  onNavigate: (view: string) => void;
  onOpenHowItWorks: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenHowItWorks }) => {
  return (
    <footer className="bg-[#1A1818] text-[#FAF6F0] mt-20 border-t border-[#C5A880]/30">
      <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-12 lg:py-16">
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          
          {/* Brand & Mission */}
          <div className="space-y-4 md:col-span-1">
            <div className="flex items-center gap-2.5">
<img 
  src="/logo.png" 
  alt="Second Campus Logo" 
  className="w-9 h-9 object-contain rounded-xl" 
/>
              <span className="font-['Inter_Tight'] font-bold text-xl tracking-tight text-[#FAF6F0]">
                Second Campus
              </span>
            </div>
            <p className="text-xs text-[#FAF6F0]/70 leading-relaxed font-['Inter']">
              Give Your Stuff a Second Story. Platform jual beli barang preloved terpercaya untuk civitas akademika dan mahasiswa Purwokerto.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#D4AF37] bg-white/10 px-3 py-1 rounded-full border border-[#C5A880]/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verifikasi Mahasiswa Kampus</span>
            </div>
          </div>

          {/* Loket Operasional Hub */}
          <div className="space-y-3 text-xs text-[#FAF6F0]/80">
            <h4 className="font-bold text-sm text-[#C5A880] uppercase tracking-wider">
              Loket Hub Operasional
            </h4>
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#C5A880] shrink-0 mt-0.5" />
              <span>Gedung Fakultas Teknik dan Sains, UMP</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C5A880] shrink-0" />
              <span>Senin - Jumat: 09:00 - 17:00 WIB</span>
            </p>
            <p className="flex items-center gap-2">
              <svg 
                className="w-4 h-4 fill-[#C5A880] shrink-0" 
                viewBox="0 0 24 24"
              >
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
              </svg>
              <span>WA: 081649402326</span>
            </p>
          </div>

          {/* Quick Links */}
          <div className="space-y-3 text-xs text-[#FAF6F0]/80">
            <h4 className="font-bold text-sm text-[#C5A880] uppercase tracking-wider">
              Navigasi Layanan
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => onNavigate('jelajahi')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  Jelajahi Semua Barang
                </button>
              </li>
              <li>
                <button onClick={onOpenHowItWorks} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  3 Metode Distribusi (COD, Point SC, Delivery)
                </button>
              </li>
              <li>
                <button onClick={onOpenHowItWorks} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  Panduan Menawar Harga (Bidding)
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('beranda')} className="hover:text-[#D4AF37] transition-colors cursor-pointer">
                  Kategori Populer Mahasiswa
                </button>
              </li>
            </ul>
          </div>

          {/* Circular Economy Statement */}
          <div className="space-y-3 text-xs text-[#FAF6F0]/80">
            <h4 className="font-bold text-sm text-[#C5A880] uppercase tracking-wider">
              Ekonomi Sirkular Kampus
            </h4>
            <p className="leading-relaxed">
              Dengan menjual atau membeli barang bekas pakai, Anda membantu mengurangi jejak limbah barang di asrama/kos sekaligus menghemat uang saku mahasiswa.
            </p>
            <div className="p-3 rounded-2xl bg-white/5 border border-[#C5A880]/20 text-[11px] text-[#D4AF37]">
              🌱 100% didedikasikan untuk kenyamanan dan efisiensi perlengkapan kuliah.
            </div>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#FAF6F0]/60 gap-4">
          <p>© 2026 Second Campus. Hak Cipta Dilindungi Undang-Undang.</p>
          <p className="flex items-center gap-1">
            Dibuat dengan <Heart className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> untuk Komunitas Mahasiswa
          </p>
        </div>

      </div>
    </footer>
  );
};

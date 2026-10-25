/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, MapPin, Store, Truck, Tag, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';

interface HowItWorksModalProps {
  onClose: () => void;
  onExplore: () => void;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ onClose, onExplore }) => {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#FAF6F0]/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#C5A880]/20 text-[#B8860B]">
              Panduan Mahasiswa
            </span>
            <span className="font-bold text-sm text-[#1A1818]">Cara Kerja Second Campus</span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="font-['Inter_Tight'] font-bold text-2xl text-[#1A1818] mb-2">
              Jual Beli Barang Bekas di Kampus Jadi Mudah & Aman
            </h2>
            <p className="text-xs sm:text-sm text-[#6B6560]">
              Tidak perlu khawatir penipuan luar kampus atau ongkir mahal. Semua transaksi berlangsung di ekosistem civitas akademika.
            </p>
          </div>

          {/* 3 Distribution Methods Grid */}
          <div>
            <h3 className="font-bold text-sm text-[#1A1818] uppercase tracking-wider mb-3 flex items-center gap-2">
              <span>3 Pilihan Metode Distribusi Fleksibel</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Method 1: COD */}
              <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#C5A880]/20 flex items-center justify-center text-[#B8860B] mb-3">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-[#1A1818] mb-1">1. COD Kampus</h4>
                  <p className="text-xs text-[#6B6560] leading-relaxed mb-3">
                    Buyer dan Seller bertemu langsung di spot kampus yang disepakati (misal kantin, selasar perpus, gazebo).
                  </p>
                </div>
                <div className="bg-[#C5A880]/15 p-2.5 rounded-xl text-[11px] text-[#B8860B] font-medium border border-[#C5A880]/20">
                  ✓ Tanpa biaya ongkir<br />
                  ✓ Cek fisik langsung sebelum bayar
                </div>
              </div>

              {/* Method 2: Point SC */}
              <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#B8860B] flex items-center justify-center text-white mb-3">
                    <Store className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-[#1A1818] mb-1">2. Point SC Hub</h4>
                  <p className="text-xs text-[#6B6560] leading-relaxed mb-3">
                    Seller menitipkan barang di Loket Hub SC (Gedung FTS Lt. 1). Petugas mengecek fisik & menerbitkan Kode Pengambilan.
                  </p>
                </div>
                <div className="bg-[#C5A880]/15 p-2.5 rounded-xl text-[11px] text-[#B8860B] font-medium border border-[#C5A880]/20">
                  ✓ Cocok jika jadwal kuliah bentrok<br />
                  ✓ Kode unik aman: <code className="font-mono font-bold">SC-PICK-XXXX</code>
                </div>
              </div>

              {/* Method 3: Delivery */}
              <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#C5A880]/20 flex items-center justify-center text-[#B8860B] mb-3">
                    <Truck className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-sm text-[#1A1818] mb-1">3. Delivery Kampus</h4>
                  <p className="text-xs text-[#6B6560] leading-relaxed mb-3">
                    Kurir Second Campus mengantarkan barang langsung ke alamat kos atau gedung fakultas Anda.
                  </p>
                </div>
                <div className="bg-[#C5A880]/15 p-2.5 rounded-xl text-[11px] text-[#B8860B] font-medium border border-[#C5A880]/20">
                  ✓ <strong>Gratis ongkir</strong> s.d. radius 3 km<br />
                  ✓ Tarif transparan di atas 3 km
                </div>
              </div>

            </div>
          </div>

          {/* Bidding & Commission Guide */}
          <div className="bg-white/90 p-5 rounded-2xl border border-[#EFECE6] space-y-3 shadow-xs">
            <h3 className="font-bold text-sm text-[#1A1818] flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#B8860B]" />
              <span>Sistem Penawaran (Bidding) & Komisi Transparan</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#6B6560] leading-relaxed">
              <div className="space-y-1.5">
                <p className="font-semibold text-[#1A1818]">Fitur Tawar Harga:</p>
                <p>
                  1. Masuk ke halaman detail barang dan klik tombol <strong>Tawar Harga</strong>.<br />
                  2. Masukkan usulan harga rasional Anda.<br />
                  3. Penjual akan menerima notifikasi dan dapat menerima atau menolak tawaran.<br />
                  4. Jika disetujui, harga checkout Anda langsung terkunci pada harga kesepakatan tersebut.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-[#1A1818]">Aturan Komisi Bertingkat (Tiered Fixed Fee):</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>Harga &lt; Rp 20.000 → Komisi: <strong>Rp 1.000</strong></li>
                  <li>Harga Rp 20.000 s.d. Rp 100.000 → Komisi: <strong>Rp 2.000</strong></li>
                  <li>Harga &gt; Rp 100.000 → Komisi: <strong>Rp 5.000</strong></li>
                </ul>
                <p className="text-[11px] text-[#B8860B]">
                  * Pendapatan bersih Penjual = Harga kesepakatan − Komisi platform.
                </p>
              </div>
            </div>
          </div>

          <div className="text-center pt-2">
            <button
              onClick={() => {
                onClose();
                onExplore();
              }}
              className="px-6 py-3 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white text-xs font-semibold transition-all inline-flex items-center gap-2 cursor-pointer shadow-md"
            >
              <span>Mulai Jelajahi Barang Kampus</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};

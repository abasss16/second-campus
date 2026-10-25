/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ShoppingBag, Tag, Clock, CheckCircle2, 
  XCircle, ArrowRight, ArrowUpRight, AlertCircle 
} from 'lucide-react';
import { Profile, Offer, Transaction } from '../types';
import { appStore, formatRupiah, formatDateId } from '../lib/store';

interface DashboardBuyerProps {
  currentUser: Profile;
  onNavigate: (view: string, param?: string) => void;
  onCheckoutOffer: (offer: Offer) => void;
}

export const DashboardBuyer: React.FC<DashboardBuyerProps> = ({
  currentUser,
  onNavigate,
  onCheckoutOffer,
}) => {
  const myOffers = appStore.getUserOffers(currentUser.id);
  const myTransactions = appStore.getUserTransactions(currentUser.id).filter(t => t.buyer_id === currentUser.id);

  const activeTransactions = myTransactions.filter(t => t.status !== 'completed' && t.status !== 'cancelled');
  const completedTransactions = myTransactions.filter(t => t.status === 'completed');

  return (
    <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-8">
      {/* Title */}
      <div>
        <h1 className="font-['Inter_Tight'] font-bold text-3xl text-[#1A1818] tracking-tight">
          Tawaran & Pembelian Saya
        </h1>
        <p className="text-xs sm:text-sm text-[#6B6560] mt-1">
          Kelola status penawaran harga yang Anda ajukan dan pantau pesanan yang sedang berlangsung.
        </p>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Tawaran Diajukan</span>
          <p className="text-2xl font-bold text-[#1A1818] mt-1">{myOffers.length}</p>
        </div>

        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Pesanan Aktif</span>
          <p className="text-2xl font-bold text-[#B8860B] mt-1">{activeTransactions.length}</p>
        </div>

        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Transaksi Selesai</span>
          <p className="text-2xl font-bold text-[#1A1818] mt-1">{completedTransactions.length}</p>
        </div>

        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Total Belanja Kampus</span>
          <p className="text-lg font-bold text-[#B8860B] mt-1">
            {formatRupiah(completedTransactions.reduce((acc, t) => acc + t.agreed_price, 0))}
          </p>
        </div>
      </div>

      {/* Section 1: Daftar Tawaran Saya (My Bids) */}
      <div className="bg-white/90 backdrop-blur-md border border-[#EFECE6] rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
          <h2 className="font-bold text-base text-[#1A1818] flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#B8860B]" />
            <span>Status Penawaran Harga (My Bids)</span>
          </h2>
          <span className="text-xs text-[#6B6560]">{myOffers.length} Tawaran</span>
        </div>

        {myOffers.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#6B6560]">
            Anda belum pernah mengajukan penawaran harga untuk barang apapun.
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE6]">
            {myOffers.map((offer) => (
              <div key={offer.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img src={offer.product_image} alt={offer.product_name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  <div>
                    <h4 className="font-semibold text-sm text-[#1A1818]">{offer.product_name}</h4>
                    <div className="flex items-center gap-2 text-xs mt-0.5">
                      <span className="text-[#6B6560]">Harga Awal: {formatRupiah(offer.original_price)}</span>
                      <span>·</span>
                      <span className="font-bold text-[#B8860B]">Tawaran Anda: {formatRupiah(offer.offer_price)}</span>
                    </div>
                    {offer.seller_response_note && (
                      <p className="text-xs text-amber-800 bg-amber-50 px-2 py-0.5 rounded mt-1">
                        Pesan Penjual: {offer.seller_response_note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 justify-end">
                  {offer.status === 'pending' && (
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Menunggu Keputusan Penjual
                    </span>
                  )}

                  {offer.status === 'rejected' && (
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-red-100 text-red-800 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Tawaran Ditolak
                    </span>
                  )}

                  {offer.status === 'accepted' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#C5A880]/20 text-[#B8860B] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Diterima!
                      </span>
                      <button
                        onClick={() => onCheckoutOffer(offer)}
                        className="px-4 py-1.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white text-xs font-semibold shadow-xs flex items-center gap-1 cursor-pointer"
                      >
                        <span>Checkout Sekarang</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Pesanan Saya (Recent Purchases) */}
      <div className="bg-white/90 backdrop-blur-md border border-[#EFECE6] rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
          <h2 className="font-bold text-base text-[#1A1818] flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#B8860B]" />
            <span>Pesanan & Pembelian Saya</span>
          </h2>
          <button
            onClick={() => onNavigate('riwayat')}
            className="text-xs font-semibold text-[#B8860B] hover:underline flex items-center gap-1"
          >
            Lihat Detail Tracking <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {myTransactions.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#6B6560]">
            Belum ada transaksi pembelian.
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE6]">
            {myTransactions.slice(0, 5).map((tx) => (
              <div
                key={tx.id}
                onClick={() => onNavigate('riwayat', tx.id)}
                className="py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF6F0] p-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <img src={tx.product_image} alt={tx.product_name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  <div>
                    <h4 className="font-semibold text-xs text-[#1A1818]">{tx.product_name}</h4>
                    <p className="text-xs text-[#B8860B] font-bold">{formatRupiah(tx.agreed_price)}</p>
                    <p className="text-[10px] text-[#6B6560]">Metode: {tx.distribution_method.toUpperCase()}</p>
                  </div>
                </div>

                <div className="text-right flex items-center gap-2">
                  {tx.status === 'ready_for_pickup' && (
                    <span className="text-[10px] font-bold bg-[#C5A880]/20 text-[#B8860B] border border-[#C5A880]/30 px-2 py-0.5 rounded-full animate-pulse hidden sm:inline-block">
                      📍 Siap Diambil
                    </span>
                  )}
                  {tx.status === 'awaiting_seller_handover' && tx.distribution_method === 'cod' && (
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full hidden sm:inline-block">
                      🤝 Siap COD
                    </span>
                  )}
                  <span className={`text-xs font-semibold capitalize px-2.5 py-0.5 rounded-full ${
                    tx.status === 'completed'
                      ? 'bg-[#C5A880]/20 text-[#B8860B]'
                      : tx.status === 'ready_for_pickup'
                      ? 'bg-[#C5A880]/20 text-[#B8860B] font-bold border border-[#C5A880]/30'
                      : 'bg-[#E8E2D5]/40 text-[#1A1818]'
                  }`}>
                    {tx.status.replace(/_/g, ' ')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#6B6560]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

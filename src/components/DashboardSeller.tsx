/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Store, Tag, PlusCircle, Check, X, 
  ShoppingBag, Edit3, Eye, Trash2, ArrowRight, 
  DollarSign, Clock, ShieldCheck, CheckCircle2 
} from 'lucide-react';
import { Profile, Product, Offer, Transaction } from '../types';
import { appStore, formatRupiah, formatDateId } from '../lib/store';
import { normalizeId } from '../lib/mockData';

interface DashboardSellerProps {
  currentUser: Profile;
  onOpenSellModal: () => void;
  onEditProduct: (product: Product) => void;
  onNavigate: (view: string, param?: string) => void;
}

export const DashboardSeller: React.FC<DashboardSellerProps> = ({
  currentUser,
  onOpenSellModal,
  onEditProduct,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'listings' | 'offers' | 'sales'>('offers');
  const [responseNote, setResponseNote] = useState<{ [offerId: string]: string }>({});
  const [productsList, setProductsList] = useState<Product[]>(appStore.getProducts());

  React.useEffect(() => {
    const unsub = appStore.subscribe(() => {
      setProductsList(appStore.getProducts());
    });
    return unsub;
  }, []);

  const normalizedUserId = normalizeId(currentUser.id);
  const myProducts = productsList.filter(
    p => p.seller_id === currentUser.id || normalizeId(p.seller_id) === normalizedUserId
  );
  const myIncomingOffers = appStore.getSellerOffers(currentUser.id);
  const mySalesTransactions = appStore.getUserTransactions(currentUser.id).filter(t => t.seller_id === currentUser.id);

  // Statistics calculation
  const availableCount = myProducts.filter(p => p.status === 'available').length;
  const reservedCount = myProducts.filter(p => p.status === 'reserved').length;
  const soldCount = myProducts.filter(p => p.status === 'sold').length;

  const completedSales = mySalesTransactions.filter(t => t.status === 'completed');
  const totalGrossSales = completedSales.reduce((acc, t) => acc + t.agreed_price, 0);
  const totalCommission = completedSales.reduce((acc, t) => acc + t.commission_snapshot, 0);
  const totalNetEarnings = completedSales.reduce((acc, t) => acc + t.seller_net_earnings, 0);

  const handleRespondOffer = async (offerId: string, accept: boolean) => {
    const note = responseNote[offerId] || (accept ? 'Tawaran diterima, silakan lanjut ke checkout.' : 'Maaf, harga belum pas.');
    await appStore.respondToOffer(offerId, accept, note);
  };

  const handleToggleProductStatus = (product: Product) => {
    const newStatus = product.status === 'available' ? 'inactive' : 'available';
    appStore.setProductStatus(product.id, newStatus);
  };

  return (
    <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-8">
      
      {/* Title & Add Product Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-['Inter_Tight'] font-bold text-3xl text-[#1A1818] tracking-tight">
            Toko Saya — Dashboard Penjual
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] mt-1">
            Kelola barang preloved yang Anda tawarkan, tanggapi tawaran harga, dan pantau pendapatan bersih.
          </p>
        </div>

        <button
          onClick={onOpenSellModal}
          className="px-5 py-2.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <PlusCircle className="w-4 h-4 text-white" />
          <span>Tambah Barang Jualan Baru</span>
        </button>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Total Barang Terdaftar</span>
          <p className="text-2xl font-bold text-[#1A1818] mt-1">{myProducts.length}</p>
          <p className="text-[10px] text-[#6B6560] mt-1">
            {availableCount} aktif · {reservedCount} direservasi · {soldCount} terjual
          </p>
        </div>

        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Tawaran Masuk</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {myIncomingOffers.filter(o => o.status === 'pending').length}
          </p>
          <p className="text-[10px] text-[#6B6560] mt-1">Menunggu respon Anda</p>
        </div>

        <div className="bg-white/90 p-4 rounded-2xl border border-[#EFECE6] shadow-xs">
          <span className="text-xs text-[#6B6560]">Total Omzet Terjual</span>
          <p className="text-xl font-bold text-[#1A1818] mt-1">{formatRupiah(totalGrossSales)}</p>
          <p className="text-[10px] text-[#6B6560] mt-1">
            Komisi platform: {formatRupiah(totalCommission)}
          </p>
        </div>

        <div className="bg-[#C5A880]/15 border border-[#C5A880]/30 p-4 rounded-2xl shadow-xs">
          <span className="text-xs font-semibold text-[#B8860B]">Pendapatan Bersih Penjual</span>
          <p className="text-2xl font-extrabold text-[#B8860B] mt-1">{formatRupiah(totalNetEarnings)}</p>
          <p className="text-[10px] text-[#B8860B] mt-1">Telah dipotong komisi snapshot</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-2">
        <button
          onClick={() => setActiveTab('offers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'offers'
              ? 'bg-[#1A1818] text-white shadow-xs'
              : 'text-[#6B6560] hover:bg-[#FAF6F0]'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          <span>Tawaran Masuk ({myIncomingOffers.filter(o => o.status === 'pending').length})</span>
        </button>

        <button
          onClick={() => setActiveTab('listings')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'listings'
              ? 'bg-[#1A1818] text-white shadow-xs'
              : 'text-[#6B6560] hover:bg-[#FAF6F0]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Daftar Barang Saya ({myProducts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('sales')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'sales'
              ? 'bg-[#1A1818] text-white shadow-xs'
              : 'text-[#6B6560] hover:bg-[#FAF6F0]'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Pesanan Penjualan ({mySalesTransactions.length})</span>
        </button>
      </div>

      {/* Tab 1: Incoming Offers */}
      {activeTab === 'offers' && (
        <div className="bg-white/90 backdrop-blur-md border border-[#EFECE6] rounded-3xl p-6 shadow-xs space-y-4">
          <h2 className="font-bold text-base text-[#1A1818]">Tawaran Harga dari Mahasiswa Lain</h2>
          
          {myIncomingOffers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6560]">
              Belum ada tawaran masuk dari pembeli.
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE6]">
              {myIncomingOffers.map((offer) => (
                <div key={offer.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <img src={offer.product_image} alt={offer.product_name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                    <div>
                      <h4 className="font-semibold text-sm text-[#1A1818]">{offer.product_name}</h4>
                      <div className="flex items-center gap-2 text-xs mt-1">
                        <span className="text-[#6B6560]">Penawar: <strong>{offer.buyer_name}</strong></span>
                        <span>·</span>
                        <span className="text-[#6B6560]">Harga Awal: {formatRupiah(offer.original_price)}</span>
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xs text-[#6B6560]">Tawaran:</span>
                        <span className="text-base font-bold text-[#B8860B]">{formatRupiah(offer.offer_price)}</span>
                        <span className="text-[11px] text-[#6B6560]">
                          (Estimasi komisi: {formatRupiah(appStore.calculateCommission(offer.offer_price))})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    {offer.status === 'pending' ? (
                      <>
                        <input
                          type="text"
                          placeholder="Catatan opsional..."
                          value={responseNote[offer.id] || ''}
                          onChange={(e) => setResponseNote({ ...responseNote, [offer.id]: e.target.value })}
                          className="px-2.5 py-1.5 text-xs bg-[#FAF6F0] border border-[#EFECE6] rounded-lg focus:outline-none focus:border-[#B8860B]"
                        />
                        <button
                          onClick={() => handleRespondOffer(offer.id, true)}
                          className="px-4 py-2 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Terima
                        </button>
                        <button
                          onClick={() => handleRespondOffer(offer.id, false)}
                          className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Tolak
                        </button>
                      </>
                    ) : (
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full capitalize ${
                        offer.status === 'accepted' ? 'bg-[#C5A880]/20 text-[#B8860B]' : 'bg-slate-100 text-slate-600'
                      }`}>
                        Status: {offer.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: My Listings */}
      {activeTab === 'listings' && (
        <div className="bg-white/90 backdrop-blur-md border border-[#EFECE6] rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#1A1818]">Daftar Barang Saya</h2>
            <button
              onClick={onOpenSellModal}
              className="text-xs font-semibold text-[#B8860B] hover:underline flex items-center gap-1 cursor-pointer"
            >
               Jual Barang <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {myProducts.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6560]">
              Belum ada barang yang didaftarkan.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myProducts.map((p) => (
                <div key={p.id} className="p-4 rounded-2xl border border-[#EFECE6] bg-white flex items-start justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <img src={p.images[0]} alt={p.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                    <div>
                      <span className="text-[10px] font-semibold bg-[#C5A880]/20 text-[#B8860B] px-2 py-0.5 rounded-full">
                        {p.condition}
                      </span>
                      <h4 className="font-semibold text-xs text-[#1A1818] line-clamp-1 mt-1">{p.name}</h4>
                      <p className="font-bold text-sm text-[#B8860B]">{formatRupiah(p.original_price)}</p>
                      <p className="text-[10px] text-[#6B6560] mt-0.5">
                        Status: <strong className="capitalize">{p.status}</strong> · {p.views_count} views
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onEditProduct(p)}
                      className="p-1.5 text-[#6B6560] hover:text-[#B8860B] hover:bg-[#FAF6F0] rounded-lg transition-colors cursor-pointer"
                      title="Edit Barang"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleToggleProductStatus(p)}
                      className="p-1.5 text-[#6B6560] hover:text-amber-600 hover:bg-[#FAF6F0] rounded-lg transition-colors cursor-pointer text-xs font-medium"
                      title={p.status === 'available' ? 'Nonaktifkan' : 'Aktifkan'}
                    >
                      {p.status === 'available' ? 'Arsipkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Active Sales */}
      {activeTab === 'sales' && (
        <div className="bg-white/90 backdrop-blur-md border border-[#EFECE6] rounded-3xl p-6 shadow-xs space-y-4">
          <h2 className="font-bold text-base text-[#1A1818]">Pesanan Barang yang Terjual</h2>
          
          {mySalesTransactions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6560]">
              Belum ada pesanan penjualan masuk.
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE6]">
              {mySalesTransactions.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => onNavigate('riwayat', tx.id)}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF6F0] p-2 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <img src={tx.product_image} alt={tx.product_name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                    <div>
                      <h4 className="font-semibold text-xs text-[#1A1818]">{tx.product_name}</h4>
                      <p className="text-xs text-[#B8860B] font-bold">
                        {formatRupiah(tx.agreed_price)}
                        <span className="text-[10px] text-[#6B6560] font-normal ml-2">
                          (Pendapatan bersih Anda: {formatRupiah(tx.seller_net_earnings)})
                        </span>
                      </p>
                      <p className="text-[10px] text-[#6B6560]">
                        Pembeli: {tx.buyer_name} · Metode: {tx.distribution_method.toUpperCase()}
                      </p>
                    </div>
                  </div>

                  <div className="text-right flex items-center gap-2">
                    {tx.status === 'awaiting_seller_handover' && (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full animate-pulse hidden sm:inline-block">
                        ⚡ Perlu Tindakan
                      </span>
                    )}
                    <span className={`text-xs font-semibold capitalize px-2.5 py-0.5 rounded-full ${
                      tx.status === 'completed'
                        ? 'bg-[#C5A880]/20 text-[#B8860B]'
                        : tx.status === 'awaiting_seller_handover'
                        ? 'bg-purple-100 text-purple-900 font-bold border border-purple-200'
                        : 'bg-slate-100 text-slate-800'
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
      )}

    </div>
  );
};

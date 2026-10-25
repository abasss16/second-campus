/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ShoppingBag, CheckCircle2, Clock, Truck, MapPin, 
  Store, AlertCircle, ArrowRight, ShieldCheck, Check, 
  RotateCcw, Sparkles, User, Calendar, ExternalLink,
  ChevronRight, Info, AlertTriangle, Phone, HelpCircle
} from 'lucide-react';
import { Transaction, Profile, TransactionStatus, DistributionMethod } from '../types';
import { appStore, formatRupiah, formatDateId } from '../lib/store';

interface TransactionTrackerProps {
  currentUser: Profile;
  selectedTxId?: string;
  onSelectProduct: (productId: string) => void;
}

export const TransactionTracker: React.FC<TransactionTrackerProps> = ({
  currentUser,
  selectedTxId,
  onSelectProduct,
}) => {
  const transactions = appStore.getUserTransactions(currentUser.id);
  const [activeTxId, setActiveTxId] = useState<string>(
    selectedTxId || (transactions.length > 0 ? transactions[0].id : '')
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const activeTx = transactions.find(t => t.id === activeTxId) || transactions[0];

  const handleUpdateStatus = async (newStatus: TransactionStatus, note: string, cancellationReason?: string) => {
    if (!activeTx) return;
    setIsProcessing(true);
    try {
      await appStore.updateTransactionStatus(activeTx.id, newStatus, note, cancellationReason);
    } catch (err: any) {
      alert(err.message || 'Gagal memperbarui status transaksi.');
    } finally {
      setIsProcessing(false);
      setConfirmModal(null);
    }
  };

  const getStatusBadge = (status: TransactionStatus) => {
    switch (status) {
      case 'pending_confirmation':
        return <span className="bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full text-xs font-bold">Menunggu Konfirmasi</span>;
      case 'confirmed':
        return <span className="bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-full text-xs font-bold">Dikonfirmasi</span>;
      case 'awaiting_seller_handover':
        return <span className="bg-purple-100 text-purple-900 px-2.5 py-0.5 rounded-full text-xs font-bold">Siap Serah Terima</span>;
      case 'ready_for_pickup':
        return <span className="bg-[#C5A880] text-[#1A1818] px-2.5 py-0.5 rounded-full text-xs font-bold">Siap Diambil di Hub SC</span>;
      case 'out_for_delivery':
        return <span className="bg-[#E8E2D5] text-[#1A1818] px-2.5 py-0.5 rounded-full text-xs font-bold">Kurir Mengantar</span>;
      case 'delivered':
        return <span className="bg-teal-100 text-teal-900 px-2.5 py-0.5 rounded-full text-xs font-bold">Tiba di Alamat</span>;
      case 'completed':
        return <span className="bg-[#1A1818] text-[#D4AF37] px-2.5 py-0.5 rounded-full text-xs font-bold">Selesai</span>;
      case 'cancelled':
        return <span className="bg-red-100 text-red-800 px-2.5 py-0.5 rounded-full text-xs font-bold">Dibatalkan</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  // Helper untuk menentukan tahapan stepper visual (1 - 4)
  const getStepNumber = (tx: Transaction): number => {
    if (tx.status === 'completed') return 4;
    if (tx.status === 'cancelled') return 0;

    if (tx.distribution_method === 'cod') {
      if (tx.status === 'pending_confirmation') return 1;
      if (tx.status === 'awaiting_seller_handover' || tx.status === 'confirmed') return 2;
      return 3;
    } else if (tx.distribution_method === 'pickup') {
      if (tx.status === 'pending_confirmation') return 1;
      if (tx.status === 'awaiting_seller_handover' || tx.status === 'confirmed') return 2;
      if (tx.status === 'ready_for_pickup') return 3;
      return 3;
    } else {
      if (tx.status === 'pending_confirmation') return 1;
      if (tx.status === 'awaiting_seller_handover' || tx.status === 'confirmed') return 2;
      if (tx.status === 'out_for_delivery') return 3;
      if (tx.status === 'delivered') return 3;
      return 3;
    }
  };

  if (transactions.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 bg-[#E8E2D5] text-[#B8860B] rounded-full flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="font-['Inter_Tight'] font-bold text-2xl text-[#1A1818] mb-2">
          Belum Ada Riwayat Transaksi
        </h2>
        <p className="text-sm text-[#524B46] max-w-md mx-auto">
          Anda belum pernah melakukan pembelian atau penjualan barang bekas kampus. Buka katalog untuk mulai menjelajah barang preloved mahasiswa.
        </p>
      </div>
    );
  }

  const isBuyer = activeTx?.buyer_id === currentUser.id;
  const isSeller = activeTx?.seller_id === currentUser.id;
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
  const currentStep = activeTx ? getStepNumber(activeTx) : 1;

  const getStepLabels = (method: DistributionMethod) => {
    switch (method) {
      case 'cod':
        return ['Pesanan Dibuat', 'Konfirmasi Penjual', 'Pertemuan COD', 'Selesai'];
      case 'pickup':
        return ['Pesanan Dibuat', 'Titip ke Hub SC', 'Siap di Loket SC', 'Selesai'];
      case 'delivery':
        return ['Pesanan Dibuat', 'Serah ke Kurir', 'Pengantaran Kurir', 'Selesai'];
    }
  };

  const stepLabels = activeTx ? getStepLabels(activeTx.distribution_method) : [];

  return (
    <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-6">
      
      {/* Title & Description */}
      <div>
        <h1 className="font-['Inter_Tight'] font-bold text-3xl text-[#1A1818] tracking-tight">
          Riwayat Transaksi & Tracking
        </h1>
        <p className="text-xs sm:text-sm text-[#524B46] mt-1">
          Pantau status penyerahan barang COD, penitipan di Hub Loket SC, atau pengantaran kurir kampus secara transparan.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left List of Transactions */}
        <div className="lg:col-span-1 space-y-3">
          <span className="text-xs font-bold text-[#524B46] uppercase tracking-wider block mb-1">
            Daftar Pesanan ({transactions.length})
          </span>
          <div className="space-y-2.5">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                onClick={() => setActiveTxId(tx.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  activeTx?.id === tx.id
                    ? 'bg-white border-[#C5A880] shadow-md ring-1 ring-[#C5A880]'
                    : 'bg-white/80 hover:bg-white border-[#EFECE6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-[10px] font-mono text-[#524B46] bg-[#FAF6F0] px-2 py-0.5 rounded border border-[#EFECE6] truncate max-w-[120px]">
                    {tx.id.toUpperCase()}
                  </span>
                  {getStatusBadge(tx.status)}
                </div>

                <div className="flex items-center gap-3">
                  <img src={tx.product_image} alt={tx.product_name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  <div className="truncate flex-1">
                    <p className="text-xs font-bold text-[#1A1818] truncate">{tx.product_name}</p>
                    <p className="text-xs text-[#B8860B] font-extrabold">{formatRupiah(tx.agreed_price)}</p>
                    <div className="flex items-center justify-between text-[10px] text-[#524B46] mt-0.5">
                      <span>{tx.buyer_id === currentUser.id ? `Penjual: ${tx.seller_name}` : `Pembeli: ${tx.buyer_name}`}</span>
                      <span className="font-bold uppercase bg-[#FAF6F0] px-1.5 py-0.2 rounded text-[9px] border border-[#EFECE6]">{tx.distribution_method}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Detail & Timeline of Selected Transaction */}
        {activeTx && (
          <div className="lg:col-span-2 bg-white border border-[#EFECE6] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-6">
            
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#EFECE6] gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-[#524B46] bg-[#FAF6F0] px-2 py-0.5 rounded border border-[#EFECE6]">
                    ID: {activeTx.id}
                  </span>
                  {getStatusBadge(activeTx.status)}
                </div>
                <h2 className="font-['Inter_Tight'] font-bold text-xl text-[#1A1818]">
                  {activeTx.product_name}
                </h2>
                <p className="text-xs text-[#524B46] mt-0.5">
                  Dibuat pada {formatDateId(activeTx.created_at)}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs text-[#524B46]">Total Kesepakatan:</span>
                <p className="font-extrabold text-2xl text-[#B8860B]">{formatRupiah(activeTx.agreed_price)}</p>
                <div className="flex sm:justify-end items-center gap-1.5 mt-0.5 text-xs">
                  <span className="text-[#524B46]">Metode:</span>
                  <span className="font-bold text-[#1A1818] uppercase bg-[#E8E2D5] px-2.5 py-0.5 rounded-full text-[10px]">
                    {activeTx.distribution_method === 'cod' ? '🤝 COD Kampus' : (activeTx.distribution_method === 'pickup' ? '📍 Loket Hub SC' : '🛵 Kurir Kampus')}
                  </span>
                </div>
              </div>
            </div>

            {/* Stepper Progress Bar */}
            {activeTx.status !== 'cancelled' && (
              <div className="bg-[#FAF6F0] p-4 sm:p-5 rounded-2xl border border-[#EFECE6]">
                <div className="flex items-center justify-between relative">
                  <div className="absolute top-4 left-6 right-6 h-0.5 bg-slate-200 -z-0" />
                  <div 
                    className="absolute top-4 left-6 h-0.5 bg-[#C5A880] transition-all duration-300 -z-0"
                    style={{ width: `${Math.min(100, Math.max(0, ((currentStep - 1) / 3) * 100))}%` }}
                  />

                  {stepLabels.map((label, idx) => {
                    const stepNum = idx + 1;
                    const isDone = currentStep > stepNum;
                    const isCurrent = currentStep === stepNum;

                    return (
                      <div key={label} className="relative z-10 flex flex-col items-center text-center">
                        <div 
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                            isDone 
                              ? 'bg-[#1A1818] text-[#D4AF37] ring-4 ring-[#E8E2D5]' 
                              : isCurrent 
                              ? 'bg-[#C5A880] text-[#1A1818] ring-4 ring-amber-200 animate-pulse' 
                              : 'bg-white text-slate-400 border border-slate-300'
                          }`}
                        >
                          {isDone ? <Check className="w-4 h-4" /> : stepNum}
                        </div>
                        <span className={`text-[10px] sm:text-xs font-bold mt-2 max-w-[80px] leading-tight ${
                          isCurrent ? 'text-[#B8860B]' : isDone ? 'text-[#1A1818]' : 'text-slate-400'
                        }`}>
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* DYNAMIC NEXT STEPS ACTION CARD */}
            {activeTx.status !== 'completed' && activeTx.status !== 'cancelled' && (
              <div className="bg-[#E8E2D5]/40 border-2 border-[#C5A880] rounded-2xl p-5 shadow-2xs space-y-4">
                
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#1A1818] text-[#D4AF37] flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-[#C5A880]" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-[#1A1818]">
                        Petunjuk Langkah Berikutnya
                      </h3>
                      <p className="text-xs text-[#524B46]">
                        {isSeller ? 'Peran Anda: Penjual Barang' : isBuyer ? 'Peran Anda: Pembeli Barang' : 'Peran Anda: Administrator Kampus'}
                      </p>
                    </div>
                  </div>

                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
                    Perlu Tindakan
                  </span>
                </div>

                {/* Specific instructions for COD */}
                {activeTx.distribution_method === 'cod' && (
                  <div className="space-y-3 pt-2 border-t border-[#D8CEBE]">
                    <div className="bg-white p-3.5 rounded-xl border border-[#EFECE6] space-y-1.5 text-xs">
                      <p className="font-bold text-[#1A1818] flex items-center gap-1.5 text-xs">
                        <MapPin className="w-4 h-4 text-[#B8860B]" />
                        Spot Pertemuan COD yang Disepakati:
                      </p>
                      <p className="text-[#1A1818] pl-5 font-semibold text-sm">
                        {activeTx.cod_location_note || 'Depan Hub Kampus / Area Kampus'}
                      </p>
                      <p className="text-[#524B46] pl-5 text-xs">
                        <strong>Jadwal / Waktu:</strong> {activeTx.cod_scheduled_time || 'Sesuai kesepakatan chat pembeli & penjual'}
                      </p>
                    </div>

                    {activeTx.status === 'awaiting_seller_handover' || activeTx.status === 'confirmed' ? (
                      <div className="space-y-3">
                        <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div>
                            <strong>Instruksi Pertemuan COD:</strong>
                            <p className="mt-0.5">
                              {isSeller 
                                ? 'Silakan temui pembeli di lokasi COD di atas. Serahkan barang untuk diperiksa. Setelah pembeli puas dan menerima barang, klik tombol konfirmasi di bawah untuk menyelesaikan pesanan.'
                                : 'Silakan temui penjual di spot COD di atas. Periksa kondisi fisik barang secara teliti. Setelah barang sesuai, klik tombol konfirmasi di bawah untuk menyelesaikan pesanan.'}
                            </p>
                          </div>
                        </div>

                        {/* Action buttons for COD handover */}
                        <div className="flex flex-wrap items-center gap-2.5">
                          {isSeller && (
                            <button
                              disabled={isProcessing}
                              onClick={() => {
                                setConfirmModal({
                                  isOpen: true,
                                  title: 'Konfirmasi Penyerahan Barang COD',
                                  description: `Apakah Anda sudah bertemu dengan ${activeTx.buyer_name} dan menyerahkan "${activeTx.product_name}" secara langsung?`,
                                  confirmText: 'Ya, Barang Sudah Diserahkan',
                                  onConfirm: async () => {
                                    await handleUpdateStatus('completed', 'Penjual telah menyerahkan barang fisik kepada pembeli saat pertemuan COD.');
                                  }
                                });
                              }}
                              className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Konfirmasi Barang Sudah Diserahkan ke Pembeli</span>
                            </button>
                          )}

                          {isBuyer && (
                            <button
                              disabled={isProcessing}
                              onClick={() => {
                                setConfirmModal({
                                  isOpen: true,
                                  title: 'Konfirmasi Penerimaan Barang COD',
                                  description: `Apakah Anda sudah memeriksa fisik barang "${activeTx.product_name}" dan kondisinya sesuai dengan deskripsi penjual?`,
                                  confirmText: 'Ya, Barang Sesuai & Selesaikan Transaksi',
                                  onConfirm: async () => {
                                    await handleUpdateStatus('completed', 'Pembeli mengonfirmasi telah menerima dan memeriksa barang fisik secara langsung saat COD.');
                                  }
                                });
                              }}
                              className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Selesaikan Transaksi (Barang Diterima & Sesuai)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Specific instructions & action button for Pickup Loket SC */}
                {activeTx.distribution_method === 'pickup' && (
                  <div className="space-y-3 pt-2 border-t border-[#D8CEBE]">
                    {/* Status 1: Penjual belum titip barang */}
                    {activeTx.status === 'awaiting_seller_handover' && (
                      <div className="space-y-3">
                        <div className="bg-purple-50 border border-purple-200 p-3.5 rounded-xl text-xs text-purple-950 space-y-1">
                          <p className="font-bold flex items-center gap-1.5 text-purple-900">
                            <Store className="w-4 h-4 text-purple-700" />
                            Lokasi Loket Hub Second Campus:
                          </p>
                          <p className="text-xs">Gedung FTS, UMP (SC) Lt. 1</p>
                          <p className="text-[11px] text-purple-800 mt-1">
                            {isSeller 
                              ? 'Silakan bawa barang ke loket dan sebutkan nomor pesanan ID kepada petugas. Setelah barang dititipkan, klik tombol di bawah.'
                              : 'Menunggu penjual menitipkan barang ke Loket Hub SC. Anda akan mendapat notifikasi setelah barang siap diambil.'}
                          </p>
                        </div>

                        {isSeller && (
                          <button
                            disabled={isProcessing}
                            onClick={() => {
                              setConfirmModal({
                                isOpen: true,
                                title: 'Konfirmasi Penitipan Barang ke Loket SC',
                                description: `Apakah Anda sudah menyerahkan "${activeTx.product_name}" ke petugas Loket Hub SC di Gedung FTS, UMP?`,
                                confirmText: 'Ya, Barang Sudah Saya Titipkan',
                                onConfirm: async () => {
                                  await handleUpdateStatus('ready_for_pickup', 'Penjual telah menyerahkan barang fisik ke petugas Loket Hub SC.');
                                }
                              });
                            }}
                            className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                          >
                            <Store className="w-4 h-4" />
                            <span>Saya Sudah Menitipkan Barang ke Loket SC</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Status 2: Barang sudah di loket, siap diambil pembeli */}
                    {activeTx.status === 'ready_for_pickup' && (
                      <div className="space-y-3">
                        <div className="bg-[#1A1818] border-2 border-[#C5A880] p-5 rounded-2xl text-center space-y-1 shadow-md">
                          <p className="text-xs uppercase tracking-wider font-bold text-[#C5A880]">
                            Kode Unik Pengambilan di Loket Hub SC:
                          </p>
                          <p className="font-mono font-extrabold text-3xl sm:text-4xl text-[#D4AF37] tracking-widest my-1">
                            {activeTx.delivery?.pickup_code || 'SC-PICK-' + activeTx.id.slice(-4).toUpperCase()}
                          </p>
                          <p className="text-xs text-[#FAF6F0]/80">
                            Tunjukkan kode ini kepada petugas Loket Hub SC (Gedung FTS Lt. 1) saat mengambil barang.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {isBuyer && (
                            <button
                              disabled={isProcessing}
                              onClick={() => {
                                setConfirmModal({
                                  isOpen: true,
                                  title: 'Konfirmasi Pengambilan Barang di Loket SC',
                                  description: `Apakah Anda telah menerima barang "${activeTx.product_name}" dari petugas loket dan kondisinya sesuai?`,
                                  confirmText: 'Ya, Barang Sudah Diambil & Selesai',
                                  onConfirm: async () => {
                                    await handleUpdateStatus('completed', 'Pembeli mengonfirmasi telah mengambil barang fisik di Loket Hub SC dengan kode pickup.');
                                  }
                                });
                              }}
                              className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Konfirmasi Barang Sudah Diambil (Selesai)</span>
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              disabled={isProcessing}
                              onClick={() => handleUpdateStatus('completed', 'Petugas Loket SC memverifikasi pengambilan fisik oleh pembeli.')}
                              className="px-4 py-2.5 rounded-xl bg-[#1A1818] text-[#D4AF37] font-bold text-xs flex items-center gap-2"
                            >
                              <Store className="w-4 h-4 text-[#C5A880]" />
                              <span>Verifikasi Penyerahan Loket (Admin SC)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Specific instructions for Delivery */}
                {activeTx.distribution_method === 'delivery' && (
                  <div className="space-y-3 pt-2 border-t border-[#D8CEBE]">
                    <div className="bg-white p-3.5 rounded-xl border border-[#EFECE6] space-y-1 text-xs">
                      <p className="font-bold text-[#1A1818] flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-[#B8860B]" />
                        Alamat Pengantaran:
                      </p>
                      <p className="text-[#1A1818] pl-5 font-semibold">
                        {activeTx.delivery?.destination_address || 'Alamat Kamar Kos Mahasiswa'}
                      </p>
                      <p className="text-[11px] text-[#524B46] pl-5">
                        Jarak: {activeTx.delivery?.calculated_distance_km} km · Status Kurir: <strong className="capitalize">{activeTx.delivery?.delivery_status || 'pending_pickup'}</strong>
                      </p>
                    </div>

                    {activeTx.status === 'awaiting_seller_handover' && (
                      <div className="space-y-3">
                        <p className="text-xs text-[#524B46]">
                          {isSeller 
                            ? 'Kemas paket dengan rapi. Serahkan paket kepada Kurir Second Campus untuk diantar ke alamat pembeli.' 
                            : 'Menunggu penjual menyerahkan paket ke Kurir Second Campus.'}
                        </p>

                        {isSeller && (
                          <button
                            disabled={isProcessing}
                            onClick={() => {
                              setConfirmModal({
                                isOpen: true,
                                title: 'Konfirmasi Penyerahan ke Kurir Kampus',
                                description: `Apakah paket "${activeTx.product_name}" sudah diserahkan ke Kurir Second Campus untuk diantar?`,
                                confirmText: 'Ya, Paket Sudah Diserahkan ke Kurir',
                                onConfirm: async () => {
                                  await handleUpdateStatus('out_for_delivery', 'Penjual telah menyerahkan paket barang kepada Kurir Second Campus.');
                                }
                              });
                            }}
                            className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                          >
                            <Truck className="w-4 h-4" />
                            <span>Serahkan Paket ke Kurir Kampus</span>
                          </button>
                        )}
                      </div>
                    )}

                    {activeTx.status === 'out_for_delivery' && (
                      <div className="space-y-3">
                        <div className="bg-[#FAF6F0] border border-[#EFECE6] p-3 rounded-xl text-xs text-[#1A1818]">
                          <p className="font-bold">Kurir sedang dalam perjalanan ke alamat pembeli.</p>
                          <p className="text-[11px] text-[#524B46] mt-0.5">Pastikan pembeli standby di lokasi alamat yang tertera.</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {(isBuyer || isAdmin) && (
                            <button
                              disabled={isProcessing}
                              onClick={() => {
                                setConfirmModal({
                                  isOpen: true,
                                  title: 'Konfirmasi Penerimaan Paket Kurir',
                                  description: `Apakah kurir telah menyerahkan paket "${activeTx.product_name}" dan kondisi barang sudah Anda periksa?`,
                                  confirmText: 'Ya, Paket Diterima & Selesai',
                                  onConfirm: async () => {
                                    await handleUpdateStatus('completed', 'Pembeli mengonfirmasi telah menerima paket kiriman kurir dalam kondisi baik.');
                                  }
                                });
                              }}
                              className="px-5 py-3 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs shadow-2xs flex items-center gap-2 cursor-pointer transition-all"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Konfirmasi Paket Diterima & Selesaikan Transaksi</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Seller Initial Confirmation */}
                {activeTx.status === 'pending_confirmation' && (
                  <div className="pt-2 border-t border-[#D8CEBE] space-y-3">
                    <p className="text-xs text-[#524B46]">
                      {isSeller 
                        ? 'Pesanan baru telah masuk. Silakan konfirmasi ketersediaan barang untuk memulai proses penyerahan.' 
                        : 'Menunggu penjual mengonfirmasi pesanan Anda.'}
                    </p>

                    {isSeller && (
                      <div className="flex items-center gap-2">
                        <button
                          disabled={isProcessing}
                          onClick={() => handleUpdateStatus('awaiting_seller_handover', 'Penjual mengonfirmasi pesanan dan siap menyerahkan barang.')}
                          className="px-5 py-2.5 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Konfirmasi & Siapkan Barang</span>
                        </button>
                        <button
                          disabled={isProcessing}
                          onClick={() => handleUpdateStatus('cancelled', 'Penjual membatalkan pesanan.', 'Stok tidak tersedia')}
                          className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs cursor-pointer"
                        >
                          Tolak Pesanan
                        </button>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}

            {/* Success Celebration Card when Completed */}
            {activeTx.status === 'completed' && (
              <div className="bg-[#E8E2D5]/50 border border-[#D8CEBE] rounded-2xl p-5 text-center space-y-2">
                <div className="w-12 h-12 bg-[#1A1818] text-[#D4AF37] rounded-full flex items-center justify-center mx-auto shadow-2xs">
                  <CheckCircle2 className="w-6 h-6 text-[#C5A880]" />
                </div>
                <h3 className="font-bold text-base text-[#1A1818]">Transaksi Selesai dengan Sukses! 🎉</h3>
                <p className="text-xs text-[#524B46] max-w-lg mx-auto">
                  Barang telah berhasil diserahterimakan dan diperiksa. Dana penjualan bersih sebesar <strong className="text-[#B8860B]">{formatRupiah(activeTx.seller_net_earnings)}</strong> telah tercatat pada saldo toko penjual ({activeTx.seller_name}).
                </p>
              </div>
            )}

            {/* Financial Transparency Summary */}
            <div className="bg-[#FAF6F0] border border-[#EFECE6] rounded-2xl p-4 text-xs space-y-1.5">
              <span className="font-bold text-[#1A1818] block mb-1">Rincian Finansial Transaksi:</span>
              <div className="flex justify-between text-[#524B46]">
                <span>Harga Kesepakatan Barang:</span>
                <span className="font-bold text-[#1A1818]">{formatRupiah(activeTx.agreed_price)}</span>
              </div>
              <div className="flex justify-between text-[#524B46]">
                <span>Komisi Platform (Snapshot Tiered Fee):</span>
                <span>{formatRupiah(activeTx.commission_snapshot)}</span>
              </div>
              {activeTx.delivery?.distribution_fee !== undefined && activeTx.delivery.distribution_fee > 0 && (
                <div className="flex justify-between text-[#524B46]">
                  <span>Biaya Pengantaran Kurir:</span>
                  <span>{formatRupiah(activeTx.delivery.distribution_fee)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#B8860B] font-extrabold border-t border-[#EFECE6] pt-1.5">
                <span>Pendapatan Bersih Penjual:</span>
                <span>{formatRupiah(activeTx.seller_net_earnings)}</span>
              </div>
            </div>

            {/* Interactive Timeline History */}
            <div>
              <h3 className="font-bold text-sm text-[#1A1818] mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#B8860B]" />
                <span>Timeline Perjalanan Transaksi ({activeTx.history.length} Catatan)</span>
              </h3>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#EFECE6]">
                {activeTx.history.map((hist) => (
                  <div key={hist.id} className="relative">
                    <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-[#1A1818] text-[#D4AF37] flex items-center justify-center text-[10px] ring-4 ring-[#FAF6F0]">
                      <Check className="w-3 h-3" />
                    </div>
                    <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] shadow-2xs">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-[#1A1818] capitalize">
                          {hist.new_status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] text-[#524B46]">
                          {formatDateId(hist.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-[#524B46] leading-relaxed">
                        {hist.notes}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Oleh: <strong>{hist.actor_name}</strong> ({hist.actor_role})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Secondary Action Bar */}
            {activeTx.status === 'pending_confirmation' && (
              <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                <span className="text-xs text-[#524B46]">Belum dikonfirmasi penjual?</span>
                <button
                  onClick={() => handleUpdateStatus('cancelled', 'Pesanan dibatalkan oleh pengguna.', 'Dibatalkan oleh pengguna')}
                  className="px-4 py-2 rounded-full bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Batalkan Pesanan
                </button>
              </div>
            )}

          </div>
        )}

      </div>

      {/* CONFIRMATION MODAL */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="relative bg-white border border-[#EFECE6] w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#E8E2D5] text-[#1A1818] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#B8860B]" />
              </div>
              <h3 className="font-bold text-base text-[#1A1818]">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs sm:text-sm text-[#524B46] leading-relaxed">
              {confirmModal.description}
            </p>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                disabled={isProcessing}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2.5 rounded-xl border border-[#EFECE6] text-[#524B46] text-xs font-bold hover:bg-[#FAF6F0] cursor-pointer"
              >
                Kembali
              </button>
              <button
                disabled={isProcessing}
                onClick={confirmModal.onConfirm}
                className="px-5 py-2.5 rounded-xl bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                {isProcessing ? 'Memproses...' : confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

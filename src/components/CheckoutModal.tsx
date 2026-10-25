/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  X, Check, Truck, MapPin, Store, 
  ShieldCheck, AlertCircle, Calendar, ArrowRight, Info
} from 'lucide-react';
import { Product, DistributionMethod, Profile } from '../types';
import { appStore, formatRupiah } from '../lib/store';

interface CheckoutModalProps {
  product: Product;
  agreedPrice?: number;
  currentUser: Profile | null;
  onClose: () => void;
  onSuccess: (txId: string) => void;
  onOpenAuth: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  product,
  agreedPrice,
  currentUser,
  onClose,
  onSuccess,
  onOpenAuth,
}) => {
  const finalItemPrice = agreedPrice || product.original_price;
  const distSettings = appStore.getDistributionSettings();

  const [method, setMethod] = useState<DistributionMethod>(
    product.allow_cod ? 'cod' : (product.allow_pickup ? 'pickup' : 'delivery')
  );

  // COD Form State
  const [codLocation, setCodLocation] = useState(product.location_note || 'Depan Perpustakaan Pusat Kampus');
  const [codTime, setCodTime] = useState('Besok, Jam 13:00 - 15:00 WIB');

  // Delivery Form State
  const [deliveryAddress, setDeliveryAddress] = useState('Asrama Mahasiswa / Kamar Kos Mahasiswa');
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState<number>(2.5); // default 2.5 km (within free radius)

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Calculate fees
  const deliveryCalc = appStore.calculateDeliveryFee(deliveryDistanceKm);
  const distributionFee = method === 'delivery' ? deliveryCalc.fee : 0;
  const platformCommission = appStore.calculateCommission(finalItemPrice);
  const sellerNetEarnings = finalItemPrice - platformCommission;
  const totalPayment = finalItemPrice + distributionFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const newTx = await appStore.createTransaction({
        productId: product.id,
        agreedPrice: finalItemPrice,
        distributionMethod: method,
        codLocationNote: method === 'cod' ? codLocation : undefined,
        codScheduledTime: method === 'cod' ? codTime : undefined,
        deliveryAddress: method === 'delivery' ? deliveryAddress : undefined,
        deliveryDistanceKm: method === 'delivery' ? deliveryDistanceKm : undefined,
      });

      setIsSubmitting(false);
      onSuccess(newTx.id);
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMessage(err.message || 'Terjadi kesalahan saat memproses pesanan.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#FAF6F0]/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#C5A880]/20 text-[#B8860B]">
              Checkout Pesanan Kampus
            </span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          
          {/* Error Banner */}
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-2xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Product Summary Mini Card */}
          <div className="bg-white/90 backdrop-blur-sm border border-[#EFECE6] rounded-2xl p-3.5 flex items-center gap-3 shadow-xs">
            <img
              src={product.images[0]}
              alt={product.name}
              className="w-16 h-16 rounded-xl object-cover shrink-0"
            />
            <div className="flex-1 truncate">
              <span className="text-[10px] font-semibold bg-[#C5A880]/20 text-[#B8860B] px-2 py-0.5 rounded-full">
                {product.condition}
              </span>
              <h4 className="font-semibold text-sm text-[#1A1818] truncate mt-1">{product.name}</h4>
              <p className="text-xs text-[#6B6560]">Penjual: {product.seller_name}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-[#6B6560]">Harga Kesepakatan</span>
              <p className="font-bold text-base text-[#B8860B]">{formatRupiah(finalItemPrice)}</p>
            </div>
          </div>

          {/* Step 1: Pilih Metode Penyerahan */}
          <div>
            <label className="block text-xs font-bold text-[#1A1818] uppercase tracking-wider mb-2">
              1. Pilih Metode Penyerahan Barang
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              
              {/* Option A: COD */}
              <button
                type="button"
                disabled={!product.allow_cod}
                onClick={() => setMethod('cod')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  method === 'cod'
                    ? 'border-[#B8860B] bg-[#C5A880]/20 ring-1 ring-[#B8860B]'
                    : product.allow_cod ? 'border-[#EFECE6] bg-white hover:bg-[#FAF6F0]' : 'opacity-40 cursor-not-allowed bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-[#1A1818]">COD</span>
                  <MapPin className="w-3.5 h-3.5 text-[#B8860B]" />
                </div>
                <p className="text-[11px] text-[#6B6560]">Ketemu langsung di spot kampus</p>
              </button>

              {/* Option B: Point SC */}
              <button
                type="button"
                disabled={!product.allow_pickup}
                onClick={() => setMethod('pickup')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  method === 'pickup'
                    ? 'border-[#B8860B] bg-[#C5A880]/20 ring-1 ring-[#B8860B]'
                    : product.allow_pickup ? 'border-[#EFECE6] bg-white hover:bg-[#FAF6F0]' : 'opacity-40 cursor-not-allowed bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-[#1A1818]">Point SC</span>
                  <Store className="w-3.5 h-3.5 text-[#B8860B]" />
                </div>
                <p className="text-[11px] text-[#6B6560]">Ambil di Loket Hub SC</p>
              </button>

              {/* Option C: Delivery */}
              <button
                type="button"
                disabled={!product.allow_delivery}
                onClick={() => setMethod('delivery')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  method === 'delivery'
                    ? 'border-[#B8860B] bg-[#C5A880]/20 ring-1 ring-[#B8860B]'
                    : product.allow_delivery ? 'border-[#EFECE6] bg-white hover:bg-[#FAF6F0]' : 'opacity-40 cursor-not-allowed bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-[#1A1818]">Delivery</span>
                  <Truck className="w-3.5 h-3.5 text-[#B8860B]" />
                </div>
                <p className="text-[11px] text-[#6B6560]">Kurir kampus ke kos/fakultas</p>
              </button>

            </div>
          </div>

          {/* Step 2: Konfigurasi Detail Berdasarkan Metode yang Dipilih */}
          <div className="bg-white/90 backdrop-blur-sm border border-[#EFECE6] rounded-2xl p-4 space-y-3 shadow-xs">
            {method === 'cod' && (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#B8860B]">
                  <MapPin className="w-4 h-4" />
                  <span>Detail Pertemuan COD Antara Pembeli & Penjual</span>
                </div>
                <div>
                  <label className="block text-xs text-[#6B6560] mb-1">Usulan Lokasi Pertemuan Kampus:</label>
                  <input
                    type="text"
                    required
                    value={codLocation}
                    onChange={(e) => setCodLocation(e.target.value)}
                    placeholder="Contoh: Gazebo FIB, Kantin FEB, atau Selasar Lab"
                    className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B6560] mb-1">Jadwal yang Diinginkan:</label>
                  <input
                    type="text"
                    required
                    value={codTime}
                    onChange={(e) => setCodTime(e.target.value)}
                    placeholder="Contoh: Hari ini jam 15:30 WIB"
                    className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
                <p className="text-[11px] text-[#6B6560] italic">
                  * Pembayaran fisik atau transfer langsung disepakati saat bertemu setelah memeriksa fisik barang.
                </p>
              </>
            )}

            {method === 'pickup' && (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#B8860B]">
                  <Store className="w-4 h-4" />
                  <span>Pengambilan di Second Campus Hub</span>
                </div>
                <div className="text-xs text-[#1A1818] bg-[#C5A880]/15 p-3 rounded-xl space-y-1 border border-[#C5A880]/20">
                  <p className="font-semibold">Titik Loket Operasional:</p>
                  <p className="text-[#6B6560]">{distSettings.operational_hub_name}</p>
                  <p className="text-[11px] text-[#6B6560]">{distSettings.operational_address}</p>
                </div>
                <p className="text-[11px] text-[#6B6560] leading-relaxed">
                  ✓ Penjual akan menitipkan barang ke petugas Hub SC. Setelah diverifikasi, Anda akan menerima <strong>Kode Pengambilan Unik</strong> untuk mengambil barang di loket.
                </p>
              </>
            )}

            {method === 'delivery' && (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#B8860B]">
                  <Truck className="w-4 h-4" />
                  <span>Layanan Pengantaran Kurir Kampus</span>
                </div>
                <div>
                  <label className="block text-xs text-[#6B6560] mb-1">Alamat Tujuan Pengantaran:</label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Nama Kos, Jalan, Nomor Kamar, atau Gedung Fakultas"
                    className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs text-[#1A1818] focus:outline-none focus:border-[#B8860B]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs text-[#6B6560] mb-1">
                    <span>Estimasi Jarak dari Hub Kampus ({deliveryDistanceKm} km):</span>
                    <span className="font-semibold text-[#B8860B]">
                      {deliveryCalc.isFree ? 'GRATIS (Radius ≤ 3 km)' : formatRupiah(deliveryCalc.fee)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="10.0"
                    step="0.5"
                    value={deliveryDistanceKm}
                    onChange={(e) => setDeliveryDistanceKm(parseFloat(e.target.value))}
                    className="w-full accent-[#B8860B] cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-[#B8860B] bg-[#C5A880]/15 p-2.5 rounded-lg border border-[#C5A880]/20">
                  {deliveryCalc.message}
                </p>
              </>
            )}
          </div>

          {/* Step 3: Rincian Transparansi Harga & Komisi */}
          <div className="bg-[#E8E2D5]/30 border border-[#EFECE6] rounded-2xl p-4 text-xs space-y-2">
            <h4 className="font-bold text-[#1A1818] mb-2 flex items-center justify-between">
              <span>Rincian Pembayaran & Komisi Transparan</span>
              <span className="text-[10px] text-[#B8860B] bg-[#C5A880]/20 px-2 py-0.5 rounded-full font-semibold">
                Tiered Fixed Fee
              </span>
            </h4>

            <div className="flex justify-between text-[#6B6560]">
              <span>Harga Barang:</span>
              <span className="font-medium text-[#1A1818]">{formatRupiah(finalItemPrice)}</span>
            </div>

            <div className="flex justify-between text-[#6B6560]">
              <span>Biaya Distribusi ({method.toUpperCase()}):</span>
              <span className="font-medium text-[#1A1818]">
                {distributionFee === 0 ? 'Gratis' : formatRupiah(distributionFee)}
              </span>
            </div>

            <div className="border-t border-[#EFECE6] pt-2 flex justify-between font-bold text-sm text-[#1A1818]">
              <span>Total Pembayaran Pembeli:</span>
              <span className="text-[#B8860B]">{formatRupiah(totalPayment)}</span>
            </div>

            {/* Note Komisi Platform bagi Penjual */}
            <div className="bg-white p-2.5 rounded-xl border border-[#EFECE6] text-[11px] text-[#6B6560] space-y-0.5 mt-2">
              <div className="flex justify-between">
                <span>Komisi Platform Second Campus:</span>
                <span className="font-semibold text-slate-700">{formatRupiah(platformCommission)}</span>
              </div>
              <div className="flex justify-between text-[#B8860B] font-medium">
                <span>Estimasi Pendapatan Bersih Penjual:</span>
                <span>{formatRupiah(sellerNetEarnings)}</span>
              </div>
            </div>
          </div>

          {/* Action Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !deliveryCalc.isAllowed}
              className="w-full py-3.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>{isSubmitting ? 'Memproses Reservasi...' : 'Konfirmasi Pesanan Sekarang'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-[#6B6560] text-center mt-2">
              Dengan mengonfirmasi, barang akan otomatis direservasi atas nama Anda.
            </p>
          </div>

        </form>

      </div>
    </div>
  );
};

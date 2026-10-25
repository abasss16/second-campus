/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Tag, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Product, Profile } from '../types';
import { appStore, formatRupiah } from '../lib/store';

interface OfferModalProps {
  product: Product;
  currentUser: Profile | null;
  onClose: () => void;
  onSuccess: () => void;
  onOpenAuth: () => void;
}

export const OfferModal: React.FC<OfferModalProps> = ({
  product,
  currentUser,
  onClose,
  onSuccess,
  onOpenAuth,
}) => {
  const [offerPrice, setOfferPrice] = useState<number>(Math.round(product.original_price * 0.85)); // suggested ~15% discount
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const discountPercent = product.original_price > 0 
    ? Math.round(((product.original_price - offerPrice) / product.original_price) * 100)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await appStore.makeOffer(product.id, offerPrice);
      setIsSuccess(true);
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal mengajukan penawaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="bg-[#FAF6F0]/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#B8860B]" />
            <span className="font-semibold text-sm text-[#1A1818]">Tawar Harga Barang</span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-16 h-16 bg-[#C5A880]/20 text-[#B8860B] rounded-full flex items-center justify-center mx-auto border border-[#C5A880]/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-lg text-[#1A1818]">Tawaran Berhasil Dikirim!</h3>
            <p className="text-xs text-[#6B6560]">
              Notifikasi telah dikirim ke penjual ({product.seller_name}). Anda akan menerima pemberitahuan ketika tawaran diterima atau ditolak.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            
            {errorMessage && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Product Card Mini */}
            <div className="bg-white/90 p-3 rounded-2xl border border-[#EFECE6] flex items-center gap-3 shadow-xs">
              <img src={product.images[0]} alt={product.name} className="w-14 h-14 rounded-xl object-cover" />
              <div className="truncate flex-1">
                <p className="text-xs font-semibold text-[#1A1818] truncate">{product.name}</p>
                <p className="text-xs text-[#6B6560]">Harga Awal: <span className="font-semibold text-[#1A1818]">{formatRupiah(product.original_price)}</span></p>
              </div>
            </div>

            {/* Offer Input */}
            <div>
              <label className="block text-xs font-semibold text-[#1A1818] mb-1">
                Nominal Tawaran Anda (Rp):
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6B6560]">Rp</span>
                <input
                  type="number"
                  min="1000"
                  max={product.original_price}
                  step="1000"
                  required
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(Number(e.target.value))}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-[#EFECE6] rounded-xl text-base font-bold text-[#B8860B] focus:outline-none focus:border-[#B8860B]"
                />
              </div>

              {discountPercent > 0 && (
                <p className="text-xs text-[#B8860B] mt-1.5 font-medium">
                  Hemat {discountPercent}% dari harga awal ({formatRupiah(product.original_price - offerPrice)})
                </p>
              )}
            </div>

            <div className="bg-[#C5A880]/15 border border-[#C5A880]/30 p-3 rounded-xl text-[11px] text-[#B8860B] leading-relaxed">
              💡 <strong>Tips Menawar:</strong> Berikan penawaran yang wajar agar penjual lebih cepat menyetujui. Tawaran yang disetujui akan mengunci harga barang saat checkout.
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] disabled:bg-slate-400 text-white font-semibold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Mengirim Tawaran ke Database...</span>
                </>
              ) : (
                <>
                  <span>Kirim Penawaran ke Penjual</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

      </div>
    </div>
  );
};

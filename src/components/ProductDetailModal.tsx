/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  X, Check, ShieldCheck, Truck, MapPin, 
  Store, Tag, Calendar, User, ArrowRight, 
  HelpCircle, Sparkles, MessageSquare
} from 'lucide-react';
import { Product, Profile } from '../types';
import { formatRupiah, formatDateId } from '../lib/store';

interface ProductDetailModalProps {
  product: Product;
  currentUser: Profile | null;
  onClose: () => void;
  onBuyNow: (product: Product) => void;
  onMakeOffer: (product: Product) => void;
  onSelectRelated: (product: Product) => void;
  relatedProducts: Product[];
  onOpenHowItWorks: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  currentUser,
  onClose,
  onBuyNow,
  onMakeOffer,
  onSelectRelated,
  relatedProducts,
  onOpenHowItWorks,
}) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const safeImages = (product && product.images && product.images.length > 0)
    ? product.images
    : ['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'];

  const isOwnProduct = currentUser?.id === product.seller_id;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="relative bg-[#FAF6F0] border border-[#EFECE6] w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-[#FAF6F0]/95 backdrop-blur-md px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#C5A880]/20 text-[#B8860B]">
              {product.category_name}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#1A1818] border border-[#EFECE6]">
              Kondisi: {product.condition}
            </span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#EFECE6] flex items-center justify-center text-[#6B6560] hover:text-[#1A1818] hover:bg-[#FAF6F0] transition-colors"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body Scrollable */}
        <div className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            
            {/* Left Column: Photo Gallery */}
            <div className="space-y-3">
              <div className="relative aspect-4/3 w-full bg-slate-100 rounded-2xl overflow-hidden border border-[#EFECE6] shadow-xs">
                <img
                  src={safeImages[selectedImageIndex] || safeImages[0]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-xs text-white text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Foto Asli Mahasiswa</span>
                </div>
              </div>

              {/* Thumbnails if multiple images */}
              {safeImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {safeImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIndex(idx)}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                        selectedImageIndex === idx ? 'border-[#B8860B] scale-105' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`Thumbnail ${idx}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Seller Safe Info Card */}
              <div className="bg-white/90 backdrop-blur-sm border border-[#EFECE6] rounded-2xl p-4 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-3">
                  <img
                    src={product.seller_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80'}
                    alt={product.seller_name}
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-[#C5A880]/30"
                  />
                  <div>
                    <h4 className="font-semibold text-sm text-[#1A1818] flex items-center gap-1.5">
                      {product.seller_name}
                      <span className="text-[10px] bg-[#C5A880]/20 text-[#B8860B] px-1.5 py-0.2 rounded-full font-bold">
                        Verified
                      </span>
                    </h4>
                    <p className="text-xs text-[#6B6560]">
                      {product.seller_faculty || 'Fakultas Terdaftar'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs text-[#6B6560]">Status Penjual</span>
                  <p className="text-xs font-semibold text-[#B8860B]">Mahasiswa Aktif</p>
                </div>
              </div>
            </div>

            {/* Right Column: Product Info & Actions */}
            <div className="space-y-5">
              <div>
                <h1 className="font-['Inter_Tight'] font-bold text-2xl sm:text-3xl text-[#1A1818] leading-tight mb-2">
                  {product.name}
                </h1>
                
                <div className="flex items-baseline gap-3 mb-4">
                  <span className="font-bold text-3xl text-[#B8860B]">
                    {formatRupiah(product.original_price)}
                  </span>
                  <span className="text-xs text-[#6B6560] bg-[#E8E2D5]/40 px-2.5 py-1 rounded-full">
                    Harga Mahasiswa
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-[#6B6560] py-2 border-y border-[#EFECE6]">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Ditambahkan: {formatDateId(product.created_at)}
                  </span>
                  <span>·</span>
                  <span>{product.views_count} Kali Dilihat</span>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="font-semibold text-sm text-[#1A1818] mb-2">Deskripsi Barang:</h3>
                <p className="text-sm text-[#4A4540] leading-relaxed whitespace-pre-line bg-white/80 p-3.5 rounded-xl border border-[#EFECE6]">
                  {product.description}
                </p>
              </div>

              {/* Distribution methods available */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-sm text-[#1A1818] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#B8860B]" />
                    Pilihan Metode Penyerahan:
                  </h3>
                  <button
                    onClick={onOpenHowItWorks}
                    className="text-xs text-[#B8860B] hover:underline flex items-center gap-0.5"
                  >
                    Pelajari Cara Kerja <HelpCircle className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className={`p-2.5 rounded-xl border text-center text-xs ${
                    product.allow_cod ? 'bg-white border-[#C5A880]/40 text-[#1A1818]' : 'bg-[#FAF6F0] text-slate-400 border-dashed'
                  }`}>
                    <p className="font-bold">1. COD</p>
                    <p className="text-[10px] text-[#6B6560]">Ketemu di kampus</p>
                  </div>

                  <div className={`p-2.5 rounded-xl border text-center text-xs ${
                    product.allow_pickup ? 'bg-white border-[#C5A880]/40 text-[#1A1818]' : 'bg-[#FAF6F0] text-slate-400 border-dashed'
                  }`}>
                    <p className="font-bold">2. Point SC</p>
                    <p className="text-[10px] text-[#6B6560]">Titip di Hub SC</p>
                  </div>

                  <div className={`p-2.5 rounded-xl border text-center text-xs ${
                    product.allow_delivery ? 'bg-white border-[#C5A880]/40 text-[#1A1818]' : 'bg-[#FAF6F0] text-slate-400 border-dashed'
                  }`}>
                    <p className="font-bold">3. Delivery</p>
                    <p className="text-[10px] text-[#6B6560]">Kurir kampus (Free 3km)</p>
                  </div>
                </div>

                {product.location_note && (
                  <p className="text-xs text-[#6B6560] mt-2 flex items-center gap-1.5 bg-[#C5A880]/15 p-2 rounded-lg border border-[#C5A880]/20">
                    <MapPin className="w-3.5 h-3.5 text-[#B8860B] shrink-0" />
                    <span>Lokasi Penjual: {product.location_note}</span>
                  </p>
                )}
              </div>

              {/* Action Buttons: Beli Sekarang & Ajukan Penawaran */}
              <div className="pt-2">
                {isOwnProduct ? (
                  <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3.5 rounded-2xl text-xs font-medium text-center">
                    Ini adalah barang yang Anda jual. Anda dapat mengelolanya di menu Toko Saya.
                  </div>
                ) : product.status !== 'available' ? (
                  <div className="bg-slate-100 border border-slate-200 text-slate-600 p-3.5 rounded-2xl text-xs font-medium text-center">
                    Barang ini sedang direservasi atau sudah terjual.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => onMakeOffer(product)}
                      className="px-5 py-3.5 rounded-full bg-white hover:bg-[#FAF6F0] text-[#1A1818] border border-[#C5A880] font-semibold text-sm transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Tag className="w-4 h-4 text-[#B8860B]" />
                      <span>Tawar Harga</span>
                    </button>

                    <button
                      onClick={() => onBuyNow(product)}
                      className="px-5 py-3.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-white font-semibold text-sm transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Beli Sekarang</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Safe Campus Notice */}
              <p className="text-[11px] text-[#6B6560] text-center pt-2">
                🔒 Perlindungan Mahasiswa: Komisi platform transparan, riwayat transaksi tercatat aman, dan verifikasi fisik saat penyerahan.
              </p>

            </div>

          </div>

          {/* Related Products Section */}
          {relatedProducts.length > 0 && (
            <div className="pt-6 border-t border-[#EFECE6]">
              <h3 className="font-bold text-sm text-[#1A1818] mb-3">
                Barang Lainnya di Kategori yang Sama:
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {relatedProducts.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onSelectRelated(item)}
                    className="p-2.5 rounded-xl bg-white border border-[#EFECE6] hover:border-[#C5A880] transition-colors cursor-pointer flex items-center gap-2.5 shadow-xs"
                  >
                    <img src={item.images[0]} alt={item.name} className="w-12 h-12 rounded-lg object-cover" />
                    <div className="truncate">
                      <p className="text-xs font-semibold text-[#1A1818] truncate">{item.name}</p>
                      <p className="text-xs text-[#B8860B] font-bold">{formatRupiah(item.original_price)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, ArrowRight, Sparkles } from 'lucide-react';
import { Product } from '../types';
import { formatRupiah } from '../lib/store';
import { CurvedCarousel } from './CurvedCarousel';

interface HeroProps {
  onSearch: (query: string) => void;
  onExplore: () => void;
  onSell: () => void;
  featuredProducts: Product[];
  onSelectProduct: (product: Product) => void;
}

export const Hero: React.FC<HeroProps> = ({
  onSearch,
  onExplore,
  onSell,
  featuredProducts,
  onSelectProduct,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearch(searchQuery.trim());
    } else {
      onExplore();
    }
  };

  return (
    <section className="relative overflow-hidden pt-4 sm:pt-6 pb-16 lg:pb-20 w-full">
      {/* Decorative ambient gradient blooms */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-[#C5A880]/15 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-10 w-[350px] h-[350px] bg-[#D4AF37]/10 rounded-full blur-2xl pointer-events-none -z-10" />

      {/* Main Hero Header Stack */}
      <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 pt-0">
        <div className="text-center max-w-3xl mx-auto mb-4">
          
          {/* Badge: Trusted by campus indie community */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E8E2D5] text-[#1A1818] text-[9px] sm:text-sm font-bold tracking-tight shadow-2xs mb-3 border border-[#D8CEBE]">
            <Sparkles className="w-3.5 h-3.5 text-[#B8860B]" />
            <span>Marketplace Barang Bekas Komunitas Mahasiswa</span>
          </div>

          {/* Headline: "Barang Bekas, Peluang Baru." */}
          <h1 className="font-['Inter_Tight'] font-extrabold text-4xl sm:text-6xl lg:text-7xl tracking-[-0.035em] text-[#1A1818] leading-[1.08] mb-4">
            Barang Bekas, <br className="hidden sm:inline" />
            <span className="text-[#B8860B] underline decoration-[#C5A880] decoration-wavy decoration-2">
              Peluang Baru.
            </span>
          </h1>

          {/* Subheadline */}
          <p className="font-['Inter'] text-[#524B46] text-xs sm:text-lg leading-relaxed max-w-2xl mx-auto font-medium">
            Temukan barang berkualitas dengan harga mahasiswa. Berikan kesempatan kedua untuk setiap barang preloved kampus.
          </p>

        </div>
      </div>

      {/* 2. CURVED 3D CYLINDER CAROUSEL */}
      <div className="w-full my-4 sm:my-6 overflow-hidden">
        <CurvedCarousel
          products={featuredProducts}
          onSelectProduct={onSelectProduct}
        />
      </div>

      {/* 3. Search Bar, CTAs, and Featured Grid */}
      <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="text-center max-w-3xl mx-auto mt-2 mb-12">
          
          {/* Interactive Search Bar */}
          <form onSubmit={handleSearchSubmit} className="max-w-xl mx-auto mb-6 relative">
            <div className="flex items-center bg-white border border-[#EFECE6] rounded-full p-2 pl-5 shadow-md focus-within:ring-2 focus-within:ring-[#C5A880] transition-all">
              <Search className="w-5 h-5 text-[#524B46] mr-3 shrink-0" />
              <input
                type="text"
                placeholder="Cari barang preloved kampus..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm sm:text-base text-[#1A1818] placeholder-[#524B46]/70 focus:outline-none"
              />
              <button
                type="submit"
                className="bg-[#C5A880] hover:bg-[#B8860B] text-[#1A1818] hover:text-white px-5 py-2.5 rounded-full text-sm font-bold transition-all shrink-0 cursor-pointer shadow-xs"
              >
                Cari
              </button>
            </div>
          </form>

          {/* Two CTAs */}
          <div className="flex items-center justify-center gap-2.5 sm:gap-4 flex-nowrap w-full max-w-md mx-auto px-2">
            <button
              onClick={onExplore}
              className="flex-1 sm:flex-none px-4 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#C5A880] text-[#1A1818] font-bold text-xs sm:text-base hover:bg-[#B8860B] hover:text-white transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer group whitespace-nowrap"
            >
              <span>Jelajahi Barang</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 group-hover:translate-x-1 transition-transform shrink-0" />
            </button>
            <button
              onClick={onSell}
              className="flex-1 sm:flex-none px-4 sm:px-7 py-3 sm:py-3.5 rounded-full bg-white hover:bg-[#E8E2D5] text-[#1A1818] font-bold text-xs sm:text-base border border-[#D8CEBE] transition-all shadow-xs cursor-pointer whitespace-nowrap text-center"
            >
              Jual Barang Saya
            </button>
          </div>

          {/* Hand-drawn note styling */}
          <div className="mt-4 flex items-center justify-center gap-6 text-[#B8860B] font-['Caveat'] text-lg font-bold">
            <span className="flex items-center gap-1">
              ✓ Zero Biaya Registrasi
            </span>
            <span className="flex items-center gap-1">
              ✓ 3 Pilihan Distribusi Fleksibel
            </span>
            <span className="flex items-center gap-1">
              ✓ Aman Antar Mahasiswa
            </span>
          </div>

        </div>

        {/* Featured Showcase Product Cards Grid Row */}
        <div className="mt-12 pt-8 border-t border-[#EFECE6]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold font-['Inter_Tight'] text-[#1A1818]">
                Rekomendasi Barang Populer Hari Ini
              </h2>
              <p className="text-xs text-[#524B46]">Siap COD di kampus atau titip di Hub Second Campus</p>
            </div>
            <button
              onClick={onExplore}
              className="text-xs font-bold text-[#B8860B] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Lihat Semua ({featuredProducts.length}+) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {featuredProducts.slice(0, 4).map((product) => (
              <div
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="group bg-white border border-[#EFECE6] rounded-2xl overflow-hidden shadow-2xs hover:shadow-md hover:border-[#C5A880] transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="relative aspect-4/3 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8E2D5] text-[#1A1818] shadow-2xs">
                      {product.condition}
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 right-2.5 bg-[#1A1818]/70 backdrop-blur-xs text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
                    {product.category_name}
                  </div>
                </div>

                <div className="p-3.5 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-[#1A1818] line-clamp-2 group-hover:text-[#B8860B] transition-colors mb-1.5">
                      {product.name}
                    </h3>
                    <p className="font-extrabold text-base text-[#B8860B]">
                      {formatRupiah(product.original_price)}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#EFECE6] flex items-center justify-between text-[11px] text-[#524B46]">
                    <span className="truncate max-w-[120px]">
                      {product.seller_name}
                    </span>
                    <span className="text-[#B8860B] font-bold flex items-center gap-0.5">
                      Lihat <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};
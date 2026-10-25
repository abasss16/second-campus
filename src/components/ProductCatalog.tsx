/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Search, SlidersHorizontal, ArrowUpDown, 
  Sparkles, RotateCcw, ArrowRight, BookOpen, 
  Laptop, Shirt, Home, GraduationCap, Bike, Package
} from 'lucide-react';
import { Product, ProductCategory, ProductCondition } from '../types';
import { formatRupiah } from '../lib/store';

interface ProductCatalogProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  initialCategory?: ProductCategory | 'all';
  initialSearch?: string;
}

const CATEGORIES: { id: ProductCategory | 'all'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'Semua Kategori', icon: Sparkles },
  { id: 'buku', label: 'Buku & Alat Tulis', icon: BookOpen },
  { id: 'elektronik', label: 'Elektronik', icon: Laptop },
  { id: 'fashion', label: 'Fashion', icon: Shirt },
  { id: 'perlengkapan-kos', label: 'Perlengkapan Kos', icon: Home },
  { id: 'peralatan-kuliah', label: 'Peralatan Kuliah', icon: GraduationCap },
  { id: 'hobi-olahraga', label: 'Hobi & Olahraga', icon: Bike },
  { id: 'lainnya', label: 'Lainnya', icon: Package },
];

const CONDITIONS: (ProductCondition | 'all')[] = ['all', 'Baru', 'Seperti Baru', 'Baik', 'Cukup'];

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  products,
  onSelectProduct,
  initialCategory = 'all',
  initialSearch = '',
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>(initialCategory);
  const [selectedCondition, setSelectedCondition] = useState<ProductCondition | 'all'>('all');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'popular'>('newest');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  // Filter & Sort logic
  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (item.status !== 'available') return false;

      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      if (selectedCondition !== 'all' && item.condition !== selectedCondition) {
        return false;
      }

      if (search.trim()) {
        const query = search.toLowerCase();
        const inName = item.name.toLowerCase().includes(query);
        const inDesc = item.description.toLowerCase().includes(query);
        if (!inName && !inDesc) return false;
      }

      if (minPrice && !isNaN(Number(minPrice))) {
        if (item.original_price < Number(minPrice)) return false;
      }

      if (maxPrice && !isNaN(Number(maxPrice))) {
        if (item.original_price > Number(maxPrice)) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.original_price - b.original_price;
      if (sortBy === 'price_desc') return b.original_price - a.original_price;
      if (sortBy === 'popular') return (b.views_count || 0) - (a.views_count || 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [products, selectedCategory, selectedCondition, search, minPrice, maxPrice, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedCondition('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
  };

  return (
    <div className="max-w-[1536px] mx-auto px-3 sm:px-8 lg:px-12 py-6 sm:py-8">
      {/* Title & Subtitle */}
      <div className="mb-6">
        <h1 className="font-['Inter_Tight'] font-bold text-2xl sm:text-4xl text-[#1A1818] tracking-tight">
          Jelajahi Barang Bekas Kampus
        </h1>
        <p className="text-[#524B46] text-xs sm:text-base mt-1">
          Barang preloved terverifikasi dari mahasiswa. Temukan perlengkapan kuliah dan kos berkualitas.
        </p>
      </div>

      {/* Top Search & Filter Bar */}
      <div className="bg-white border border-[#EFECE6] rounded-2xl p-3 sm:p-4 mb-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#524B46] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari berdasarkan nama produk atau deskripsi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-sm text-[#1A1818] focus:outline-none focus:border-[#C5A880] transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Sort Dropdown */}
            <div className="flex-1 sm:flex-none flex items-center gap-1.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl px-3 py-2 sm:py-1.5 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#524B46]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Urutkan barang"
                className="w-full bg-transparent text-[#1A1818] font-bold focus:outline-none cursor-pointer"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Harga: Termurah</option>
                <option value="price_desc">Harga: Termahal</option>
                <option value="popular">Paling Populer</option>
              </select>
            </div>

            {/* Filter Toggle Button for Mobile */}
            <button
              onClick={() => setShowFiltersMobile(!showFiltersMobile)}
              className="sm:hidden flex items-center gap-1.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl px-3 py-2 text-xs font-bold text-[#1A1818]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#B8860B]" />
              Filter
            </button>
          </div>

        </div>

        {/* Category Horizontal Chips */}
        <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#C5A880] text-[#1A1818] shadow-2xs'
                    : 'bg-white hover:bg-[#E8E2D5] text-[#524B46] border border-[#EFECE6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Layout: Filters Sidebar (Desktop) + Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        
        {/* Filter Panel (Desktop or Toggled Mobile) */}
        <div className={`lg:block ${showFiltersMobile ? 'block' : 'hidden'} lg:col-span-1 bg-white border border-[#EFECE6] rounded-2xl p-5 shadow-2xs sticky top-24`}>
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#EFECE6]">
            <span className="font-bold text-sm text-[#1A1818] flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#B8860B]" />
              Filter Pencarian
            </span>
            <button
              onClick={resetFilters}
              className="text-xs text-[#B8860B] font-bold hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {/* Kondisi Barang */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-[#1A1818] mb-2 uppercase tracking-wider">
              Kondisi Barang
            </label>
            <div className="space-y-1.5">
              {CONDITIONS.map((cond) => (
                <label key={cond} className="flex items-center gap-2 text-xs text-[#524B46] cursor-pointer hover:text-[#1A1818]">
                  <input
                    type="radio"
                    name="condition"
                    checked={selectedCondition === cond}
                    onChange={() => setSelectedCondition(cond)}
                    className="accent-[#C5A880]"
                  />
                  <span>{cond === 'all' ? 'Semua Kondisi' : cond}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Rentang Harga */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-[#1A1818] mb-2 uppercase tracking-wider">
              Rentang Harga (Rp)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-full p-2 bg-[#FAF6F0] border border-[#EFECE6] rounded-lg text-xs focus:outline-none focus:border-[#C5A880]"
              />
              <input
                type="number"
                placeholder="Maks"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full p-2 bg-[#FAF6F0] border border-[#EFECE6] rounded-lg text-xs focus:outline-none focus:border-[#C5A880]"
              />
            </div>
          </div>

          {/* Metode Penyerahan Info Box */}
          <div className="bg-[#E8E2D5]/50 border border-[#D8CEBE] rounded-xl p-3 text-xs text-[#1A1818]">
            <p className="font-bold mb-1 flex items-center gap-1">
              ✓ 3 Opsi Distribusi
            </p>
            <p className="text-[11px] text-[#524B46] leading-relaxed">
              Bisa COD langsung, titip di Loket Hub SC, atau kurir kampus (gratis s.d. 3 km).
            </p>
          </div>
        </div>

        {/* Product Grid Area */}
        <div className="lg:col-span-3">
          
          {/* Result Count and Active Filters */}
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-[#524B46]">
              Menampilkan <span className="font-bold text-[#1A1818]">{filteredProducts.length}</span> barang tersedia
            </p>
            {(search || selectedCategory !== 'all' || selectedCondition !== 'all' || minPrice || maxPrice) && (
              <button
                onClick={resetFilters}
                className="text-xs text-[#B8860B] font-bold hover:underline flex items-center gap-1"
              >
                Hapus Semua Filter
              </button>
            )}
          </div>

          {/* Empty State */}
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#EFECE6] rounded-3xl p-12 text-center my-6">
              <div className="w-16 h-16 bg-[#E8E2D5] rounded-full flex items-center justify-center mx-auto mb-4 text-[#B8860B]">
                <Package className="w-8 h-8" />
              </div>
              <h3 className="font-['Inter_Tight'] font-bold text-lg text-[#1A1818] mb-2">
                Tidak ada barang yang cocok
              </h3>
              <p className="text-sm text-[#524B46] max-w-md mx-auto mb-6">
                Coba sesuaikan kata kunci pencarian, ganti filter kategori, atau hapus batasan harga.
              </p>
              <button
                onClick={resetFilters}
                className="bg-[#C5A880] text-[#1A1818] px-5 py-2.5 rounded-full text-xs font-bold hover:bg-[#B8860B] hover:text-white transition-colors cursor-pointer"
              >
                Kembalikan Semua Barang
              </button>
            </div>
          ) : (
            /* Product Cards Responsive Grid: 2 kolom di mobile (grid-cols-2) */
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-6">
              {filteredProducts.map((product) => (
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
                    
                    {/* Condition badge */}
                    <div className="absolute top-2 left-2 sm:top-3 sm:left-3">
                      <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E8E2D5] text-[#1A1818] shadow-2xs">
                        {product.condition}
                      </span>
                    </div>

                    {/* Category tag */}
                    <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 bg-[#1A1818]/70 backdrop-blur-xs text-white text-[9px] sm:text-[10px] font-medium px-1.5 py-0.5 rounded-full max-w-[90px] truncate">
                      {product.category_name}
                    </div>
                  </div>

                  <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="font-bold text-xs sm:text-sm text-[#1A1818] line-clamp-2 group-hover:text-[#B8860B] transition-colors mb-1 sm:mb-2">
                        {product.name}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-[#524B46] line-clamp-2 mb-2 sm:mb-3 leading-relaxed hidden sm:block">
                        {product.description}
                      </p>
                      <p className="font-extrabold text-sm sm:text-lg text-[#B8860B]">
                        {formatRupiah(product.original_price)}
                      </p>
                    </div>

                    <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-[#EFECE6] flex items-center justify-between text-[11px] sm:text-xs text-[#524B46]">
                      <div className="flex items-center gap-1 sm:gap-1.5 truncate max-w-[100px] sm:max-w-[150px]">
                        <img
                          src={product.seller_avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=40&q=80'}
                          alt={product.seller_name}
                          className="w-4 h-4 sm:w-5 sm:h-5 rounded-full object-cover shrink-0"
                        />
                        <span className="truncate text-[10px] sm:text-xs">{product.seller_name}</span>
                      </div>

                      <span className="text-[#B8860B] font-bold hidden sm:flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        Detail <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
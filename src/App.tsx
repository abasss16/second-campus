/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CheckoutModal } from './components/CheckoutModal';
import { OfferModal } from './components/OfferModal';
import { ProductFormModal } from './components/ProductFormModal';
import { HowItWorksModal } from './components/HowItWorksModal';
import { AuthModal } from './components/AuthModal';
import { TransactionTracker } from './components/TransactionTracker';
import { DashboardBuyer } from './components/DashboardBuyer';
import { DashboardSeller } from './components/DashboardSeller';
import { DashboardAdmin } from './components/DashboardAdmin';
import { Footer } from './components/Footer';

import { 
  Product, Profile, Offer, ProductCategory 
} from './types';
import { appStore, formatRupiah } from './lib/store';
import { uploadImageWithFallback } from './lib/imageUpload';
import { 
  BookOpen, Laptop, Shirt, Home, GraduationCap, 
  Bike, Package, ArrowRight, ShieldCheck, Sparkles, 
  CheckCircle2, RefreshCw, MapPin, Store, Truck, Tag, User,
  Camera, Loader2 
} from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<Profile | null>(appStore.getCurrentUser());
  const [currentView, setCurrentView] = useState<string>('beranda');
  const [viewParam, setViewParam] = useState<string | undefined>();
  
  // State for modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutProduct, setCheckoutProduct] = useState<{ product: Product; agreedPrice?: number } | null>(null);
  const [offerProduct, setOfferProduct] = useState<Product | null>(null);
  const [showSellModal, setShowSellModal] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | undefined>();
  const [showAuthModal, setShowAuthModal] = useState<{ show: boolean; mode: 'login' | 'register' }>({ show: false, mode: 'login' });
  const [showHowItWorksModal, setShowHowItWorksModal] = useState(false);

  // Search query passed to catalog
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogCategory, setCatalogCategory] = useState<ProductCategory | 'all'>('all');

  // Products from store
  const [products, setProducts] = useState<Product[]>(appStore.getProducts());

  // Profile avatar upload state
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (!file || !currentUser) return;

    setProfileNotice(null);
    setIsUploadingAvatar(true);
    try {
      const uploadRes = await uploadImageWithFallback(file, currentUser.id, 'avatars');
      await appStore.updateProfile({ avatar_url: uploadRes.url });
      setProfileNotice({
        type: 'success',
        text: uploadRes.usedStorage
          ? 'Foto profil berhasil diperbarui dan tersimpan ke Supabase Storage!'
          : 'Foto profil berhasil diperbarui!',
      });
    } catch (err: any) {
      setProfileNotice({
        type: 'error',
        text: err?.message || 'Gagal mengganti foto profil.',
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Subscribe to central store updates
  useEffect(() => {
    const unsubscribe = appStore.subscribe(() => {
      setCurrentUser(appStore.getCurrentUser());
      setProducts(appStore.getProducts());
    });
    return unsubscribe;
  }, []);

  const handleNavigate = (view: string, param?: string) => {
    setCurrentView(view);
    setViewParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    appStore.logEvent('page_view', `/${view}${param ? `/${param}` : ''}`);
  };

  const handleOpenAuth = (mode: 'login' | 'register' = 'login') => {
    setShowAuthModal({ show: true, mode });
  };

  const handleOpenSell = () => {
    if (!currentUser) {
      handleOpenAuth('login');
      return;
    }
    setProductToEdit(undefined);
    setShowSellModal(true);
  };

  const handleHeroSearch = (query: string) => {
    setCatalogSearch(query);
    setCatalogCategory('all');
    handleNavigate('jelajahi');
    appStore.logEvent('search', '/jelajahi', undefined, undefined, { query });
  };

  const handleCategoryCardClick = (cat: ProductCategory) => {
    setCatalogCategory(cat);
    setCatalogSearch('');
    handleNavigate('jelajahi');
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1A1818] font-['Plus_Jakarta_Sans',sans-serif] flex flex-col selection:bg-[#E8E2D5] selection:text-[#1A1818]">
      
      {/* 1. Global Navigation Bar */}
      <Navbar
        currentUser={currentUser}
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenAuth}
        onOpenSell={handleOpenSell}
        onOpenHowItWorks={() => setShowHowItWorksModal(true)}
      />

      {/* 2. Main Content Router View */}
      <main className="flex-1">
        
        {/* VIEW A: BERANDA (Home Landing Page) */}
        {currentView === 'beranda' && (
          <div>
            {/* Hero Section */}
            <Hero
              onSearch={handleHeroSearch}
              onExplore={() => handleNavigate('jelajahi')}
              onSell={handleOpenSell}
              featuredProducts={products.filter(p => p.status === 'available')}
              onSelectProduct={(p) => {
                setSelectedProduct(p);
                appStore.incrementProductViews(p.id);
              }}
            />

            {/* Popular Categories Grid */}
            <section className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-12">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="font-[#1A1818] font-bold text-2xl sm:text-3xl text-[#1A1818]">
                    Kategori Paling Dicari Mahasiswa
                  </h2>
                  <p className="text-xs sm:text-sm text-[#524B46] mt-1">
                    Pilih kategori untuk memfilter barang kos atau kuliah sesuai kebutuhanmu
                  </p>
                </div>
                <button
                  onClick={() => handleNavigate('jelajahi')}
                  className="text-xs font-bold text-[#B8860B] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Semua Kategori <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
                {[
                  { id: 'buku' as ProductCategory, label: 'Buku & Catatan', icon: BookOpen, count: '35+ item' },
                  { id: 'elektronik' as ProductCategory, label: 'Elektronik & Gadget', icon: Laptop, count: '48+ item' },
                  { id: 'perlengkapan-kos' as ProductCategory, label: 'Perlengkapan Kos', icon: Home, count: '62+ item' },
                  { id: 'fashion' as ProductCategory, label: 'Fashion & Hoodie', icon: Shirt, count: '29+ item' },
                  { id: 'peralatan-kuliah' as ProductCategory, label: 'Peralatan Kuliah', icon: GraduationCap, count: '41+ item' },
                  { id: 'hobi-olahraga' as ProductCategory, label: 'Hobi & Sepeda', icon: Bike, count: '18+ item' },
                ].map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => handleCategoryCardClick(cat.id)}
                      className="p-4 rounded-2xl bg-white border border-[#EFECE6] hover:border-[#C5A880] hover:shadow-md transition-all text-left group cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#E8E2D5] text-[#1A1818] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                        <Icon className="w-5 h-5 text-[#B8860B]" />
                      </div>
                      <h4 className="font-bold text-xs sm:text-sm text-[#1A1818] line-clamp-1 mb-0.5">
                        {cat.label}
                      </h4>
                      <p className="text-[11px] text-[#524B46]">{cat.count}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* How It Works Showcase Banner */}
            <section className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-10">
              <div className="bg-[#1A1818] text-[#FAF6F0] border border-[#C5A880]/30 rounded-3xl p-6 sm:p-10 shadow-lg relative overflow-hidden">
                <div className="relative z-10 max-w-2xl">
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-[#C5A880] text-[#1A1818] px-3 py-0.5 rounded-full inline-block mb-3">
                    Mudah & Fleksibel
                  </span>
                  <h3 className="font-['Inter_Tight'] font-extrabold text-2xl sm:text-4xl leading-tight mb-3 text-[#FAF6F0]">
                    3 Cara Serah Terima Barang Tanpa Khawatir
                  </h3>
                  <p className="text-xs sm:text-sm text-[#FAF6F0]/80 leading-relaxed mb-6">
                    Pilih metode yang paling cocok dengan jadwal kuliahmu: COD langsung di kantin/selasar kampus, titip di Loket Hub SC (Gedung Student Center), atau kurir pengantaran kampus (gratis dalam radius 3 km).
                  </p>

                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => setShowHowItWorksModal(true)}
                      className="px-5 py-2.5 rounded-full bg-[#C5A880] hover:bg-[#B8860B] text-[#1A1818] hover:text-white font-bold text-xs transition-colors shadow-sm cursor-pointer"
                    >
                      Pelajari Panduan Lengkap
                    </button>
                    <button
                      onClick={() => handleNavigate('jelajahi')}
                      className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-medium text-xs border border-white/20 transition-colors cursor-pointer"
                    >
                      Coba Beli Sekarang
                    </button>
                  </div>
                </div>

                <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-10 translate-y-10">
                  <RefreshCw className="w-80 h-80 text-[#C5A880]" />
                </div>
              </div>
            </section>

            {/* Student Trust Proof */}
            <section className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-12">
              <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 sm:p-8 shadow-2xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                  <div className="p-4 space-y-1.5">
                    <div className="w-10 h-10 rounded-full bg-[#E8E2D5] text-[#B8860B] flex items-center justify-center mx-auto mb-2">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-sm text-[#1A1818]">100% Civitas Akademika</h4>
                    <p className="text-xs text-[#524B46] leading-relaxed">
                      Profil penjual dan pembeli terhubung dengan data kampus resmi untuk transaksi yang bebas was-was.
                    </p>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="w-10 h-10 rounded-full bg-[#E8E2D5] text-[#B8860B] flex items-center justify-center mx-auto mb-2">
                      <Tag className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-sm text-[#1A1818]">Komisi Transparan</h4>
                    <p className="text-xs text-[#524B46] leading-relaxed">
                      Aturan rentang harga bertingkat (Tiered Fixed Fee) mulai dari Rp 1.000, tanpa biaya siluman.
                    </p>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="w-10 h-10 rounded-full bg-[#E8E2D5] text-[#B8860B] flex items-center justify-center mx-auto mb-2">
                      <RefreshCw className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-sm text-[#1A1818]">Zero Waste Kampus</h4>
                    <p className="text-xs text-[#524B46] leading-relaxed">
                      Kurangi penumpukan barang saat lulus atau pindah kos, hemat pengeluaran semesteran mahasiswa baru.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW B: JELAJAHI (Full Product Catalog) */}
        {currentView === 'jelajahi' && (
          <ProductCatalog
            products={products.filter(p => p.status === 'available')}
            initialCategory={catalogCategory}
            initialSearch={catalogSearch}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              appStore.incrementProductViews(p.id);
            }}
          />
        )}

        {/* VIEW C: TAWARAN SAYA (Buyer Bids Dashboard) */}
        {currentView === 'tawaran-saya' && (
          currentUser ? (
            <DashboardBuyer
              currentUser={currentUser}
              onNavigate={handleNavigate}
              onCheckoutOffer={(offer) => {
                const prod = appStore.getProductById(offer.product_id);
                if (prod) {
                  setCheckoutProduct({ product: prod, agreedPrice: offer.offer_price });
                }
              }}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
              <p className="text-sm text-[#524B46]">Silakan masuk untuk melihat daftar tawaran Anda.</p>
              <button
                onClick={() => handleOpenAuth('login')}
                className="px-6 py-2.5 rounded-full bg-[#C5A880] text-[#1A1818] text-xs font-bold shadow-xs hover:bg-[#B8860B] hover:text-white"
              >
                Masuk Akun
              </button>
            </div>
          )
        )}

        {/* VIEW D: TOKO SAYA (Seller Listings & Bids Dashboard) */}
        {currentView === 'toko-saya' && (
          currentUser ? (
            <DashboardSeller
              currentUser={currentUser}
              onOpenSellModal={handleOpenSell}
              onEditProduct={(p) => {
                setProductToEdit(p);
                setShowSellModal(true);
              }}
              onNavigate={handleNavigate}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
              <p className="text-sm text-[#524B46]">Silakan masuk untuk mengelola toko jualan Anda.</p>
              <button
                onClick={() => handleOpenAuth('login')}
                className="px-6 py-2.5 rounded-full bg-[#C5A880] text-[#1A1818] text-xs font-bold shadow-xs hover:bg-[#B8860B] hover:text-white"
              >
                Masuk Akun
              </button>
            </div>
          )
        )}

        {/* VIEW E: RIWAYAT TRANSAKSI & TRACKING */}
        {currentView === 'riwayat' && (
          currentUser ? (
            <TransactionTracker
              currentUser={currentUser}
              selectedTxId={viewParam}
              onSelectProduct={(prodId) => {
                const p = appStore.getProductById(prodId);
                if (p) setSelectedProduct(p);
              }}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
              <p className="text-sm text-[#524B46]">Silakan masuk untuk melihat riwayat pesanan Anda.</p>
              <button
                onClick={() => handleOpenAuth('login')}
                className="px-6 py-2.5 rounded-full bg-[#C5A880] text-[#1A1818] text-xs font-bold shadow-xs hover:bg-[#B8860B] hover:text-white"
              >
                Masuk Akun
              </button>
            </div>
          )
        )}

        {/* VIEW F: DASHBOARD ADMIN SC */}
        {currentView === 'admin' && (
          currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin') ? (
            <DashboardAdmin
              currentUser={currentUser}
              onNavigate={handleNavigate}
            />
          ) : (
            <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
              <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="font-bold text-lg text-[#1A1818]">Akses Terbatas Administrator</h2>
              <p className="text-xs text-[#524B46]">
                Halaman ini khusus untuk akun Administrator Hub Second Campus. Silakan masuk menggunakan akun Admin resmi terdaftar Anda.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => handleOpenAuth('login')}
                  className="px-5 py-2.5 rounded-full bg-[#C5A880] text-[#1A1818] text-xs font-bold hover:bg-[#B8860B] hover:text-white transition-colors cursor-pointer"
                >
                  Masuk dengan Akun Admin
                </button>
                <button
                  onClick={() => handleNavigate('beranda')}
                  className="px-5 py-2.5 rounded-full bg-[#E8E2D5] text-[#1A1818] text-xs font-bold hover:bg-[#D8CEBE] transition-colors cursor-pointer"
                >
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          )
        )}

        {/* VIEW G: PENGATURAN AKUN */}
        {currentView === 'profil' && (
          <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
            <h1 className="font-['Inter_Tight'] font-bold text-3xl text-[#1A1818]">Pengaturan Akun</h1>
            {currentUser ? (
              <div className="bg-white p-6 rounded-3xl border border-[#EFECE6] space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative group shrink-0">
                      <img
                        src={currentUser.avatar_url}
                        alt={currentUser.display_name}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover ring-2 ring-[#C5A880]"
                      />
                      <button
                        type="button"
                        disabled={isUploadingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#1A1818] hover:bg-[#B8860B] text-white flex items-center justify-center shadow-md cursor-pointer transition-colors disabled:opacity-60"
                        title="Ganti Foto Profil"
                      >
                        {isUploadingAvatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-[#1A1818]">{currentUser.display_name}</h3>
                      <p className="text-xs text-[#524B46]">{currentUser.email}</p>
                      <span className="text-[11px] font-bold px-3 py-0.5 rounded-full bg-[#E8E2D5] text-[#1A1818] inline-block mt-1">
                        Peran: {currentUser.role === 'admin' || currentUser.role === 'super_admin' ? 'Administrator' : (currentUser.is_seller ? 'Penjual & Pembeli' : 'Pembeli')}
                      </span>
                    </div>
                  </div>

                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="px-4 py-2 rounded-full bg-[#C5A880]/20 hover:bg-[#C5A880] text-[#1A1818] hover:text-white border border-[#C5A880]/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isUploadingAvatar ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengunggah Foto...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5" />
                          <span>Ganti Foto Profil</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {profileNotice && (
                  <div className={`p-3 rounded-xl text-xs font-medium border ${
                    profileNotice.type === 'success'
                      ? 'bg-[#C5A880]/15 border-[#C5A880]/30 text-[#B8860B]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}>
                    {profileNotice.text}
                  </div>
                )}

                <div className="space-y-3 pt-3 border-t border-[#EFECE6] text-xs">
                  <div>
                    <label className="block text-[#524B46] mb-1 font-semibold">Nama Tampilan:</label>
                    <input
                      type="text"
                      value={currentUser.display_name}
                      onChange={(e) => appStore.updateProfile({ display_name: e.target.value })}
                      className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[#524B46] mb-1 font-semibold">Universitas / Kampus:</label>
                    <input
                      type="text"
                      value={currentUser.university}
                      onChange={(e) => appStore.updateProfile({ university: e.target.value })}
                      className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[#524B46] mb-1 font-semibold">Fakultas / Jurusan:</label>
                    <input
                      type="text"
                      value={currentUser.faculty || ''}
                      onChange={(e) => appStore.updateProfile({ faculty: e.target.value })}
                      className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[#524B46] mb-1 font-semibold">Nomor WhatsApp:</label>
                    <input
                      type="tel"
                      value={currentUser.phone_number || ''}
                      onChange={(e) => appStore.updateProfile({ phone_number: e.target.value })}
                      className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                    />
                  </div>
                </div>

                <div className="bg-[#E8E2D5]/50 p-3.5 rounded-xl text-xs text-[#1A1818] font-medium border border-[#D8CEBE]">
                  ✓ Informasi profil dan foto Anda tersimpan aman dan hanya dibagikan secara relevan saat kesepakatan transaksi tercapai.
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#524B46]">Anda sedang berada di mode pengunjung.</p>
            )}
          </div>
        )}

      </main>

      {/* 3. Global Footer */}
      <Footer
        onNavigate={handleNavigate}
        onOpenHowItWorks={() => setShowHowItWorksModal(true)}
      />

      {/* 4. MODALS */}

      {/* Modal A: Detail Produk */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          currentUser={currentUser}
          onClose={() => setSelectedProduct(null)}
          onBuyNow={(prod) => {
            if (!currentUser) {
              handleOpenAuth('login');
              return;
            }
            setSelectedProduct(null);
            setCheckoutProduct({ product: prod });
          }}
          onMakeOffer={(prod) => {
            if (!currentUser) {
              handleOpenAuth('login');
              return;
            }
            setSelectedProduct(null);
            setOfferProduct(prod);
          }}
          onSelectRelated={(prod) => {
            setSelectedProduct(prod);
            appStore.incrementProductViews(prod.id);
          }}
          relatedProducts={products.filter(p => p.category === selectedProduct.category && p.id !== selectedProduct.id && p.status === 'available')}
          onOpenHowItWorks={() => {
            setSelectedProduct(null);
            setShowHowItWorksModal(true);
          }}
        />
      )}

      {/* Modal B: Checkout / Pembelian Langsung */}
      {checkoutProduct && (
        <CheckoutModal
          product={checkoutProduct.product}
          agreedPrice={checkoutProduct.agreedPrice}
          currentUser={currentUser}
          onClose={() => setCheckoutProduct(null)}
          onSuccess={(txId) => {
            setCheckoutProduct(null);
            handleNavigate('riwayat', txId);
          }}
          onOpenAuth={() => handleOpenAuth('login')}
        />
      )}

      {/* Modal C: Tawar Harga (Bidding) */}
      {offerProduct && (
        <OfferModal
          product={offerProduct}
          currentUser={currentUser}
          onClose={() => setOfferProduct(null)}
          onSuccess={() => {
            setOfferProduct(null);
            handleNavigate('tawaran-saya');
          }}
          onOpenAuth={() => handleOpenAuth('login')}
        />
      )}

      {/* Modal D: Jual / Edit Barang */}
      {showSellModal && (
        <ProductFormModal
          currentUser={currentUser}
          productToEdit={productToEdit}
          onClose={() => {
            setShowSellModal(false);
            setProductToEdit(undefined);
          }}
          onSuccess={(p) => {
            setShowSellModal(false);
            setProductToEdit(undefined);
            setSelectedProduct(p);
          }}
          onOpenAuth={() => handleOpenAuth('login')}
        />
      )}

      {/* Modal E: Cara Kerja (3 Metode Distribusi & Bidding) */}
      {showHowItWorksModal && (
        <HowItWorksModal
          onClose={() => setShowHowItWorksModal(false)}
          onExplore={() => handleNavigate('jelajahi')}
        />
      )}

      {/* Modal F: Masuk & Daftar Akun */}
      {showAuthModal.show && (
        <AuthModal
          initialMode={showAuthModal.mode}
          onClose={() => setShowAuthModal({ show: false, mode: 'login' })}
          onSuccess={(profile) => {
            const activeUser = profile || appStore.getCurrentUser();
            setCurrentUser(activeUser);
            setShowAuthModal({ show: false, mode: 'login' });
            if (activeUser?.role === 'admin' || activeUser?.role === 'super_admin') {
              handleNavigate('admin');
            }
          }}
        />
      )}

    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  ShieldAlert, Users, Package, ShoppingBag, 
  TrendingUp, Activity, DollarSign, Calendar, 
  Filter, Eye, Sliders, Truck, RefreshCw, AlertCircle, 
  BarChart3, CheckCircle2, XCircle, Store, Key, Phone, 
  MapPin, UserCheck, Search, Send, Clock, ChevronRight,
  ExternalLink, Sparkles, MessageSquare, AlertTriangle
} from 'lucide-react';
import { Profile, AnalyticsEvent, CommissionRule, DistributionSettings, Product, Transaction } from '../types';
import { appStore, formatRupiah, formatDateId } from '../lib/store';

interface DashboardAdminProps {
  currentUser: Profile;
  onNavigate: (view: string, param?: string) => void;
}

export const DashboardAdmin: React.FC<DashboardAdminProps> = ({
  currentUser,
  onNavigate,
}) => {
  const [periodFilter, setPeriodFilter] = useState<'today' | '7days' | '30days' | 'all'>('7days');
  const [adminTab, setAdminTab] = useState<'overview' | 'traffic' | 'loket_sc' | 'kurir_kampus' | 'products' | 'commission' | 'distribution'>('overview');

  const [products, setProducts] = useState<Product[]>(appStore.getProducts());
  const [transactions, setTransactions] = useState<Transaction[]>(appStore.getTransactions());
  const [profiles, setProfiles] = useState<Profile[]>(appStore.getProfiles());

  // Search & filter states for Loket SC tab
  const [pickupSearchQuery, setPickupSearchQuery] = useState('');
  const [pickupStatusFilter, setPickupStatusFilter] = useState<string>('all');
  const [pickupCodeInputMap, setPickupCodeInputMap] = useState<Record<string, string>>({});
  const [pickupErrorMap, setPickupErrorMap] = useState<Record<string, string>>({});
  const [pickupSuccessMap, setPickupSuccessMap] = useState<Record<string, string>>({});

  // Search & filter states for Kurir Kampus tab
  const [deliverySearchQuery, setDeliverySearchQuery] = useState('');
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState<string>('all');
  const [courierInputMap, setCourierInputMap] = useState<Record<string, string>>({});
  const [courierNotesMap, setCourierNotesMap] = useState<Record<string, string>>({});
  const [deliverySuccessMap, setDeliverySuccessMap] = useState<Record<string, string>>({});

  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const unsubscribe = appStore.subscribe(() => {
      setProducts(appStore.getProducts());
      setTransactions(appStore.getTransactions());
      setProfiles(appStore.getProfiles());
    });
    return unsubscribe;
  }, []);

  const analyticsEvents = appStore.getAnalyticsEvents();
  const commissionRules = appStore.getCommissionRules();
  const distSettings = appStore.getDistributionSettings();

  // Helper map to quickly lookup user profiles for detailed phone/faculty info
  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    profiles.forEach(p => map.set(p.id, p));
    return map;
  }, [profiles]);

  // Filter analytics by period
  const filteredEvents = useMemo(() => {
    const now = new Date();
    return analyticsEvents.filter(e => {
      if (periodFilter === 'all') return true;
      const eventDate = new Date(e.created_at);
      const diffHours = (now.getTime() - eventDate.getTime()) / (1000 * 3600);
      if (periodFilter === 'today') return diffHours <= 24;
      if (periodFilter === '7days') return diffHours <= 24 * 7;
      if (periodFilter === '30days') return diffHours <= 24 * 30;
      return true;
    });
  }, [analyticsEvents, periodFilter]);

  // Derived KPI Stats
  const pageViews = filteredEvents.filter(e => e.event_type === 'page_view').length;
  const uniqueSessions = new Set(filteredEvents.map(e => e.session_id)).size;
  const totalVisitors = Math.max(uniqueSessions, 1);

  const totalRegisteredUsers = profiles.length;
  const totalSellers = profiles.filter(p => p.is_seller).length;
  const totalBuyers = profiles.filter(p => !p.is_seller).length;

  const totalProducts = products.length;
  const availableProducts = products.filter(p => p.status === 'available').length;

  const totalTransactions = transactions.length;
  const completedTransactions = transactions.filter(t => t.status === 'completed');
  const completedGMV = completedTransactions.reduce((acc, t) => acc + t.agreed_price, 0);
  const recordedCommissions = completedTransactions.reduce((acc, t) => acc + t.commission_snapshot, 0);

  // Distribution method transactions
  const pickupTransactions = useMemo(() => {
    return transactions.filter(t => t.distribution_method === 'pickup');
  }, [transactions]);

  const deliveryTransactions = useMemo(() => {
    return transactions.filter(t => t.distribution_method === 'delivery');
  }, [transactions]);

  const codTransactions = useMemo(() => {
    return transactions.filter(t => t.distribution_method === 'cod');
  }, [transactions]);

  const activePickupCount = pickupTransactions.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;
  const activeDeliveryCount = deliveryTransactions.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;

  // Category counts
  const categoryCounts: Record<string, number> = {};
  products.forEach(p => {
    categoryCounts[p.category_name] = (categoryCounts[p.category_name] || 0) + 1;
  });

  // Filtering for Loket SC tab
  const filteredPickupList = useMemo(() => {
    return pickupTransactions.filter(tx => {
      if (pickupStatusFilter !== 'all' && tx.status !== pickupStatusFilter) return false;
      if (!pickupSearchQuery.trim()) return true;
      const query = pickupSearchQuery.toLowerCase().trim();
      const code = (tx.delivery?.pickup_code || '').toLowerCase();
      const prodName = tx.product_name.toLowerCase();
      const buyerName = tx.buyer_name.toLowerCase();
      const sellerName = tx.seller_name.toLowerCase();
      const id = tx.id.toLowerCase();
      return code.includes(query) || prodName.includes(query) || buyerName.includes(query) || sellerName.includes(query) || id.includes(query);
    });
  }, [pickupTransactions, pickupSearchQuery, pickupStatusFilter]);

  // Filtering for Kurir Kampus tab
  const filteredDeliveryList = useMemo(() => {
    return deliveryTransactions.filter(tx => {
      if (deliveryStatusFilter !== 'all' && tx.status !== deliveryStatusFilter) return false;
      if (!deliverySearchQuery.trim()) return true;
      const query = deliverySearchQuery.toLowerCase().trim();
      const prodName = tx.product_name.toLowerCase();
      const buyerName = tx.buyer_name.toLowerCase();
      const sellerName = tx.seller_name.toLowerCase();
      const addr = (tx.delivery?.destination_address || '').toLowerCase();
      const courier = (tx.delivery?.courier_name || '').toLowerCase();
      return prodName.includes(query) || buyerName.includes(query) || sellerName.includes(query) || addr.includes(query) || courier.includes(query);
    });
  }, [deliveryTransactions, deliverySearchQuery, deliveryStatusFilter]);

  // Handle receiving item from seller at Loket SC
  const handleReceiveFromSellerAtLoket = async (txId: string) => {
    setIsProcessing(true);
    setPickupErrorMap(prev => ({ ...prev, [txId]: '' }));
    setPickupSuccessMap(prev => ({ ...prev, [txId]: '' }));
    try {
      await appStore.verifyPickupHandover(txId, 'receive_from_seller');
      setPickupSuccessMap(prev => ({ ...prev, [txId]: 'Barang berhasil diterima dari Penjual! Status sekarang Siap Diambil Pembeli di Loket SC.' }));
    } catch (err: any) {
      setPickupErrorMap(prev => ({ ...prev, [txId]: err.message || 'Gagal memproses penerimaan barang.' }));
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle verifying pickup code & handing over to buyer
  const handleVerifyAndHandoverToBuyer = async (txId: string) => {
    const inputCode = pickupCodeInputMap[txId] || '';
    if (!inputCode.trim()) {
      setPickupErrorMap(prev => ({ ...prev, [txId]: 'Harap masukkan Kode Unik Pengambilan dari Pembeli!' }));
      return;
    }
    setIsProcessing(true);
    setPickupErrorMap(prev => ({ ...prev, [txId]: '' }));
    setPickupSuccessMap(prev => ({ ...prev, [txId]: '' }));
    try {
      await appStore.verifyPickupHandover(txId, 'deliver_to_buyer', inputCode);
      setPickupSuccessMap(prev => ({ ...prev, [txId]: 'Verifikasi Kode Sukses! Barang telah diserahkan ke Pembeli dan Transaksi Selesai.' }));
    } catch (err: any) {
      setPickupErrorMap(prev => ({ ...prev, [txId]: err.message || 'Gagal memverifikasi kode pengambilan.' }));
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle assigning courier
  const handleAssignCourier = async (txId: string) => {
    const courierName = courierInputMap[txId] || '';
    const notes = courierNotesMap[txId] || '';
    if (!courierName.trim()) {
      setDeliverySuccessMap(prev => ({ ...prev, [txId]: '' }));
      alert('Harap isi nama Kurir Kampus!');
      return;
    }
    setIsProcessing(true);
    try {
      await appStore.assignDeliveryCourier(txId, courierName, notes);
      setDeliverySuccessMap(prev => ({ ...prev, [txId]: `Kurir "${courierName}" berhasil ditugaskan!` }));
    } catch (err: any) {
      alert(err.message || 'Gagal mengatribusikan kurir.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Helper for WhatsApp URL
  const getWhatsAppLink = (phone?: string, name?: string, text?: string) => {
    if (!phone) return '#';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const formatted = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    const defaultText = encodeURIComponent(text || `Halo ${name || 'Mahasiswa'}, kami dari Admin Hub Second Campus.`);
    return `https://wa.me/${formatted}?text=${defaultText}`;
  };

  return (
    <div className="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-8">
      
      {/* Top Banner - Deep Espresso & Gold */}
      <div className="bg-[#1A1818] text-[#FAF6F0] p-6 sm:p-8 rounded-3xl shadow-md border border-[#C5A880]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#C5A880] text-[#1A1818] text-xs font-bold mb-2 shadow-2xs">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Hak Akses: Administrator Operasional Second Campus</span>
          </div>
          <h1 className="font-['Inter_Tight'] font-extrabold text-3xl tracking-tight text-[#FAF6F0]">
            Pusat Kendali & Operasional Kampus
          </h1>
          <p className="text-xs text-[#FAF6F0]/80 mt-1">
            Pantau aktivitas pengunjung, operasikan Loket Hub SC, kelola penugasan Kurir Kampus, dan kelola aturan komisi.
          </p>
        </div>

        {/* Filter Periode */}
        <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 shrink-0 text-xs">
          <Calendar className="w-4 h-4 ml-2 text-[#D4AF37]" />
          <span className="font-medium mr-1 text-[#FAF6F0]">Periode:</span>
          {(['today', '7days', '30days', 'all'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriodFilter(p)}
              className={`px-3 py-1 rounded-xl font-bold transition-colors cursor-pointer ${
                periodFilter === p ? 'bg-[#C5A880] text-[#1A1818] shadow-2xs' : 'hover:bg-white/10 text-[#FAF6F0]'
              }`}
            >
              {p === 'today' ? 'Hari Ini' : p === '7days' ? '7 Hari' : p === '30days' ? '30 Hari' : 'Semua'}
            </button>
          ))}
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-2 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setAdminTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            adminTab === 'overview' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Ringkasan Statistik</span>
        </button>

        {/* LOKET HUB SC TAB */}
        <button
          onClick={() => setAdminTab('loket_sc')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            adminTab === 'loket_sc' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <Store className="w-3.5 h-3.5 text-[#B8860B]" />
          <span>Loket Hub SC (Pickup)</span>
          {activePickupCount > 0 && (
            <span className="bg-[#C5A880] text-[#1A1818] px-2 py-0.5 rounded-full text-[10px] font-extrabold">
              {activePickupCount}
            </span>
          )}
        </button>

        {/* KURIR KAMPUS TAB */}
        <button
          onClick={() => setAdminTab('kurir_kampus')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            adminTab === 'kurir_kampus' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <Truck className="w-3.5 h-3.5 text-[#B8860B]" />
          <span>Kurir Kampus (Delivery)</span>
          {activeDeliveryCount > 0 && (
            <span className="bg-[#C5A880] text-[#1A1818] px-2 py-0.5 rounded-full text-[10px] font-extrabold">
              {activeDeliveryCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setAdminTab('traffic')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            adminTab === 'traffic' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Traffic Log ({filteredEvents.length})</span>
        </button>

        <button
          onClick={() => setAdminTab('products')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            adminTab === 'products' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Moderasi Produk ({products.length})</span>
        </button>

        <button
          onClick={() => setAdminTab('commission')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            adminTab === 'commission' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" />
          <span>Aturan Komisi</span>
        </button>

        <button
          onClick={() => setAdminTab('distribution')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            adminTab === 'distribution' ? 'bg-[#1A1818] text-[#D4AF37] shadow-2xs' : 'text-[#524B46] hover:bg-[#E8E2D5]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Pengaturan Hub</span>
        </button>
      </div>

      {/* Tab 1: Overview KPIs & Visual Graphs */}
      {adminTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-[#EFECE6] shadow-2xs">
              <span className="text-xs text-[#524B46] font-semibold">Total Tampilan (Page Views)</span>
              <p className="text-2xl font-bold text-[#1A1818] mt-1">{pageViews}</p>
              <p className="text-[10px] text-[#524B46] mt-1">{totalVisitors} sesi anonim terdata</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#EFECE6] shadow-2xs">
              <span className="text-xs text-[#524B46] font-semibold">Pengguna Terdaftar</span>
              <p className="text-2xl font-bold text-[#B8860B] mt-1">{totalRegisteredUsers}</p>
              <p className="text-[10px] text-[#524B46] mt-1">{totalSellers} Penjual · {totalBuyers} Pembeli</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#EFECE6] shadow-2xs">
              <span className="text-xs text-[#524B46] font-semibold">Barang di Marketplace</span>
              <p className="text-2xl font-bold text-[#1A1818] mt-1">{totalProducts}</p>
              <p className="text-[10px] text-[#524B46] mt-1">{availableProducts} barang siap dibeli</p>
            </div>

            <div className="bg-[#E8E2D5]/60 border border-[#D8CEBE] p-4 rounded-2xl shadow-2xs">
              <span className="text-xs font-bold text-[#1A1818]">Total Komisi Platform</span>
              <p className="text-2xl font-extrabold text-[#B8860B] mt-1">{formatRupiah(recordedCommissions)}</p>
              <p className="text-[10px] text-[#1A1818] mt-1">GMV Selesai: {formatRupiah(completedGMV)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-3xl border border-[#EFECE6] shadow-2xs space-y-4">
              <h3 className="font-bold text-sm text-[#1A1818] flex items-center justify-between">
                <span>Distribusi Penyerahan yang Dipilih Mahasiswa</span>
                <span className="text-xs text-[#524B46]">{totalTransactions} Total</span>
              </h3>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1 font-semibold text-[#1A1818]">
                    <span>1. COD Kampus Langsung</span>
                    <span className="font-bold">{codTransactions.length} ({totalTransactions > 0 ? Math.round((codTransactions.length / totalTransactions) * 100) : 0}%)</span>
                  </div>
                  <div className="w-full bg-[#FAF6F0] rounded-full h-2.5 overflow-hidden border border-[#EFECE6]">
                    <div 
                      className="bg-[#1A1818] h-2.5 rounded-full" 
                      style={{ width: `${totalTransactions > 0 ? (codTransactions.length / totalTransactions) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1 font-semibold text-[#1A1818]">
                    <span>2. Pengambilan Point SC (Hub Kampus)</span>
                    <span className="font-bold">{pickupTransactions.length} ({totalTransactions > 0 ? Math.round((pickupTransactions.length / totalTransactions) * 100) : 0}%)</span>
                  </div>
                  <div className="w-full bg-[#FAF6F0] rounded-full h-2.5 overflow-hidden border border-[#EFECE6]">
                    <div 
                      className="bg-[#C5A880] h-2.5 rounded-full" 
                      style={{ width: `${totalTransactions > 0 ? (pickupTransactions.length / totalTransactions) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1 font-semibold text-[#1A1818]">
                    <span>3. Pengantaran Delivery (Kurir Kampus)</span>
                    <span className="font-bold">{deliveryTransactions.length} ({totalTransactions > 0 ? Math.round((deliveryTransactions.length / totalTransactions) * 100) : 0}%)</span>
                  </div>
                  <div className="w-full bg-[#FAF6F0] rounded-full h-2.5 overflow-hidden border border-[#EFECE6]">
                    <div 
                      className="bg-[#B8860B] h-2.5 rounded-full" 
                      style={{ width: `${totalTransactions > 0 ? (deliveryTransactions.length / totalTransactions) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-[#FAF6F0] p-3 rounded-xl text-[11px] text-[#524B46] border border-[#EFECE6]">
                ✓ Operasional Loket Hub SC dan Kurir Kampus dapat dikelola secara rinci melalui tab navigasi di atas.
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-[#EFECE6] shadow-2xs space-y-4">
              <h3 className="font-bold text-sm text-[#1A1818] flex items-center justify-between">
                <span>Kategori Barang Paling Banyak Terdaftar</span>
                <span className="text-xs text-[#524B46]">{totalProducts} Barang</span>
              </h3>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {Object.entries(categoryCounts).map(([catName, count]) => (
                  <div key={catName} className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#FAF6F0] border border-[#EFECE6]">
                    <span className="font-bold text-[#1A1818]">{catName}</span>
                    <span className="bg-[#C5A880] text-[#1A1818] font-bold px-2 py-0.5 rounded-full text-[11px]">
                      {count} produk
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Operasional Loket Hub SC (Pickup) */}
      {adminTab === 'loket_sc' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EFECE6]">
              <div>
                <h2 className="font-bold text-lg text-[#1A1818] flex items-center gap-2">
                  <Store className="w-5 h-5 text-[#B8860B]" />
                  <span>Operasional Loket Hub SC (Penitipan & Pengambilan Barang)</span>
                </h2>
                <p className="text-xs text-[#524B46] mt-0.5">
                  Layanan Loket SC: Kelola penerimaan barang dari Penjual dan verifikasi Kode Unik Pengambilan (<code>pickup_code</code>) saat Pembeli mengambil barang.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#E8E2D5] text-[#1A1818]">
                  {activePickupCount} Barang Menunggu / Siap di Loket
                </span>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Cari Kode Pickup (mis: SC-PICK-4821), nama barang, penjual, atau pembeli..."
                  value={pickupSearchQuery}
                  onChange={(e) => setPickupSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs focus:ring-2 focus:ring-[#C5A880] outline-none"
                />
              </div>

              <select
                value={pickupStatusFilter}
                onChange={(e) => setPickupStatusFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs font-bold text-[#1A1818] outline-none w-full sm:w-auto"
              >
                <option value="all">Semua Status Pickup</option>
                <option value="awaiting_seller_handover">Menunggu Penjual Nitip ke Loket</option>
                <option value="ready_for_pickup">Siap Diambil di Loket (Di Loket SC)</option>
                <option value="completed">Sudah Diambil (Selesai)</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>

            {/* List of Pickup Items */}
            {filteredPickupList.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF6F0] rounded-2xl border border-dashed border-[#EFECE6] text-xs text-[#524B46]">
                Tidak ada data transaksi pickup yang sesuai dengan filter pencarian.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPickupList.map((tx) => {
                  const buyerProf = profileMap.get(tx.buyer_id);
                  const sellerProf = profileMap.get(tx.seller_id);
                  const pickupCode = tx.delivery?.pickup_code || 'SC-PICK-????';
                  const isAwaitingSeller = tx.status === 'awaiting_seller_handover' || tx.status === 'pending_confirmation';
                  const isReadyForPickup = tx.status === 'ready_for_pickup';
                  const isCompleted = tx.status === 'completed';

                  return (
                    <div 
                      key={tx.id}
                      className={`p-5 rounded-3xl border transition-all ${
                        isReadyForPickup 
                          ? 'bg-[#E8E2D5]/30 border-[#C5A880] shadow-2xs' 
                          : isAwaitingSeller 
                          ? 'bg-amber-50/50 border-amber-200' 
                          : 'bg-white border-[#EFECE6]'
                      }`}
                    >
                      {/* Top Bar: Unique Pickup Code Banner & Status */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
                        <div className="flex items-center gap-3">
                          <div className="bg-[#1A1818] text-[#D4AF37] px-3.5 py-1.5 rounded-2xl text-xs font-mono font-bold flex items-center gap-2 shadow-2xs">
                            <Key className="w-3.5 h-3.5 text-[#C5A880]" />
                            <span>KODE PICKUP:</span>
                            <span className="text-sm font-extrabold text-[#D4AF37] tracking-wider">{pickupCode}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 bg-[#FAF6F0] px-2 py-0.5 rounded border border-[#EFECE6]">
                            ID Tx: {tx.id}
                          </span>
                        </div>

                        <div>
                          {isAwaitingSeller && (
                            <span className="bg-amber-100 text-amber-900 px-3 py-1 rounded-full text-xs font-bold">
                              ⏳ Menunggu Penjual Menitipkan Barang
                            </span>
                          )}
                          {isReadyForPickup && (
                            <span className="bg-[#C5A880] text-[#1A1818] px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Barang Sudah Ada di Loket Hub SC (Siap Ambil)
                            </span>
                          )}
                          {isCompleted && (
                            <span className="bg-[#E8E2D5] text-[#1A1818] px-3 py-1 rounded-full text-xs font-bold">
                              ✓ Telah Diambil & Selesai
                            </span>
                          )}
                          {tx.status === 'cancelled' && (
                            <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-semibold">
                              Dibatalkan
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Main Grid: Item Info, Seller Info, Buyer Info */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4 text-xs">
                        {/* Column 1: Barang */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-2">
                          <span className="text-[10px] font-bold text-[#B8860B] uppercase tracking-wider block">
                            📦 Detail Barang Preloved
                          </span>
                          <div className="flex items-center gap-3">
                            <img src={tx.product_image} alt={tx.product_name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                            <div className="truncate">
                              <p className="font-bold text-[#1A1818] truncate">{tx.product_name}</p>
                              <p className="text-[#B8860B] font-extrabold text-sm">{formatRupiah(tx.agreed_price)}</p>
                              <p className="text-[10px] text-[#524B46]">Net Penjual: {formatRupiah(tx.seller_net_earnings)}</p>
                            </div>
                          </div>
                        </div>

                        {/* Column 2: Penjual (Yang Menitipkan) */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-1.5">
                          <span className="text-[10px] font-bold text-[#1A1818] uppercase tracking-wider block">
                            👤 Penjual (Yang Menitipkan)
                          </span>
                          <p className="font-bold text-[#1A1818]">{tx.seller_name}</p>
                          <p className="text-[11px] text-[#524B46]">{sellerProf?.faculty || 'Fakultas Mahasiswa'} · {sellerProf?.university || 'UI'}</p>
                          <div className="pt-1 flex items-center justify-between">
                            <span className="text-[10px] text-[#524B46]">No. HP: {sellerProf?.phone_number || '0812xxxxxx'}</span>
                            <a
                              href={getWhatsAppLink(sellerProf?.phone_number, tx.seller_name, `Halo ${tx.seller_name}, dari Admin Loket SC. Mengenai penitipan barang "${tx.product_name}" (Kode: ${pickupCode}).`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-[#E8E2D5] hover:bg-[#D8CEBE] text-[#1A1818] font-bold rounded-lg text-[10px] flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#B8860B]" />
                              <span>Hubungi WA</span>
                            </a>
                          </div>
                        </div>

                        {/* Column 3: Pembeli (Yang Mengambil) */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-1.5">
                          <span className="text-[10px] font-bold text-[#1A1818] uppercase tracking-wider block">
                            🎓 Pembeli (Yang Mengambil)
                          </span>
                          <p className="font-bold text-[#1A1818]">{tx.buyer_name}</p>
                          <p className="text-[11px] text-[#524B46]">{buyerProf?.faculty || 'Fakultas Mahasiswa'} · {buyerProf?.university || 'UI'}</p>
                          <div className="pt-1 flex items-center justify-between">
                            <span className="text-[10px] text-[#524B46]">No. HP: {buyerProf?.phone_number || '0812xxxxxx'}</span>
                            <a
                              href={getWhatsAppLink(buyerProf?.phone_number, tx.buyer_name, `Halo ${tx.buyer_name}, dari Admin Loket SC. Mengenai pengambilan barang "${tx.product_name}" (Kode: ${pickupCode}).`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-[#E8E2D5] hover:bg-[#D8CEBE] text-[#1A1818] font-bold rounded-lg text-[10px] flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#B8860B]" />
                              <span>Hubungi WA</span>
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Action Controls per Status */}
                      {isAwaitingSeller && (
                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                            <span className="text-amber-950 font-medium">
                              Penjual (<strong>{tx.seller_name}</strong>) akan mengantarkan barang fisik ke Loket Hub SC.
                            </span>
                          </div>
                          <button
                            disabled={isProcessing}
                            onClick={() => handleReceiveFromSellerAtLoket(tx.id)}
                            className="w-full sm:w-auto px-5 py-2.5 bg-[#C5A880] hover:bg-[#B8860B] hover:text-white disabled:bg-slate-400 text-[#1A1818] font-bold rounded-xl shadow-2xs cursor-pointer flex items-center justify-center gap-2 shrink-0 transition-all"
                          >
                            <UserCheck className="w-4 h-4" />
                            <span>Terima Titipan Barang dari Penjual</span>
                          </button>
                        </div>
                      )}

                      {isReadyForPickup && (
                        <div className="bg-[#E8E2D5]/40 border-2 border-[#C5A880] p-4 rounded-2xl space-y-3">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div>
                              <p className="font-bold text-[#1A1818] text-xs flex items-center gap-1.5">
                                <Key className="w-4 h-4 text-[#B8860B]" />
                                Verifikasi Pengambilan Barang oleh Pembeli ({tx.buyer_name})
                              </p>
                              <p className="text-[11px] text-[#524B46] mt-0.5">
                                Minta Pembeli menunjukkan Kode Pengambilan Resmi dari layarnya.
                              </p>
                            </div>

                            {/* Verification Form */}
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder={`Masukkan Kode (${pickupCode})`}
                                value={pickupCodeInputMap[tx.id] || ''}
                                onChange={(e) => setPickupCodeInputMap({ ...pickupCodeInputMap, [tx.id]: e.target.value })}
                                className="px-3 py-2 bg-white border border-[#EFECE6] rounded-xl font-mono text-xs font-bold uppercase w-44 outline-none focus:ring-2 focus:ring-[#C5A880]"
                              />
                              <button
                                type="button"
                                onClick={() => setPickupCodeInputMap({ ...pickupCodeInputMap, [tx.id]: pickupCode })}
                                className="px-2.5 py-2 bg-[#FAF6F0] hover:bg-[#E8E2D5] text-[#1A1818] font-bold text-[10px] rounded-xl cursor-pointer"
                                title="Isi otomatis untuk pengujian"
                              >
                                Quick Fill
                              </button>
                              <button
                                disabled={isProcessing}
                                onClick={() => handleVerifyAndHandoverToBuyer(tx.id)}
                                className="px-4 py-2 bg-[#C5A880] hover:bg-[#B8860B] hover:text-white disabled:bg-slate-400 text-[#1A1818] font-bold text-xs rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5 shrink-0"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Verifikasi & Serahkan</span>
                              </button>
                            </div>
                          </div>

                          {/* Error / Success Feedback */}
                          {pickupErrorMap[tx.id] && (
                            <div className="p-2.5 bg-red-100 text-red-800 text-xs rounded-xl font-medium flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              <span>{pickupErrorMap[tx.id]}</span>
                            </div>
                          )}
                          {pickupSuccessMap[tx.id] && (
                            <div className="p-2.5 bg-[#E8E2D5] text-[#1A1818] text-xs rounded-xl font-bold flex items-center gap-2 border border-[#D8CEBE]">
                              <CheckCircle2 className="w-4 h-4 text-[#B8860B] shrink-0" />
                              <span>{pickupSuccessMap[tx.id]}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Success Feedback for already completed */}
                      {isCompleted && (
                        <div className="p-3 bg-[#FAF6F0] text-[#1A1818] text-xs rounded-2xl flex items-center justify-between border border-[#EFECE6]">
                          <span className="font-bold flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-[#B8860B]" />
                            Barang telah diserahkan secara sah ke Pembeli ({tx.buyer_name}).
                          </span>
                          <span className="text-[10px] text-slate-400">Diperbarui {formatDateId(tx.updated_at)}</span>
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Operasional Kurir Kampus (Delivery) */}
      {adminTab === 'kurir_kampus' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EFECE6]">
              <div>
                <h2 className="font-bold text-lg text-[#1A1818] flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#B8860B]" />
                  <span>Manajemen Delivery & Kurir Kampus (Kos / Fakultas)</span>
                </h2>
                <p className="text-xs text-[#524B46] mt-0.5">
                  Layanan Delivery Kampus: Kelola penugasan kurir, periksa alamat lengkap kos penerima, jarak km, tarif ongkir, dan status pengantaran.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#E8E2D5] text-[#1A1818]">
                  {activeDeliveryCount} Pengantaran Aktif
                </span>
              </div>
            </div>

            {/* Search & Filter */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Cari alamat kos, nama pembeli, penjual, barang, atau nama kurir..."
                  value={deliverySearchQuery}
                  onChange={(e) => setDeliverySearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs focus:ring-2 focus:ring-[#C5A880] outline-none"
                />
              </div>

              <select
                value={deliveryStatusFilter}
                onChange={(e) => setDeliveryStatusFilter(e.target.value)}
                className="px-3.5 py-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl text-xs font-bold text-[#1A1818] outline-none w-full sm:w-auto"
              >
                <option value="all">Semua Status Delivery</option>
                <option value="awaiting_seller_handover">Menunggu Penjual Menyerahkan ke Kurir</option>
                <option value="out_for_delivery">Sedang Diantar Kurir Kampus</option>
                <option value="delivered">Tiba di Alamat</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>

            {/* List of Delivery Items */}
            {filteredDeliveryList.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF6F0] rounded-2xl border border-dashed border-[#EFECE6] text-xs text-[#524B46]">
                Tidak ada data pengiriman delivery yang sesuai dengan filter pencarian.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredDeliveryList.map((tx) => {
                  const buyerProf = profileMap.get(tx.buyer_id);
                  const sellerProf = profileMap.get(tx.seller_id);
                  const distanceKm = tx.delivery?.calculated_distance_km || 2.0;
                  const fee = tx.delivery?.distribution_fee || 0;
                  const courierName = tx.delivery?.courier_name || 'Belum Ditugaskan';

                  const isAwaiting = tx.status === 'awaiting_seller_handover' || tx.status === 'pending_confirmation';
                  const isInTransit = tx.status === 'out_for_delivery';
                  const isDelivered = tx.status === 'delivered';
                  const isCompleted = tx.status === 'completed';

                  return (
                    <div 
                      key={tx.id}
                      className={`p-5 rounded-3xl border transition-all ${
                        isInTransit 
                          ? 'bg-[#E8E2D5]/40 border-[#C5A880] shadow-2xs' 
                          : isAwaiting 
                          ? 'bg-amber-50/50 border-amber-200' 
                          : 'bg-white border-[#EFECE6]'
                      }`}
                    >
                      {/* Top Bar */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFECE6]">
                        <div className="flex items-center gap-3">
                          <span className="bg-[#1A1818] text-[#D4AF37] px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-[#C5A880]" />
                            <span>DELIVERY KAMPUS</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 bg-[#FAF6F0] px-2 py-0.5 rounded border border-[#EFECE6]">
                            ID Tx: {tx.id}
                          </span>
                        </div>

                        <div>
                          {isAwaiting && (
                            <span className="bg-amber-100 text-amber-900 px-3 py-1 rounded-full text-xs font-bold">
                              ⏳ Menunggu Penjual Menyerahkan ke Kurir
                            </span>
                          )}
                          {isInTransit && (
                            <span className="bg-[#C5A880] text-[#1A1818] px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                              🛵 Kurir Sedang Mengantar ke Alamat
                            </span>
                          )}
                          {isDelivered && (
                            <span className="bg-[#E8E2D5] text-[#1A1818] px-3 py-1 rounded-full text-xs font-bold">
                              📍 Paket Telah Tiba di Alamat Tujuan
                            </span>
                          )}
                          {isCompleted && (
                            <span className="bg-[#1A1818] text-white px-3 py-1 rounded-full text-xs font-bold">
                              ✓ Transaksi Selesai
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Info Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4 text-xs">
                        
                        {/* Col 1: Barang & Biaya */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-2">
                          <span className="text-[10px] font-bold text-[#B8860B] uppercase tracking-wider block">
                            📦 Barang & Tarif Pengiriman
                          </span>
                          <div className="flex items-center gap-3">
                            <img src={tx.product_image} alt={tx.product_name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                            <div className="truncate">
                              <p className="font-bold text-[#1A1818] truncate">{tx.product_name}</p>
                              <p className="text-[#B8860B] font-extrabold">{formatRupiah(tx.agreed_price)}</p>
                              <div className="flex items-center gap-2 mt-1 text-[11px]">
                                <span className="bg-[#FAF6F0] text-[#1A1818] px-2 py-0.5 rounded font-mono border border-[#EFECE6]">
                                  Jarak: {distanceKm} km
                                </span>
                                <span className={`font-bold px-2 py-0.5 rounded ${fee === 0 ? 'bg-[#E8E2D5] text-[#1A1818]' : 'bg-amber-100 text-amber-900'}`}>
                                  Ongkir: {fee === 0 ? 'Gratis' : formatRupiah(fee)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Col 2: Penjual (Lokasi Jemput) */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-1.5">
                          <span className="text-[10px] font-bold text-[#1A1818] uppercase tracking-wider block">
                            🚩 Penjual (Lokasi Penjemputan)
                          </span>
                          <p className="font-bold text-[#1A1818]">{tx.seller_name}</p>
                          <p className="text-[11px] text-[#524B46]">{sellerProf?.faculty || 'Fakultas'} · {sellerProf?.university || 'UI'}</p>
                          <div className="pt-1 flex items-center justify-between">
                            <span className="text-[10px] text-[#524B46]">HP: {sellerProf?.phone_number || '0812xxxxxx'}</span>
                            <a
                              href={getWhatsAppLink(sellerProf?.phone_number, tx.seller_name, `Halo ${tx.seller_name}, dari Kurir/Admin Second Campus. Menjemput paket "${tx.product_name}".`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-[#E8E2D5] hover:bg-[#D8CEBE] text-[#1A1818] font-bold rounded-lg text-[10px] flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#B8860B]" />
                              <span>Hubungi WA</span>
                            </a>
                          </div>
                        </div>

                        {/* Col 3: Pembeli & Alamat Tujuan */}
                        <div className="bg-white p-3.5 rounded-2xl border border-[#EFECE6] space-y-1.5">
                          <span className="text-[10px] font-bold text-[#1A1818] uppercase tracking-wider block flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#B8860B]" />
                            <span>Tujuan Pengantaran (Pembeli)</span>
                          </span>
                          <p className="font-bold text-[#1A1818]">{tx.buyer_name}</p>
                          <p className="text-[11px] font-semibold text-[#1A1818] bg-[#FAF6F0] p-2 rounded-xl border border-[#EFECE6]">
                            {tx.delivery?.destination_address || 'Kamar Kos Mahasiswa'}
                          </p>
                          <div className="pt-1 flex items-center justify-between">
                            <span className="text-[10px] text-[#524B46]">HP: {buyerProf?.phone_number || '0812xxxxxx'}</span>
                            <a
                              href={getWhatsAppLink(buyerProf?.phone_number, tx.buyer_name, `Halo ${tx.buyer_name}, Kurir Second Campus sedang mengantarkan paket "${tx.product_name}" ke alamat Anda.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-[#E8E2D5] hover:bg-[#D8CEBE] text-[#1A1818] font-bold rounded-lg text-[10px] flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-[#B8860B]" />
                              <span>Hubungi WA</span>
                            </a>
                          </div>
                        </div>

                      </div>

                      {/* Penugasan Kurir Box */}
                      <div className="bg-[#FAF6F0] p-4 rounded-2xl border border-[#EFECE6] space-y-3 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-[#B8860B]" />
                            <div>
                              <span className="font-bold text-[#1A1818]">Kurir Ditugaskan: </span>
                              <span className="font-extrabold text-[#1A1818] bg-[#C5A880] px-2.5 py-0.5 rounded text-xs">
                                {courierName}
                              </span>
                            </div>
                          </div>

                          {/* Form Tetapkan / Ubah Kurir */}
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Nama Kurir Kampus (mis: Mas Bagas)"
                              value={courierInputMap[tx.id] !== undefined ? courierInputMap[tx.id] : (tx.delivery?.courier_name || '')}
                              onChange={(e) => setCourierInputMap({ ...courierInputMap, [tx.id]: e.target.value })}
                              className="px-3 py-1.5 bg-white border border-[#EFECE6] rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-[#C5A880] w-48"
                            />
                            <button
                              disabled={isProcessing}
                              onClick={() => handleAssignCourier(tx.id)}
                              className="px-3.5 py-1.5 bg-[#C5A880] hover:bg-[#B8860B] hover:text-white disabled:bg-slate-400 text-[#1A1818] font-bold rounded-xl text-xs shadow-2xs cursor-pointer"
                            >
                              Tetapkan Kurir
                            </button>
                          </div>
                        </div>

                        {/* Catatan Operasional Kurir */}
                        {tx.delivery?.courier_notes && (
                          <p className="text-[11px] text-[#524B46] bg-white p-2.5 rounded-xl border border-[#EFECE6]">
                            <strong>Catatan Kurir:</strong> {tx.delivery.courier_notes}
                          </p>
                        )}

                        {deliverySuccessMap[tx.id] && (
                          <div className="p-2 bg-[#E8E2D5] text-[#1A1818] text-xs rounded-xl font-bold border border-[#D8CEBE]">
                            ✓ {deliverySuccessMap[tx.id]}
                          </div>
                        )}
                      </div>

                      {/* Status Action Buttons */}
                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        {isAwaiting && (
                          <button
                            disabled={isProcessing}
                            onClick={async () => {
                              setIsProcessing(true);
                              try {
                                await appStore.updateTransactionStatus(
                                  tx.id, 
                                  'out_for_delivery', 
                                  `Kurir Kampus (${courierName}) telah menjemput paket dari penjual dan mulai mengantar.`
                                );
                              } catch (err: any) {
                                alert(err.message);
                              } finally {
                                setIsProcessing(false);
                              }
                            }}
                            className="px-4 py-2 bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] font-bold text-xs rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5"
                          >
                            <Truck className="w-4 h-4" />
                            <span>Jemput Paket dari Penjual & Mulai Pengantaran</span>
                          </button>
                        )}

                        {isInTransit && (
                          <button
                            disabled={isProcessing}
                            onClick={async () => {
                              setIsProcessing(true);
                              try {
                                await appStore.updateTransactionStatus(
                                  tx.id, 
                                  'completed', 
                                  `Kurir Kampus (${courierName}) menyerahkan paket langsung ke pembeli di alamat tujuan.`
                                );
                              } catch (err: any) {
                                alert(err.message);
                              } finally {
                                setIsProcessing(false);
                              }
                            }}
                            className="px-4 py-2 bg-[#1A1818] text-[#D4AF37] hover:bg-black font-bold text-xs rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#C5A880]" />
                            <span>Konfirmasi Paket Sampai ke Pembeli (Selesai)</span>
                          </button>
                        )}
                      </div>

                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </div>
      )}

      {/* Tab 4: Traffic Record Log */}
      {adminTab === 'traffic' && (
        <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
            <div>
              <h2 className="font-bold text-base text-[#1A1818] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#B8860B]" />
                <span>Traffic Record & Audit Event Pengunjung</span>
              </h2>
              <p className="text-xs text-[#524B46]">
                Pencatatan aktivitas nyata: Page Views, Product Views, Searches, Logins, dan Transaksi.
              </p>
            </div>
            <span className="text-xs font-mono bg-[#FAF6F0] px-2 py-1 rounded border border-[#EFECE6] text-[#1A1818]">
              {filteredEvents.length} Peristiwa
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#1A1818]">
              <thead className="bg-[#FAF6F0] text-[#524B46] font-semibold border-b border-[#EFECE6]">
                <tr>
                  <th className="py-2.5 px-3">Jenis Event</th>
                  <th className="py-2.5 px-3">Waktu (WIB)</th>
                  <th className="py-2.5 px-3">Session ID Anonim</th>
                  <th className="py-2.5 px-3">Halaman / Path</th>
                  <th className="py-2.5 px-3">User ID</th>
                  <th className="py-2.5 px-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] font-mono">
                {filteredEvents.slice(0, 30).map((evt) => (
                  <tr key={evt.id} className="hover:bg-[#FAF6F0]">
                    <td className="py-2 px-3 font-sans font-semibold">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                        evt.event_type === 'transaction_completed' ? 'bg-[#1A1818] text-[#D4AF37]' :
                        evt.event_type === 'transaction_created' ? 'bg-[#C5A880] text-[#1A1818]' :
                        evt.event_type === 'login_success' ? 'bg-[#E8E2D5] text-[#1A1818]' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {evt.event_type}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[11px] text-[#524B46]">{formatDateId(evt.created_at)}</td>
                    <td className="py-2 px-3 text-[10px] text-slate-500 truncate max-w-[120px]">{evt.session_id}</td>
                    <td className="py-2 px-3 text-[11px] font-sans text-[#1A1818]">{evt.path}</td>
                    <td className="py-2 px-3 text-[10px] text-slate-500">{evt.user_id || 'Tamu (Anon)'}</td>
                    <td className="py-2 px-3 text-[10px] text-slate-400 truncate max-w-[150px]">
                      {evt.metadata ? JSON.stringify(evt.metadata) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Moderasi Produk */}
      {adminTab === 'products' && (
        <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4">
          <h2 className="font-bold text-base text-[#1A1818]">Moderasi & Kontrol Katalog Barang</h2>
          
          <div className="divide-y divide-[#EFECE6]">
            {products.map((p) => (
              <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 truncate">
                  <img src={p.images[0]} alt={p.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-bold text-[#1A1818] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#524B46]">
                      Penjual: <strong>{p.seller_name}</strong> · Harga: {formatRupiah(p.original_price)} · {p.category_name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize ${
                    p.status === 'available' ? 'bg-[#E8E2D5] text-[#1A1818]' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {p.status}
                  </span>

                  {p.status === 'available' ? (
                    <button
                      onClick={() => appStore.setProductStatus(p.id, 'inactive')}
                      className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                    >
                      Nonaktifkan
                    </button>
                  ) : (
                    <button
                      onClick={() => appStore.setProductStatus(p.id, 'available')}
                      className="px-3 py-1 bg-[#C5A880] hover:bg-[#B8860B] hover:text-white text-[#1A1818] rounded-lg text-xs font-bold cursor-pointer transition-colors"
                    >
                      Aktifkan
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 6: Aturan Komisi */}
      {adminTab === 'commission' && (
        <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4">
          <div>
            <h2 className="font-bold text-base text-[#1A1818]">Konfigurasi Aturan Komisi Platform</h2>
            <p className="text-xs text-[#524B46] mt-0.5">
              Aturan rentang harga bertingkat (Tiered Fixed Fee) aktif di database.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {commissionRules.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#EFECE6] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-xs text-[#1A1818]">{r.id.toUpperCase()}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-[#C5A880] text-[#1A1818] rounded-full">
                    Aktif
                  </span>
                </div>
                <p className="text-xs font-bold text-[#B8860B]">{r.description}</p>
                <div className="text-xs text-[#524B46] space-y-0.5 pt-1 border-t border-[#EFECE6]">
                  <p>Batas Bawah: {formatRupiah(r.min_price)}</p>
                  <p>Batas Atas: {r.max_price ? formatRupiah(r.max_price) : 'Tanpa batas'}</p>
                  <p className="font-bold text-[#1A1818]">Nominal Komisi: {formatRupiah(r.fee_amount)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 7: Pengaturan Distribusi */}
      {adminTab === 'distribution' && (
        <div className="bg-white border border-[#EFECE6] rounded-3xl p-6 shadow-2xs space-y-4 max-w-2xl">
          <h2 className="font-bold text-base text-[#1A1818]">Titik Operasional & Kebijakan Tarif Jarak</h2>
          
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-[#1A1818] mb-1">Nama Lokasi Hub Operasional:</label>
              <input
                type="text"
                value={distSettings.operational_hub_name}
                onChange={(e) => appStore.updateDistributionSettings({ operational_hub_name: e.target.value })}
                className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-[#1A1818] mb-1">Alamat Titik Operasional:</label>
              <input
                type="text"
                value={distSettings.operational_address}
                onChange={(e) => appStore.updateDistributionSettings({ operational_address: e.target.value })}
                className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1A1818] mb-1">Batas Jarak Gratis (km):</label>
                <input
                  type="number"
                  step="0.5"
                  value={distSettings.free_distance_limit_km}
                  onChange={(e) => appStore.updateDistributionSettings({ free_distance_limit_km: parseFloat(e.target.value) })}
                  className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1A1818] mb-1">Tarif per km Setelah Batas (Rp):</label>
                <input
                  type="number"
                  step="500"
                  value={distSettings.fee_per_km_beyond_limit}
                  onChange={(e) => appStore.updateDistributionSettings({ fee_per_km_beyond_limit: parseInt(e.target.value) })}
                  className="w-full p-2.5 bg-[#FAF6F0] border border-[#EFECE6] rounded-xl font-medium"
                />
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

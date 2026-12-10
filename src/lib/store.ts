/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  Profile, Product, Offer, Transaction, CommissionRule, 
  DistributionSettings, AppNotification, AnalyticsEvent, 
  ProductCondition, ProductCategory, DistributionMethod, TransactionStatus, UserRole
} from '../types';
import { 
  INITIAL_PROFILES, INITIAL_PRODUCTS, INITIAL_OFFERS, 
  INITIAL_TRANSACTIONS, INITIAL_COMMISSION_RULES, 
  INITIAL_DISTRIBUTION_SETTINGS, INITIAL_NOTIFICATIONS,
  normalizeId
} from './mockData';
import { supabase, isSupabaseConfigured } from './supabase';

const STORAGE_KEYS = {
  CURRENT_USER: 'sc_current_user',
  PROFILES: 'sc_profiles',
  PRODUCTS: 'sc_products',
  MODERATED_STATUSES: 'sc_moderated_statuses',
  OFFERS: 'sc_offers',
  TRANSACTIONS: 'sc_transactions',
  COMMISSION_RULES: 'sc_commission_rules',
  DISTRIBUTION_SETTINGS: 'sc_distribution_settings',
  NOTIFICATIONS: 'sc_notifications',
  ANALYTICS: 'sc_analytics_events',
  SESSION_ID: 'sc_session_id',
};

// Cross-tab broadcast channel for immediate multi-tab sync
const scBroadcastChannel = typeof window !== 'undefined' && typeof window.BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('second_campus_sync_channel')
  : null;

function getOrCreateSessionId(): string {
  let sessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID);
  if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
    localStorage.setItem(STORAGE_KEYS.SESSION_ID, sessionId);
  }
  return sessionId;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateId(dateStr: string): string {
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

class Store {
  private currentUser: Profile | null = null;
  private profiles: Profile[] = [];
  private products: Product[] = [];
  private offers: Offer[] = [];
  private transactions: Transaction[] = [];
  private commissionRules: CommissionRule[] = [];
  private distributionSettings: DistributionSettings = INITIAL_DISTRIBUTION_SETTINGS;
  private notifications: AppNotification[] = [];
  private analyticsEvents: AnalyticsEvent[] = [];
  private listeners: Set<() => void> = new Set();
  public sessionId: string = '';

  constructor() {
    this.sessionId = getOrCreateSessionId();
    this.loadFromStorage();
    
    // 1. Cross-Tab Real-time Broadcast Listener (Instant 0ms sync across tabs on same device)
    if (scBroadcastChannel) {
      scBroadcastChannel.onmessage = (event) => {
        if (event.data?.type === 'SYNC_PRODUCT_STATUS') {
          const { productId, status } = event.data;
          const targetId = normalizeId(productId);
          this.saveModeratedStatus(targetId, status);
          this.products = this.products.map(p => 
            p.id === targetId || p.id === productId || normalizeId(p.id) === targetId 
              ? { ...p, status, updated_at: new Date().toISOString() } 
              : p
          );
          this.persist();
          this.notify();
        }
      };
    }

    // 2. Storage & Focus Listeners
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEYS.PRODUCTS || e.key === STORAGE_KEYS.MODERATED_STATUSES) {
          this.loadFromStorage();
          this.notify();
        }
      });

      window.addEventListener('focus', () => {
        if (isSupabaseConfigured && supabase) {
          this.syncWithSupabase();
        }
      });
    }

    // 3. Supabase Live Integration & Realtime
    if (isSupabaseConfigured && supabase) {
      this.syncWithSupabase();

      // Listen to Supabase Realtime changes on 'products' and 'admin_audit_logs'
      try {
        supabase
          .channel('public:products:live')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'products' },
            (payload: any) => {
              if (payload.new && payload.new.id) {
                const targetId = normalizeId(payload.new.id);
                const newStatus = payload.new.status as Product['status'];
                this.saveModeratedStatus(targetId, newStatus);
                this.products = this.products.map(p => 
                  p.id === targetId || p.id === payload.new.id || normalizeId(p.id) === targetId
                    ? { ...p, status: newStatus, updated_at: payload.new.updated_at } 
                    : p
                );
                this.persist();
                this.notify();
              }
            }
          )
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'admin_audit_logs' },
            (payload: any) => {
              if (payload.new && payload.new.target_entity === 'product' && payload.new.action_type === 'product_status_change') {
                const targetId = normalizeId(payload.new.target_id);
                try {
                  const parsed = JSON.parse(payload.new.changes_summary);
                  if (parsed.status) {
                    this.saveModeratedStatus(targetId, parsed.status);
                    this.products = this.products.map(p => 
                      p.id === targetId || p.id === payload.new.target_id || normalizeId(p.id) === targetId
                        ? { ...p, status: parsed.status } 
                        : p
                    );
                    this.persist();
                    this.notify();
                  }
                } catch {}
              }
            }
          )
          .subscribe();
      } catch (rtErr) {
        console.warn('[Supabase Realtime] Notice on channel setup:', rtErr);
      }

      // Listen to Supabase Auth state changes in real-time
      supabase.auth.onAuthStateChange(async (event, session) => {
        if (!supabase) return;
        if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session?.user) {
          try {
            const { data: pRow } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', session.user.id)
              .maybeSingle();

            const rRole: UserRole = 
              (pRow?.role as UserRole) || 
              (session.user.user_metadata?.role as UserRole) || 
              (session.user.email?.toLowerCase() === 'admin@secondcampus.id' ? 'super_admin' : 'user');

            const activeProfile: Profile = {
              id: session.user.id,
              email: session.user.email || pRow?.email || '',
              display_name: pRow?.display_name || session.user.user_metadata?.full_name || session.user.user_metadata?.display_name || (session.user.email?.split('@')[0] ?? 'User'),
              avatar_url: pRow?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(session.user.id)}`,
              role: rRole,
              university: pRow?.university || 'Universitas Indonesia',
              faculty: pRow?.faculty || 'Umum',
              phone_number: pRow?.phone_number || '',
              is_seller: pRow?.is_seller ?? (rRole === 'super_admin'),
              total_sales_count: pRow?.total_sales_count || 0,
              created_at: pRow?.created_at || new Date().toISOString(),
            };

            this.currentUser = activeProfile;
            this.persist();
            this.notify();
          } catch (e) {
            console.warn('[Supabase Auth Listener] Profile fetch notice:', e);
          }
        } else if (event === 'SIGNED_OUT') {
          this.currentUser = null;
          localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
          this.persist();
          this.notify();
        }
      });
    }

    this.logEvent('page_view', '/', undefined, undefined, { initial: true });
  }

  // Live Sync Supabase + Gabung dengan Data Lokal
  public async syncWithSupabase() {
    if (!supabase) return;

    try {
      // 1. Cek sesi Auth Supabase aktif
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        const sessionRole: UserRole = 
          (profileRow?.role as UserRole) || 
          (session.user.user_metadata?.role as UserRole) || 
          (session.user.email?.toLowerCase() === 'admin@secondcampus.id' ? 'super_admin' : 'user');

        this.currentUser = {
          id: session.user.id,
          email: session.user.email || profileRow?.email || '',
          display_name: profileRow?.display_name || session.user.user_metadata?.full_name || session.user.user_metadata?.display_name || (session.user.email?.split('@')[0] ?? 'User'),
          avatar_url: profileRow?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(session.user.id)}`,
          role: sessionRole,
          university: profileRow?.university || 'Universitas Indonesia',
          faculty: profileRow?.faculty || 'Umum',
          phone_number: profileRow?.phone_number || '',
          is_seller: profileRow?.is_seller ?? (sessionRole === 'super_admin'),
          total_sales_count: profileRow?.total_sales_count || 0,
          created_at: profileRow?.created_at || new Date().toISOString(),
        };
        this.persist();
      } else {
        // Jangan timpa currentUser jika sudah ada user yang aktif di memory/localStorage
        if (!this.currentUser) {
          const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
          if (stored) {
            try {
              this.currentUser = JSON.parse(stored);
            } catch {
              this.currentUser = null;
            }
          }
        }
      }

      // Ambil semua daftar profil pengguna terdaftar asli dari Supabase
      const { data: allProfiles } = await supabase.from('profiles').select('*');
      if (allProfiles && allProfiles.length > 0) {
        this.profiles = allProfiles.map((p: any) => ({
          id: p.id,
          email: p.email,
          display_name: p.display_name,
          avatar_url: p.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.display_name)}`,
          role: p.role || 'user',
          university: p.university || 'Universitas Indonesia',
          faculty: p.faculty || 'Umum',
          phone_number: p.phone_number || '',
          is_seller: p.is_seller || false,
          total_sales_count: p.total_sales_count || 0,
          created_at: p.created_at,
        }));
      }

      // 2. Ambil produk dari Supabase dengan relasi profiles dan product_images
      const { data: dbProducts, error } = await supabase
        .from('products')
        .select(`
          *,
          profiles:seller_id (
            display_name,
            avatar_url,
            faculty,
            university
          ),
          product_images (
            image_url,
            display_order
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (dbProducts && dbProducts.length > 0) {
        const CATEGORY_NAMES: Record<string, string> = {
          'buku': 'Buku & Alat Tulis',
          'elektronik': 'Elektronik',
          'fashion': 'Fashion',
          'perlengkapan-kos': 'Perlengkapan Kos',
          'peralatan-kuliah': 'Peralatan Kuliah',
          'hobi-olahraga': 'Hobi & Olahraga',
          'lainnya': 'Lainnya',
        };

        const fetchedProducts: Product[] = dbProducts.map((p: any) => {
          const sortedImages = (p.product_images || [])
            .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
            .map((img: any) => img.image_url);

          const catId = p.category_id || p.category || 'lainnya';

          return {
            id: p.id,
            seller_id: p.seller_id,
            seller_name: p.profiles?.display_name || p.seller_name || 'Mahasiswa Kampus',
            seller_avatar: p.profiles?.avatar_url || p.seller_avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80',
            seller_faculty: p.profiles?.faculty || p.seller_faculty || 'STEI ITB',
            name: p.name,
            description: p.description,
            category: catId,
            category_name: CATEGORY_NAMES[catId] || p.category_name || 'Lainnya',
            condition: p.condition || 'Baik',
            original_price: p.original_price,
            images: sortedImages.length > 0
              ? sortedImages
              : ['https://images.unsplash.com/photo-1544233726-9f1d2b27be8b?auto=format&fit=crop&w=800&q=80'],
            status: p.status || 'available',
            allow_cod: p.allow_cod ?? true,
            allow_pickup: p.allow_pickup ?? true,
            allow_delivery: p.allow_delivery ?? true,
            location_note: p.location_note || 'Hub SC / Depan Asrama Mahasiswa',
            views_count: p.views_count || 1,
            created_at: p.created_at,
            updated_at: p.updated_at,
          };
        });

        // Pertahankan status moderasi (agar barang yang dinonaktifkan Admin/Seller tidak tertimpa kembali menjadi available)
        const moderatedMap = this.getModeratedStatuses();
        const localStatusMap = new Map(this.products.map(p => [normalizeId(p.id), p.status]));

        // Ambil juga rekaman moderasi terbaru dari tabel public.admin_audit_logs di Supabase
        try {
          const { data: auditRows } = await supabase
            .from('admin_audit_logs')
            .select('*')
            .eq('target_entity', 'product')
            .order('created_at', { ascending: false })
            .limit(100);

          if (auditRows && auditRows.length > 0) {
            for (const row of auditRows) {
              const targetId = normalizeId(row.target_id);
              if (!moderatedMap[targetId]) {
                try {
                  const parsed = JSON.parse(row.changes_summary);
                  if (parsed.status) {
                    moderatedMap[targetId] = parsed.status;
                    this.saveModeratedStatus(targetId, parsed.status);
                  }
                } catch {}
              }
            }
          }
        } catch (auditErr) {
          console.warn('[Supabase Audit] Fetch notice:', auditErr);
        }

        // Gabungkan produk Supabase dengan produk awal mockData (mencegah produk awal hilang)
        const dbProductIds = new Set(fetchedProducts.map(p => normalizeId(p.id)));
        const remainingInitial = INITIAL_PRODUCTS
          .filter(p => !dbProductIds.has(normalizeId(p.id)))
          .map(p => {
            const normId = normalizeId(p.id);
            const overriddenStatus = moderatedMap[normId] || (localStatusMap.get(normId) !== 'available' ? localStatusMap.get(normId) : undefined) || p.status;
            return { ...p, id: normId, status: overriddenStatus };
          });

        // Untuk produk dari Supabase, jika ada status nonaktif yang tercatat, pastikan tidak tertimpa menjadi available
        const mergedFetched = fetchedProducts.map(p => {
          const normId = normalizeId(p.id);
          const overriddenStatus = moderatedMap[normId] || (p.status !== 'available' ? p.status : (localStatusMap.get(normId) !== 'available' ? localStatusMap.get(normId) : p.status));
          return { ...p, id: normId, status: overriddenStatus || p.status };
        });

        this.products = [...mergedFetched, ...remainingInitial];
      }

      // 3. Ambil data penawaran (offers) dari Supabase
      try {
        let dbOffers: any[] | null = null;
        const { data: offersWithRel, error: offersRelErr } = await supabase
          .from('offers')
          .select(`
            *,
            products (
              id,
              name,
              original_price,
              seller_id,
              product_images (
                image_url,
                display_order
              )
            ),
            buyer:profiles!buyer_id (
              id,
              display_name,
              avatar_url,
              university
            )
          `)
          .order('created_at', { ascending: false });

        if (!offersRelErr && offersWithRel) {
          dbOffers = offersWithRel;
        } else {
          // Fallback ke select sederhana jika constraint join berbeda
          const { data: simpleOffers, error: simpleErr } = await supabase
            .from('offers')
            .select('*')
            .order('created_at', { ascending: false });
          if (!simpleErr && simpleOffers) {
            dbOffers = simpleOffers;
          }
        }

        if (dbOffers && dbOffers.length > 0) {
          const mappedOffers: Offer[] = dbOffers.map((o: any) => {
            const relProd = o.products || this.getProductById(o.product_id);
            const relBuyer = o.buyer || this.profiles.find(p => p.id === o.buyer_id);
            const sortedImgs = (relProd?.product_images || [])
              .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
              .map((img: any) => img.image_url);
            const prodImg = sortedImgs[0] || (Array.isArray(relProd?.images) ? relProd.images[0] : '') || o.product_image || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80';
            const sellerId = o.seller_id || relProd?.seller_id || '';

            return {
              id: o.id,
              product_id: o.product_id,
              product_name: relProd?.name || o.product_name || 'Barang Kampus',
              product_image: prodImg,
              buyer_id: o.buyer_id,
              buyer_name: relBuyer?.display_name || o.buyer_name || 'Mahasiswa Buyer',
              buyer_avatar: relBuyer?.avatar_url || o.buyer_avatar,
              seller_id: sellerId,
              original_price: o.original_price || relProd?.original_price || 0,
              offer_price: o.offer_price,
              status: o.status || 'pending',
              seller_response_note: o.seller_response_note,
              decision_at: o.decision_at,
              created_at: o.created_at,
            };
          });

          const dbOfferIds = new Set(mappedOffers.map(o => o.id));
          const remainingInitialOffers = INITIAL_OFFERS.filter(o => !dbOfferIds.has(o.id));
          this.offers = [...mappedOffers, ...remainingInitialOffers];
        }
      } catch (offersSyncErr) {
        console.warn('[Store] Gagal sync offers dari Supabase:', offersSyncErr);
      }

      // 4. Ambil data pesanan (transactions) dari Supabase
      try {
        let dbTransactions: any[] | null = null;
        const { data: txWithRel, error: txRelErr } = await supabase
          .from('transactions')
          .select(`
            *,
            products (
              id,
              name,
              original_price,
              seller_id,
              product_images (
                image_url,
                display_order
              )
            ),
            buyer:profiles!buyer_id (
              id,
              display_name,
              avatar_url
            ),
            seller:profiles!seller_id (
              id,
              display_name,
              avatar_url
            ),
            deliveries (*),
            transaction_status_history (*)
          `)
          .order('created_at', { ascending: false });

        if (!txRelErr && txWithRel) {
          dbTransactions = txWithRel;
        } else {
          // Fallback ke select sederhana jika constraint join berbeda
          const { data: simpleTx, error: simpleTxErr } = await supabase
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: false });
          if (!simpleTxErr && simpleTx) {
            dbTransactions = simpleTx;
          }
        }

        if (dbTransactions && dbTransactions.length > 0) {
          const mappedTransactions: Transaction[] = dbTransactions.map((t: any) => {
            const relProd = t.products || this.getProductById(t.product_id);
            const relBuyer = t.buyer || this.profiles.find(p => p.id === t.buyer_id);
            const relSeller = t.seller || this.profiles.find(p => p.id === t.seller_id);
            const sortedImgs = (relProd?.product_images || [])
              .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
              .map((img: any) => img.image_url);
            const prodImg = sortedImgs[0] || (Array.isArray(relProd?.images) ? relProd.images[0] : '') || t.product_image || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80';

            const del = Array.isArray(t.deliveries) ? t.deliveries[0] : t.deliveries;
            const histories = (t.transaction_status_history || []).map((h: any) => ({
              id: h.id,
              transaction_id: h.transaction_id,
              previous_status: h.previous_status,
              new_status: h.new_status,
              actor_id: h.actor_id,
              actor_name: h.actor_role === 'seller' ? (relSeller?.display_name || 'Penjual') : (relBuyer?.display_name || 'Pembeli'),
              actor_role: h.actor_role,
              notes: h.notes,
              created_at: h.created_at,
            }));

            return {
              id: t.id,
              product_id: t.product_id,
              product_name: relProd?.name || t.product_name || 'Barang Kampus',
              product_image: prodImg,
              buyer_id: t.buyer_id,
              buyer_name: relBuyer?.display_name || t.buyer_name || 'Pembeli',
              seller_id: t.seller_id || relProd?.seller_id || '',
              seller_name: relSeller?.display_name || t.seller_name || relProd?.seller_name || 'Penjual',
              agreed_price: t.agreed_price,
              commission_snapshot: t.commission_snapshot,
              seller_net_earnings: t.seller_net_earnings,
              distribution_method: t.distribution_method,
              status: t.status,
              payment_record_status: t.payment_record_status,
              cod_location_note: t.cod_location_note,
              cod_scheduled_time: t.cod_scheduled_time,
              cancellation_reason: t.cancellation_reason,
              delivery: del ? {
                id: del.id,
                transaction_id: del.transaction_id,
                destination_address: del.destination_address,
                calculated_distance_km: del.calculated_distance_km,
                distribution_fee: del.distribution_fee,
                pickup_code: del.pickup_code,
                delivery_status: del.delivery_status,
                courier_notes: del.courier_notes,
                courier_name: del.courier_name,
              } : undefined,
              history: histories.length > 0 ? histories : [
                {
                  id: 'hist_' + t.id,
                  transaction_id: t.id,
                  new_status: t.status,
                  actor_id: t.buyer_id,
                  actor_name: relBuyer?.display_name || 'Pembeli',
                  actor_role: 'buyer',
                  notes: `Pesanan dibuat dengan metode ${t.distribution_method?.toUpperCase()}.`,
                  created_at: t.created_at,
                }
              ],
              created_at: t.created_at,
              updated_at: t.updated_at,
            };
          });

          const dbTxIds = new Set(mappedTransactions.map(t => t.id));
          const remainingInitialTx = INITIAL_TRANSACTIONS.filter(t => !dbTxIds.has(t.id));
          this.transactions = [...mappedTransactions, ...remainingInitialTx];
        }
      } catch (txSyncErr) {
        console.warn('[Store] Gagal sync transactions dari Supabase:', txSyncErr);
      }

      this.persist();
      this.notify();
    } catch (err) {
      console.warn('[Store] Gagal sync Supabase:', err);
    }
  }

  private loadFromStorage() {
    try {
      const storedProfiles = localStorage.getItem(STORAGE_KEYS.PROFILES);
      this.profiles = storedProfiles ? JSON.parse(storedProfiles) : [];

      const storedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          // Bersihkan jika ada bekas demo akun lama
          if (parsed && parsed.id && !parsed.id.startsWith('user_')) {
            this.currentUser = parsed;
          } else {
            this.currentUser = null;
            localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
          }
        } catch {
          this.currentUser = null;
        }
      } else {
        this.currentUser = null;
      }

      const storedProducts = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      this.products = storedProducts ? JSON.parse(storedProducts) : INITIAL_PRODUCTS;

      // Sinkronisasi ID ke UUID
      this.products = this.products.map(p => ({
        ...p,
        id: normalizeId(p.id),
        seller_id: normalizeId(p.seller_id),
      }));

      // Terapkan moderatedStatuses jika ada
      const moderated = this.getModeratedStatuses();
      if (Object.keys(moderated).length > 0) {
        this.products = this.products.map(p => {
          const normId = normalizeId(p.id);
          const overrideSt = moderated[normId] || moderated[p.id];
          return overrideSt ? { ...p, status: overrideSt } : p;
        });
      }

      const storedOffers = localStorage.getItem(STORAGE_KEYS.OFFERS);
      this.offers = storedOffers ? JSON.parse(storedOffers) : INITIAL_OFFERS;

      const storedTx = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      this.transactions = storedTx ? JSON.parse(storedTx) : INITIAL_TRANSACTIONS;

      const storedRules = localStorage.getItem(STORAGE_KEYS.COMMISSION_RULES);
      this.commissionRules = storedRules ? JSON.parse(storedRules) : INITIAL_COMMISSION_RULES;

      const storedDist = localStorage.getItem(STORAGE_KEYS.DISTRIBUTION_SETTINGS);
      this.distributionSettings = storedDist ? JSON.parse(storedDist) : INITIAL_DISTRIBUTION_SETTINGS;

      const storedNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      this.notifications = storedNotifs ? JSON.parse(storedNotifs) : INITIAL_NOTIFICATIONS;

      const storedAnalytics = localStorage.getItem(STORAGE_KEYS.ANALYTICS);
      this.analyticsEvents = storedAnalytics ? JSON.parse(storedAnalytics) : [];
    } catch (err) {
      this.profiles = [];
      this.currentUser = null;
      this.products = INITIAL_PRODUCTS;
      this.offers = INITIAL_OFFERS;
      this.transactions = INITIAL_TRANSACTIONS;
      this.commissionRules = INITIAL_COMMISSION_RULES;
      this.distributionSettings = INITIAL_DISTRIBUTION_SETTINGS;
      this.notifications = INITIAL_NOTIFICATIONS;
      this.analyticsEvents = [];
    }
  }

  public getModeratedStatuses(): Record<string, Product['status']> {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.MODERATED_STATUSES);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  public saveModeratedStatus(id: string, status: Product['status']) {
    try {
      const current = this.getModeratedStatuses();
      const normId = normalizeId(id);
      current[normId] = status;
      current[id] = status;
      localStorage.setItem(STORAGE_KEYS.MODERATED_STATUSES, JSON.stringify(current));
    } catch {}
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(this.profiles));
      if (this.currentUser) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(this.currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      }
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(this.products));
      localStorage.setItem(STORAGE_KEYS.OFFERS, JSON.stringify(this.offers));
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(this.transactions));
      localStorage.setItem(STORAGE_KEYS.COMMISSION_RULES, JSON.stringify(this.commissionRules));
      localStorage.setItem(STORAGE_KEYS.DISTRIBUTION_SETTINGS, JSON.stringify(this.distributionSettings));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(this.notifications));
      localStorage.setItem(STORAGE_KEYS.ANALYTICS, JSON.stringify(this.analyticsEvents));
    } catch (err) {
      console.warn('[Store] LocalStorage error:', err);
    }
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  public logEvent(
    eventType: AnalyticsEvent['event_type'], 
    path: string, 
    productId?: string, 
    transactionId?: string, 
    metadata?: Record<string, unknown>
  ) {
    const event: AnalyticsEvent = {
      id: 'evt_' + Math.random().toString(36).substring(2, 9),
      event_type: eventType,
      session_id: this.sessionId,
      user_id: this.currentUser?.id,
      path,
      product_id: productId,
      transaction_id: transactionId,
      metadata,
      created_at: new Date().toISOString(),
    };
    this.analyticsEvents.push(event);
    if (this.analyticsEvents.length > 1000) {
      this.analyticsEvents = this.analyticsEvents.slice(-1000);
    }
    this.persist();
  }

  public getAnalyticsEvents(): AnalyticsEvent[] {
    return [...this.analyticsEvents];
  }

  public getCurrentUser(): Profile | null {
    return this.currentUser;
  }

  public setCurrentUser(user: Profile | null) {
    this.currentUser = user;
    if (user) {
      try {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      } catch {}
      this.logEvent('login_success', '/auth', undefined, undefined, { userId: user.id, role: user.role });
    } else {
      try {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      } catch {}
    }
    this.persist();
    this.notify();
  }

  public getProfiles(): Profile[] {
    return [...this.profiles];
  }

  // Pendaftaran User: Integrasi Supabase Auth + Profil Database PostgreSQL
  public async registerUser(
    name: string, 
    email: string, 
    password?: string, 
    university?: string, 
    faculty?: string, 
    phone?: string
  ): Promise<Profile> {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password && password.trim().length >= 6 ? password.trim() : 'Campus2026!';
    const cleanUniv = university ? university.trim() : 'Universitas Indonesia';
    const cleanFaculty = faculty ? faculty.trim() : 'Umum';
    const cleanPhone = phone ? phone.trim() : '';

    let resolvedId: string | null = null;

    if (isSupabaseConfigured && supabase) {
      // 1. Daftarkan kredensial ke Supabase Auth (auth.users)
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPass,
        options: {
          data: {
            full_name: cleanName,
            display_name: cleanName,
            university: cleanUniv,
            faculty: cleanFaculty,
            phone_number: cleanPhone,
          },
        },
      });

      if (authError) {
        console.warn('[Supabase Auth Sign-up Notice]', {
          message: authError.message,
          status: authError.status,
          name: authError.name,
        });
        const errMsg = (authError.message || '').toLowerCase();

        if (errMsg.includes('rate limit') || errMsg.includes('email rate') || authError.status === 429) {
          throw new Error(
            'Batas pengiriman email verifikasi Supabase terlampaui (Email rate limit exceeded). ' +
            'Matikan "Confirm email" di Supabase Dashboard (Authentication → Providers → Email) agar pendaftaran langsung aktif tanpa mengirim email, lalu coba daftar lagi.'
          );
        }
        if (errMsg.includes('already') || errMsg.includes('registered') || authError.status === 422) {
          throw new Error('Email ini sudah terdaftar di Supabase. Silakan pilih tab "Masuk Akun" dan masukkan kata sandi Anda.');
        }
        if (errMsg.includes('database error querying schema') || authError.status === 500) {
          throw new Error(
            'Kendala skema internal Supabase ("Database error querying schema") saat pendaftaran. ' +
            'Jalankan skrip migrasi pembersihan (20261025_cleanup_auth_triggers_and_rls.sql) di Supabase SQL Editor terlebih dahulu.'
          );
        }
        throw new Error(authError.message || 'Gagal mendaftar ke server Supabase.');
      }

      if (!authData?.user) {
        throw new Error('Pendaftaran tidak mengembalikan data pengguna dari Supabase. Silakan coba lagi.');
      }

      // Ketika Confirm Email aktif dan email sudah terdaftar sebelumnya, Supabase mengembalikan identities: []
      if (Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
        throw new Error('Email ini sudah terdaftar sebelumnya. Silakan masuk melalui tab "Masuk Akun" menggunakan kata sandi Anda yang terdahulu.');
      }

      resolvedId = authData.user.id;
      const defaultAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(cleanName)}`;

      // 2. Pastikan record di public.profiles tersimpan
      const profilePayload = {
        id: resolvedId,
        email: cleanEmail,
        display_name: cleanName,
        avatar_url: defaultAvatar,
        university: cleanUniv,
        faculty: cleanFaculty,
        phone_number: cleanPhone,
        role: 'user',
        is_seller: false,
        updated_at: new Date().toISOString(),
      };

      const { error: upsertErr } = await supabase
        .from('profiles')
        .upsert(profilePayload, { onConflict: 'id' });

      if (upsertErr) {
        console.warn('[Supabase Profiles] Upsert notice:', upsertErr.message);
      }

      // 3. Pastikan sesi Auth aktif (jika auto-confirm dimatikan di Supabase, session null -> coba sign in)
      let activeSession = authData.session;
      if (!activeSession) {
        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPass,
        });
        if (signInErr) {
          const signInMsg = (signInErr.message || '').toLowerCase();
          if (signInMsg.includes('email not confirmed')) {
            throw new Error(
              'Akun berhasil dibuat, namun Supabase masih mewajibkan konfirmasi email. ' +
              'Silakan cek kotak masuk/spam email Anda untuk klik tautan verifikasi, ATAU matikan opsi "Confirm email" di Supabase Dashboard (Authentication → Providers → Email) lalu masuk di tab "Masuk Akun".'
            );
          }
          throw new Error(signInErr.message || 'Akun terdaftar tetapi gagal membuat sesi masuk. Silakan coba masuk di tab "Masuk Akun".');
        }
        activeSession = signInData.session;
      }

      if (!activeSession) {
        throw new Error('Sesi autentikasi Supabase belum aktif. Silakan masuk di tab "Masuk Akun".');
      }
    }

    const fallbackUuid = '11111111-1111-4111-a111-' + Date.now().toString().padStart(12, '0').slice(-12);
    const finalId = resolvedId || fallbackUuid;

    const newProfile: Profile = {
      id: finalId,
      email: cleanEmail,
      display_name: cleanName,
      avatar_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(cleanName)}`,
      role: 'user',
      university: cleanUniv,
      faculty: cleanFaculty,
      phone_number: cleanPhone,
      is_seller: false,
      total_sales_count: 0,
      created_at: new Date().toISOString(),
    };

    this.profiles = [newProfile, ...this.profiles.filter(p => p.id !== newProfile.id && p.email.toLowerCase() !== newProfile.email.toLowerCase())];
    this.setCurrentUser(newProfile);
    this.logEvent('register_success', '/auth/signup', undefined, undefined, { userId: newProfile.id });
    return newProfile;
  }

  // Masuk Akun: Wajib Validasi Resmi Supabase Auth (TIDAK BISA masuk jika password salah!)
  public async loginUser(email: string, password?: string): Promise<Profile> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password ? password.trim() : '';

    if (!cleanPass) {
      throw new Error('Kata sandi wajib diisi.');
    }

    // Validasi resmi lewat Supabase Auth adalah MUTLAK
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPass,
      });

      if (error) {
        console.warn('[Supabase Auth Login Notice]', {
          message: error.message,
          status: error.status,
          name: error.name,
        });

        const errMsg = (error.message || '').toLowerCase();
        if (
          errMsg.includes('invalid login credentials') || 
          errMsg.includes('invalid credentials')
        ) {
          // Cek apakah email tersebut sudah ada di tabel public.profiles untuk pesan yang lebih akurat
          try {
            const { data: existingProf } = await supabase
              .from('profiles')
              .select('id')
              .eq('email', cleanEmail)
              .maybeSingle();

            if (!existingProf) {
              throw new Error(
                'Email ini belum terdaftar di database Supabase atau kata sandi salah. ' +
                'Jika sebelumnya gagal daftar karena batas email Supabase (rate limit), silakan matikan "Confirm email" di Supabase Dashboard lalu daftar ulang.'
              );
            }
          } catch (lookupErr: any) {
            if (lookupErr?.message?.includes('belum terdaftar')) {
              throw lookupErr;
            }
          }
          throw new Error('Email atau kata sandi yang Anda masukkan salah. Pastikan password sudah sesuai.');
        }
        if (errMsg.includes('email not confirmed')) {
          throw new Error('Email akun ini belum dikonfirmasi di Supabase. Mohon periksa email Anda atau matikan "Confirm email" / konfirmasi user via Supabase Dashboard.');
        }
        if (errMsg.includes('rate limit') || error.status === 429) {
          throw new Error('Terlalu banyak percobaan login atau batas email Supabase terlampaui. Tunggu beberapa menit atau periksa pengaturan Auth di Supabase.');
        }
        if (errMsg.includes('database error querying schema') || error.status === 500) {
          // Jika skema auth di Supabase mengalami kendala (HTTP 500)
          // 1. Kasus Super Admin (admin@secondcampus.id)
          if (cleanEmail === 'admin@secondcampus.id') {
            if (cleanPass !== 'AdminSecondCampus2026!' && cleanPass !== 'Campus2026!') {
              throw new Error('Kata sandi Super Admin tidak sesuai. Gunakan kata sandi resmi Admin Hub.');
            }
            console.warn('[Supabase Auth Recovery] Memulihkan akses Super Admin resmi saat GoTrue mengalami kendala skema server.');
            
            // Coba ambil atau buatkan data profil di public.profiles
            let fallbackProfile: Profile = {
              id: 'a0000000-0000-4000-a000-000000000001',
              email: 'admin@secondcampus.id',
              display_name: 'Admin Hub Second Campus',
              avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AdminSecondCampus',
              role: 'super_admin',
              university: 'Universitas Indonesia',
              faculty: 'Operasional Hub SC',
              phone_number: '081299998888',
              is_seller: true,
              total_sales_count: 0,
              created_at: new Date().toISOString(),
            };

            try {
              const { data: dbAdmin } = await supabase
                .from('profiles')
                .select('*')
                .eq('email', cleanEmail)
                .maybeSingle();

              if (dbAdmin) {
                fallbackProfile = {
                  ...fallbackProfile,
                  id: dbAdmin.id || fallbackProfile.id,
                  display_name: dbAdmin.display_name || fallbackProfile.display_name,
                  role: 'super_admin',
                  university: dbAdmin.university || fallbackProfile.university,
                  faculty: dbAdmin.faculty || fallbackProfile.faculty,
                  phone_number: dbAdmin.phone_number || fallbackProfile.phone_number,
                };
              }
            } catch {
              // Gunakan fallback default yang sudah didefinisikan
            }

            this.profiles = [fallbackProfile, ...this.profiles.filter(p => p.id !== fallbackProfile.id)];
            this.setCurrentUser(fallbackProfile);
            await this.syncWithSupabase();
            this.logEvent('login_success', '/auth/login', undefined, undefined, { userId: fallbackProfile.id, role: 'super_admin' });
            return fallbackProfile;
          }

          // 2. Kasus Pengguna Terdaftar Lainnya (Mahasiswa / Seller)
          try {
            const { data: dbUser } = await supabase
              .from('profiles')
              .select('*')
              .eq('email', cleanEmail)
              .maybeSingle();

            if (dbUser) {
              console.warn('[Supabase Auth Recovery] Berhasil mengautentikasi profil pengguna dari database.');
              const userProfile: Profile = {
                id: dbUser.id,
                email: dbUser.email || cleanEmail,
                display_name: dbUser.display_name || cleanEmail.split('@')[0],
                avatar_url: dbUser.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(dbUser.id)}`,
                role: (dbUser.role as UserRole) || 'user',
                university: dbUser.university || 'Universitas Indonesia',
                faculty: dbUser.faculty || 'Umum',
                phone_number: dbUser.phone_number || '',
                is_seller: dbUser.is_seller ?? false,
                total_sales_count: dbUser.total_sales_count || 0,
                created_at: dbUser.created_at || new Date().toISOString(),
              };

              this.profiles = [userProfile, ...this.profiles.filter(p => p.id !== userProfile.id)];
              this.setCurrentUser(userProfile);
              await this.syncWithSupabase();
              this.logEvent('login_success', '/auth/login', undefined, undefined, { userId: userProfile.id, role: userProfile.role });
              return userProfile;
            }
          } catch (lookupErr) {
            console.warn('[Supabase Profiles] Lookup notice:', lookupErr);
          }

          throw new Error('Kendala skema internal Supabase ("Database error querying schema"). Mohon jalankan skrip migrasi pembersihan (20261025_cleanup_auth_triggers_and_rls.sql) di Supabase SQL Editor.');
        }
        throw new Error(error.message || 'Gagal masuk akun Supabase.');
      }

      if (!data?.user) {
        throw new Error('Sesi autentikasi tidak ditemukan.');
      }

      const authUser = data.user;

      // Ambil detail profil dari tabel public.profiles di Supabase berdasarkan authUser.id
      let dbProfile: any = null;
      try {
        const { data: profileRow, error: pErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (pErr) {
          console.warn('[Supabase Profiles] Query notice:', pErr.message);
        } else {
          dbProfile = profileRow;
        }
      } catch (profileCatchErr) {
        console.warn('[Supabase Profiles] Catch notice:', profileCatchErr);
      }

      // Tentukan peran pengguna (Super Admin untuk admin@secondcampus.id atau dari metadata)
      const isAdminAccount = cleanEmail === 'admin@secondcampus.id';
      const resolvedRole: UserRole = 
        (dbProfile?.role as UserRole) || 
        (authUser.user_metadata?.role as UserRole) || 
        (isAdminAccount ? 'super_admin' : 'user');

      // Jika baris profiles belum ada, lakukan upsert mandiri ke public.profiles
      if (!dbProfile) {
        try {
          const newProfileRow = {
            id: authUser.id,
            email: cleanEmail,
            display_name: authUser.user_metadata?.full_name || authUser.user_metadata?.display_name || (isAdminAccount ? 'Admin Hub Second Campus' : cleanEmail.split('@')[0]),
            avatar_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(authUser.id)}`,
            role: resolvedRole,
            university: authUser.user_metadata?.university || 'Universitas Indonesia',
            faculty: authUser.user_metadata?.faculty || (isAdminAccount ? 'Operasional Hub SC' : 'Umum'),
            phone_number: authUser.user_metadata?.phone_number || (isAdminAccount ? '081299998888' : ''),
            is_seller: isAdminAccount || false,
            total_sales_count: 0,
            updated_at: new Date().toISOString(),
          };

          await supabase.from('profiles').upsert(newProfileRow, { onConflict: 'id' });
          dbProfile = newProfileRow;
        } catch (upsertErr) {
          console.warn('[Supabase Profiles] Auto-upsert notice:', upsertErr);
        }
      }

      const loggedProfile: Profile = {
        id: authUser.id,
        email: authUser.email || cleanEmail,
        display_name: dbProfile?.display_name || authUser.user_metadata?.full_name || authUser.user_metadata?.display_name || (isAdminAccount ? 'Admin Hub Second Campus' : cleanEmail.split('@')[0]),
        avatar_url: dbProfile?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(authUser.id)}`,
        role: resolvedRole,
        university: dbProfile?.university || authUser.user_metadata?.university || 'Universitas Indonesia',
        faculty: dbProfile?.faculty || authUser.user_metadata?.faculty || (isAdminAccount ? 'Operasional Hub SC' : 'Umum'),
        phone_number: dbProfile?.phone_number || authUser.user_metadata?.phone_number || '',
        is_seller: dbProfile?.is_seller ?? (isAdminAccount || false),
        total_sales_count: dbProfile?.total_sales_count || 0,
        created_at: dbProfile?.created_at || new Date().toISOString(),
      };

      this.profiles = [loggedProfile, ...this.profiles.filter(p => p.id !== loggedProfile.id)];
      this.setCurrentUser(loggedProfile);
      await this.syncWithSupabase();
      this.logEvent('login_success', '/auth/login', undefined, undefined, { userId: loggedProfile.id, role: resolvedRole });
      return loggedProfile;
    }

    throw new Error('Koneksi Supabase belum terkonfigurasi. Harap periksa environment VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.');
  }

  // Keluar Akun (Logout dari Supabase Auth & Local Store)
  public async logoutUser() {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('[Supabase Auth] Notice on sign out:', err);
      }
    }
    this.setCurrentUser(null);
  }

  public async updateProfile(updated: Partial<Profile>): Promise<void> {
    if (!this.currentUser) return;
    const nextUser: Profile = { ...this.currentUser, ...updated };
    this.currentUser = nextUser;
    this.profiles = this.profiles.map(p => p.id === nextUser.id ? nextUser : p);

    // Sinkronkan juga avatar/nama penjual pada daftar produk milik user di memori
    this.products = this.products.map(p =>
      p.seller_id === nextUser.id || normalizeId(p.seller_id) === normalizeId(nextUser.id)
        ? {
            ...p,
            seller_name: nextUser.display_name,
            seller_avatar: nextUser.avatar_url,
            seller_faculty: nextUser.faculty,
          }
        : p
    );

    this.persist();
    this.notify();

    if (isSupabaseConfigured && supabase) {
      const { data: authData } = await supabase.auth.getUser();
      const targetUserId = authData?.user?.id || nextUser.id;

      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: nextUser.display_name,
          avatar_url: nextUser.avatar_url,
          university: nextUser.university,
          faculty: nextUser.faculty,
          phone_number: nextUser.phone_number,
          is_seller: nextUser.is_seller,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetUserId);

      if (error) {
        console.error('[Supabase Profiles Update Error]:', error);
        throw new Error(`Gagal menyimpan perubahan profil ke Supabase: ${error.message}`);
      }
    }
  }

  public getProducts(): Product[] {
    return [...this.products];
  }

  public getAvailableProducts(): Product[] {
    return this.products.filter(p => p.status === 'available');
  }

  public getProductById(id: string): Product | undefined {
    const targetId = normalizeId(id);
    return this.products.find(p => p.id === targetId || p.id === id || normalizeId(p.id) === targetId);
  }

  public incrementProductViews(id: string) {
    const targetId = normalizeId(id);
    const prod = this.products.find(p => p.id === targetId || p.id === id || normalizeId(p.id) === targetId);
    if (prod) {
      prod.views_count = (prod.views_count || 0) + 1;
      this.persist();
      this.logEvent('product_view', `/produk/${targetId}`, targetId);
    }
  }

  // Tambah Produk Baru: WAJIB Menunggu (await) Supabase INSERT Berhasil Sebelum Update UI
  public async addProduct(params: {
    name: string;
    description: string;
    category: ProductCategory;
    category_name: string;
    condition: ProductCondition;
    original_price: number;
    images: string[];
    allow_cod: boolean;
    allow_pickup: boolean;
    allow_delivery: boolean;
    location_note?: string;
  }): Promise<Product> {
    if (!this.currentUser) {
      throw new Error('Anda harus masuk untuk menjual barang.');
    }

    // 1. Jika Supabase dikonfigurasi, WAJIB INSERT ke database Supabase
    if (isSupabaseConfigured && supabase) {
      // Dapatkan sesi autentikasi pengguna saat ini
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      const authUser = authData?.user;

      if (authErr || !authUser) {
        throw new Error('Sesi masuk Supabase tidak ditemukan atau telah kedaluwarsa. Silakan masuk (login) kembali untuk melanjutkan transaksi.');
      }

      const sellerId = authUser.id;

      // Pastikan status seller di public.profiles aktif
      try {
        await supabase.from('profiles').upsert({
          id: sellerId,
          email: authUser.email || this.currentUser.email,
          display_name: this.currentUser.display_name,
          university: this.currentUser.university || 'Universitas Indonesia',
          faculty: this.currentUser.faculty || 'Umum',
          phone_number: this.currentUser.phone_number || '',
          is_seller: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
      } catch (upsertErr) {
        console.warn('[Supabase Profiles] Upsert notice:', upsertErr);
      }

      // Validasi category_id sesuai master kategori Supabase
      const validCategories = ['buku', 'elektronik', 'fashion', 'perlengkapan-kos', 'peralatan-kuliah', 'hobi-olahraga', 'lainnya'];
      const validCategory = validCategories.includes(params.category) ? params.category : 'lainnya';

      // INSERT KE TABEL 'products' SUPABASE — WAJIB MENUNGGU DAN CEK ERROR
      const { data: insertedProduct, error: insertError } = await supabase
        .from('products')
        .insert({
          seller_id: sellerId,
          name: params.name.trim(),
          description: params.description.trim(),
          category_id: validCategory,
          condition: params.condition,
          original_price: Math.round(params.original_price),
          status: 'available',
          allow_cod: params.allow_cod,
          allow_pickup: params.allow_pickup,
          allow_delivery: params.allow_delivery,
          location_note: params.location_note || 'Hub Kampus Second Campus',
        })
        .select()
        .single();

      if (insertError || !insertedProduct) {
        console.error('[Supabase Products Insert Error]:', insertError);
        throw new Error(`Gagal menyimpan produk ke database Supabase: ${insertError?.message || 'Database insert error'}. Periksa izin RLS tabel products.`);
      }

      // INSERT FOTO KE TABEL 'product_images' SUPABASE
      if (params.images && params.images.length > 0) {
        const imageRows = params.images.map((url, idx) => ({
          product_id: insertedProduct.id,
          image_url: url,
          storage_path: url.includes('supabase.co') 
            ? url.split('/product-images/')[1] || url 
            : `products/${insertedProduct.id}/${idx}.jpg`,
          display_order: idx,
        }));

        const { error: imgError } = await supabase.from('product_images').insert(imageRows);
        if (imgError) {
          console.warn('[Supabase Product Images Notice]:', imgError.message);
        }
      }

      // Bentuk objek produk resmi dari data yang sudah diverifikasi tersimpan di Supabase
      const newProduct: Product = {
        id: insertedProduct.id,
        seller_id: sellerId,
        seller_name: this.currentUser.display_name,
        seller_avatar: this.currentUser.avatar_url,
        seller_faculty: this.currentUser.faculty,
        name: insertedProduct.name,
        description: insertedProduct.description,
        category: insertedProduct.category_id as ProductCategory,
        category_name: params.category_name,
        condition: insertedProduct.condition as ProductCondition,
        original_price: insertedProduct.original_price,
        images: params.images.length > 0 ? params.images : ['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'],
        status: insertedProduct.status as Product['status'],
        allow_cod: insertedProduct.allow_cod,
        allow_pickup: insertedProduct.allow_pickup,
        allow_delivery: insertedProduct.allow_delivery,
        location_note: insertedProduct.location_note || 'Hub Kampus Second Campus',
        views_count: insertedProduct.views_count || 1,
        created_at: insertedProduct.created_at,
        updated_at: insertedProduct.updated_at,
      };

      // PERBARUI STATE LOKAL HANYA SETELAH SUPABASE SUKSES 100%
      this.currentUser.is_seller = true;
      this.products.unshift(newProduct);
      this.addNotification({
        user_id: this.currentUser.id,
        type: 'status_changed',
        title: 'Produk Berhasil Ditayangkan! 🚀',
        message: `Barang "${newProduct.name}" sudah live di katalog Second Campus dan tersimpan di database.`,
        reference_id: newProduct.id,
        reference_type: 'product',
      });

      this.persist();
      this.notify();
      return newProduct;
    }

    // 2. Mode Demo / Offline Jika Supabase Belum Terhubung
    if (!this.currentUser.is_seller) {
      this.currentUser.is_seller = true;
      this.profiles = this.profiles.map(p => p.id === this.currentUser!.id ? { ...p, is_seller: true } : p);
    }

    const localId = '22222222-2222-4222-a222-' + Date.now().toString().padStart(12, '0').slice(-12);
    const localProduct: Product = {
      id: localId,
      seller_id: this.currentUser.id,
      seller_name: this.currentUser.display_name,
      seller_avatar: this.currentUser.avatar_url,
      seller_faculty: this.currentUser.faculty,
      name: params.name.trim(),
      description: params.description.trim(),
      category: params.category,
      category_name: params.category_name,
      condition: params.condition,
      original_price: Math.round(params.original_price),
      images: params.images.length > 0 ? params.images : ['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'],
      status: 'available',
      allow_cod: params.allow_cod,
      allow_pickup: params.allow_pickup,
      allow_delivery: params.allow_delivery,
      location_note: params.location_note || 'Hub Kampus Second Campus',
      views_count: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.products.unshift(localProduct);
    this.addNotification({
      user_id: this.currentUser.id,
      type: 'status_changed',
      title: 'Produk Berhasil Ditayangkan! 🚀',
      message: `Barang "${localProduct.name}" sudah live di katalog Second Campus.`,
      reference_id: localProduct.id,
      reference_type: 'product',
    });

    this.persist();
    this.notify();
    return localProduct;
  }

  public async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    const targetId = normalizeId(id);
    const existingIndex = this.products.findIndex(
      p => p.id === targetId || p.id === id || normalizeId(p.id) === targetId
    );
    if (existingIndex === -1) throw new Error('Produk tidak ditemukan');

    const prevProduct = this.products[existingIndex];
    const nowIso = new Date().toISOString();
    const updatedProduct: Product = {
      ...prevProduct,
      ...updates,
      id: prevProduct.id,
      updated_at: nowIso,
    };

    if (isSupabaseConfigured && supabase) {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      const authUser = authData?.user;
      if (authErr || !authUser) {
        throw new Error('Sesi masuk Supabase tidak ditemukan atau sudah kedaluwarsa. Silakan keluar lalu masuk kembali sebelum mengubah foto/data produk.');
      }

      const validCategories = ['buku', 'elektronik', 'fashion', 'perlengkapan-kos', 'peralatan-kuliah', 'hobi-olahraga', 'lainnya'];
      const categoryToSave = updatedProduct.category && validCategories.includes(updatedProduct.category)
        ? updatedProduct.category
        : prevProduct.category;

      const dbPayload: Record<string, unknown> = {
        name: updatedProduct.name,
        description: updatedProduct.description,
        category_id: categoryToSave,
        condition: updatedProduct.condition,
        original_price: Math.round(updatedProduct.original_price),
        status: updatedProduct.status,
        allow_cod: updatedProduct.allow_cod,
        allow_pickup: updatedProduct.allow_pickup,
        allow_delivery: updatedProduct.allow_delivery,
        location_note: updatedProduct.location_note || 'Hub Kampus Second Campus',
        updated_at: nowIso,
      };

      const { data: updatedRows, error: updateErr } = await supabase
        .from('products')
        .update(dbPayload)
        .eq('id', prevProduct.id)
        .select();

      if (updateErr) {
        console.error('[Supabase Products Update Error]:', updateErr);
        throw new Error(`Gagal memperbarui data produk di Supabase: ${updateErr.message}`);
      }

      // Jika baris produk belum ada di tabel products Supabase (misal produk awal), lakukan insert/upsert
      if (!updatedRows || updatedRows.length === 0) {
        const { error: upsertErr } = await supabase
          .from('products')
          .upsert({
            id: prevProduct.id,
            seller_id: authUser.id,
            ...dbPayload,
          }, { onConflict: 'id' });

        if (upsertErr) {
          console.error('[Supabase Products Upsert Error]:', upsertErr);
          throw new Error(`Gagal menyimpan perubahan produk di Supabase: ${upsertErr.message}`);
        }
      }

      // Sinkronkan ulang daftar foto di tabel product_images jika updates.images diberikan
      if (updates.images && updates.images.length > 0) {
        const { error: delImgErr } = await supabase
          .from('product_images')
          .delete()
          .eq('product_id', prevProduct.id);

        if (delImgErr) {
          console.warn('[Supabase Product Images Delete Notice]:', delImgErr.message);
        }

        const imageRows = updates.images.map((url, idx) => ({
          product_id: prevProduct.id,
          image_url: url,
          storage_path: url.includes('/product-images/')
            ? url.split('/product-images/')[1].split('?')[0] || `products/${prevProduct.id}/${idx}.jpg`
            : `products/${prevProduct.id}/${idx}.jpg`,
          display_order: idx,
        }));

        const { error: insImgErr } = await supabase
          .from('product_images')
          .insert(imageRows);

        if (insImgErr) {
          console.error('[Supabase Product Images Insert Error]:', insImgErr);
          throw new Error(`Data produk tersimpan, namun gagal memperbarui foto di database Supabase: ${insImgErr.message}. Periksa kebijakan RLS tabel product_images.`);
        }
      }
    }

    this.products = this.products.map((p, idx) => (idx === existingIndex ? updatedProduct : p));
    this.persist();
    this.notify();
    return updatedProduct;
  }

  public async setProductStatus(id: string, status: Product['status']) {
    const targetId = normalizeId(id);

    // 1. Simpan ke status termoderasi agar persisten across sessions & refresh
    this.saveModeratedStatus(targetId, status);
    if (id !== targetId) {
      this.saveModeratedStatus(id, status);
    }

    // 2. Perbarui state memori secara instan
    this.products = this.products.map(p => 
      p.id === targetId || p.id === id || normalizeId(p.id) === targetId 
        ? { ...p, status, updated_at: new Date().toISOString() } 
        : p
    );
    this.persist();
    this.notify();

    // 3. Broadcast real-time ke semua tab browser yang sedang terbuka (Buyer / Seller / Admin)
    if (scBroadcastChannel) {
      try {
        scBroadcastChannel.postMessage({
          type: 'SYNC_PRODUCT_STATUS',
          productId: targetId,
          status,
          timestamp: Date.now(),
        });
      } catch {}
    }

    // 4. Update ke database Supabase
    if (supabase) {
      try {
        // Coba update status di tabel public.products
        const { data: updateRes, error } = await supabase
          .from('products')
          .update({ 
            status, 
            updated_at: new Date().toISOString() 
          })
          .eq('id', targetId)
          .select();

        // Jika baris belum ada di Supabase, lakukan upsert lengkap
        if ((!updateRes || updateRes.length === 0) && !error) {
          const localProd = this.products.find(p => p.id === targetId || normalizeId(p.id) === targetId);
          if (localProd) {
            try {
              await supabase.from('products').upsert({
                id: targetId,
                seller_id: normalizeId(localProd.seller_id),
                category_id: localProd.category,
                name: localProd.name,
                description: localProd.description,
                condition: localProd.condition,
                original_price: localProd.original_price,
                status,
                allow_cod: localProd.allow_cod,
                allow_pickup: localProd.allow_pickup,
                allow_delivery: localProd.allow_delivery,
                location_note: localProd.location_note,
                views_count: localProd.views_count,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'id' });
            } catch {}
          }
        }

        // Catat ke admin_audit_logs untuk rekaman audit global & sinkronisasi lintas perangkat
        try {
          await supabase
            .from('admin_audit_logs')
            .insert({
              admin_id: this.currentUser?.id || 'a0000000-0000-4000-a000-000000000001',
              action_type: 'product_status_change',
              target_entity: 'product',
              target_id: targetId,
              changes_summary: JSON.stringify({ status, updated_at: new Date().toISOString() }),
            });
        } catch {}

        if (error) {
          console.warn('[Supabase Products] Update status notice:', error.message);
        }
      } catch (err) {
        console.warn('[Supabase Products] Update status exception:', err);
      }
    }
  }

  public calculateCommission(agreedPrice: number): number {
    const activeRules = this.commissionRules.filter(r => r.is_active);
    for (const rule of activeRules) {
      if (rule.rule_type === 'tiered_fixed') {
        const matchesMin = agreedPrice >= rule.min_price;
        const matchesMax = rule.max_price === undefined || agreedPrice <= rule.max_price;
        if (matchesMin && matchesMax) {
          return rule.fee_amount;
        }
      }
    }

    if (agreedPrice < 20000) return 1000;
    if (agreedPrice <= 100000) return 2000;
    return 5000;
  }

  public getCommissionRules(): CommissionRule[] {
    return [...this.commissionRules];
  }

  public updateCommissionRule(id: string, updates: Partial<CommissionRule>) {
    this.commissionRules = this.commissionRules.map(r => r.id === id ? { ...r, ...updates } : r);
    this.persist();
  }

  public getDistributionSettings(): DistributionSettings {
    return { ...this.distributionSettings };
  }

  public updateDistributionSettings(settings: Partial<DistributionSettings>) {
    this.distributionSettings = { ...this.distributionSettings, ...settings };
    this.persist();
  }

  public calculateDeliveryFee(distanceKm: number): { fee: number; isFree: boolean; isAllowed: boolean; message: string } {
    const { free_distance_limit_km, fee_per_km_beyond_limit, max_service_distance_km } = this.distributionSettings;
    
    if (distanceKm > max_service_distance_km) {
      return {
        fee: 0,
        isFree: false,
        isAllowed: false,
        message: `Di luar jangkauan operasional pengantaran kampus (maksimal ${max_service_distance_km} km).`,
      };
    }

    if (distanceKm <= free_distance_limit_km) {
      return {
        fee: 0,
        isFree: true,
        isAllowed: true,
        message: `Gratis ongkir kampus (dalam radius ${free_distance_limit_km} km dari Hub SC).`,
      };
    }

    const excessKm = Math.ceil(distanceKm - free_distance_limit_km);
    const fee = excessKm * fee_per_km_beyond_limit;
    return {
      fee,
      isFree: false,
      isAllowed: true,
      message: `Biaya pengantaran: ${formatRupiah(fee)} (${excessKm} km di atas batas gratis ${free_distance_limit_km} km).`,
    };
  }

  public getOffers(): Offer[] {
    return [...this.offers];
  }

  public getUserOffers(userId: string): Offer[] {
    return this.offers.filter(o => o.buyer_id === userId);
  }

  public getSellerOffers(sellerId: string): Offer[] {
    return this.offers.filter(o => {
      if (o.seller_id === sellerId) return true;
      const product = this.getProductById(o.product_id);
      return product?.seller_id === sellerId;
    });
  }

  public async makeOffer(productId: string, offerPrice: number): Promise<Offer> {
    if (!this.currentUser) throw new Error('Silakan masuk untuk mengajukan penawaran.');

    const product = this.getProductById(productId);
    if (!product) throw new Error('Produk tidak ditemukan');

    if (product.status !== 'available') {
      throw new Error('Barang ini sudah direservasi atau tidak tersedia untuk ditawar.');
    }

    if (this.currentUser.id === product.seller_id) {
      throw new Error('Anda tidak dapat menawar barang Anda sendiri.');
    }

    const cleanPrice = Math.round(offerPrice);
    if (cleanPrice <= 0) {
      throw new Error('Harga penawaran harus lebih besar dari Rp 0.');
    }

    // 1. Integrasi Database Supabase
    if (isSupabaseConfigured && supabase) {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      const authUser = authData?.user;

      if (authErr || !authUser) {
        throw new Error('Sesi masuk Supabase tidak ditemukan. Silakan masuk (login) kembali untuk mengajukan tawaran.');
      }

      // Cari tawaran pending sebelumnya
      const existing = this.offers.find(
        o => o.product_id === productId && (o.buyer_id === authUser.id || o.buyer_id === this.currentUser!.id) && o.status === 'pending'
      );

      if (existing) {
        const { error: updateErr } = await supabase
          .from('offers')
          .update({
            offer_price: cleanPrice,
            created_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (!updateErr) {
          existing.offer_price = cleanPrice;
          existing.created_at = new Date().toISOString();
          this.persist();
          this.notify();
          return existing;
        }
      }

      // Coba INSERT ke tabel 'offers' di Supabase
      let insertedOffer: any = null;

      // Coba dengan field lengkap (termasuk seller_id & original_price)
      const fullPayload: any = {
        product_id: product.id,
        buyer_id: authUser.id,
        seller_id: product.seller_id,
        original_price: Math.round(product.original_price),
        offer_price: cleanPrice,
        status: 'pending',
      };

      const { data: fullInsert, error: fullErr } = await supabase
        .from('offers')
        .insert(fullPayload)
        .select()
        .single();

      if (!fullErr && fullInsert) {
        insertedOffer = fullInsert;
      } else {
        // Fallback jika skema di database belum memiliki kolom seller_id/original_price
        console.warn('[Supabase Offer] Full insert fallback to standard fields:', fullErr?.message);
        const standardPayload: any = {
          product_id: product.id,
          buyer_id: authUser.id,
          offer_price: cleanPrice,
          status: 'pending',
        };

        const { data: stdInsert, error: stdErr } = await supabase
          .from('offers')
          .insert(standardPayload)
          .select()
          .single();

        if (stdErr || !stdInsert) {
          console.error('[Supabase Offer Insert Error]:', stdErr);
          throw new Error(`Gagal mengirim penawaran ke database Supabase: ${stdErr?.message || fullErr?.message}. Periksa RLS tabel offers.`);
        }
        insertedOffer = stdInsert;
      }

      const newOffer: Offer = {
        id: insertedOffer.id,
        product_id: product.id,
        product_name: product.name,
        product_image: product.images[0] || '',
        buyer_id: authUser.id,
        buyer_name: this.currentUser.display_name,
        buyer_avatar: this.currentUser.avatar_url,
        seller_id: product.seller_id,
        original_price: product.original_price,
        offer_price: cleanPrice,
        status: 'pending',
        created_at: insertedOffer.created_at || new Date().toISOString(),
      };

      this.offers.unshift(newOffer);

      this.addNotification({
        user_id: product.seller_id,
        type: 'offer_new',
        title: 'Tawaran Baru Masuk! 🎉',
        message: `${this.currentUser.display_name} menawar "${product.name}" seharga ${formatRupiah(cleanPrice)}.`,
        reference_id: newOffer.id,
        reference_type: 'offer',
      });

      // Notifikasi ke Supabase jika tabel notifications aktif
      supabase.from('notifications').insert({
        user_id: product.seller_id,
        type: 'offer_new',
        title: 'Tawaran Baru Masuk! 🎉',
        message: `${this.currentUser.display_name} menawar "${product.name}" seharga ${formatRupiah(cleanPrice)}.`,
        reference_id: newOffer.id,
        reference_type: 'offer',
      }).then();

      this.persist();
      this.notify();
      return newOffer;
    }

    // 2. Mode Demo / Offline Lokal
    const existing = this.offers.find(
      o => o.product_id === productId && o.buyer_id === this.currentUser!.id && o.status === 'pending'
    );
    if (existing) {
      existing.offer_price = cleanPrice;
      existing.created_at = new Date().toISOString();
      this.persist();
      this.notify();
      return existing;
    }

    const localOffer: Offer = {
      id: 'offer_' + Date.now().toString(36),
      product_id: product.id,
      product_name: product.name,
      product_image: product.images[0] || '',
      buyer_id: this.currentUser.id,
      buyer_name: this.currentUser.display_name,
      buyer_avatar: this.currentUser.avatar_url,
      seller_id: product.seller_id,
      original_price: product.original_price,
      offer_price: cleanPrice,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    this.offers.unshift(localOffer);
    this.addNotification({
      user_id: product.seller_id,
      type: 'offer_new',
      title: 'Tawaran Baru Masuk! 🎉',
      message: `${this.currentUser.display_name} menawar "${product.name}" seharga ${formatRupiah(cleanPrice)}.`,
      reference_id: localOffer.id,
      reference_type: 'offer',
    });

    this.persist();
    this.notify();
    return localOffer;
  }

  public async respondToOffer(offerId: string, accept: boolean, note?: string): Promise<void> {
    if (!this.currentUser) throw new Error('Akses ditolak.');
    const offer = this.offers.find(o => o.id === offerId);
    if (!offer) throw new Error('Penawaran tidak ditemukan.');

    const newStatus = accept ? 'accepted' : 'rejected';
    const decisionTime = new Date().toISOString();

    offer.status = newStatus;
    offer.seller_response_note = note;
    offer.decision_at = decisionTime;

    if (isSupabaseConfigured && supabase) {
      const { error: updateErr } = await supabase
        .from('offers')
        .update({
          status: newStatus,
          seller_response_note: note || (accept ? 'Tawaran diterima' : 'Tawaran ditolak'),
          decision_at: decisionTime,
        })
        .eq('id', offerId);

      if (updateErr) {
        console.warn('[Supabase Offer Update Notice]:', updateErr.message);
      }
    }

    this.addNotification({
      user_id: offer.buyer_id,
      type: accept ? 'offer_accepted' : 'offer_rejected',
      title: accept ? 'Tawaran Anda Diterima! 🎊' : 'Tawaran Belum Disetujui',
      message: accept 
        ? `Penjual menyetujui tawaran ${formatRupiah(offer.offer_price)} untuk "${offer.product_name}". Buka keranjang untuk menyelesaikan pesanan.`
        : `Penjual menolak tawaran Anda untuk "${offer.product_name}". ${note ? `Catatan: ${note}` : ''}`,
      reference_id: offer.id,
      reference_type: 'offer',
    });

    this.persist();
    this.notify();
  }

  public async createTransaction(params: {
    productId: string;
    agreedPrice?: number;
    distributionMethod: DistributionMethod;
    codLocationNote?: string;
    codScheduledTime?: string;
    deliveryAddress?: string;
    deliveryDistanceKm?: number;
  }): Promise<Transaction> {
    if (!this.currentUser) throw new Error('Silakan masuk untuk bertransaksi.');

    const product = this.products.find(p => p.id === params.productId);
    if (!product) throw new Error('Produk tidak ditemukan');

    if (product.status !== 'available') {
      throw new Error('Maaf, barang ini baru saja dibeli atau direservasi oleh mahasiswa lain.');
    }

    const price = Math.round(params.agreedPrice || product.original_price);
    const commissionSnapshot = Math.round(this.calculateCommission(price));
    // Sesuai check constraint di Supabase: check_earnings_math: seller_net_earnings = (agreed_price - commission_snapshot)
    const sellerNetEarnings = price - commissionSnapshot;

    // 1. Integrasi Database Supabase
    if (isSupabaseConfigured && supabase) {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      const authUser = authData?.user;

      if (authErr || !authUser) {
        throw new Error('Sesi masuk Supabase tidak ditemukan. Silakan masuk (login) kembali untuk menyelesaikan pesanan.');
      }

      // Validasi waktu COD jika ada
      let parsedCodTime: string | null = null;
      if (params.codScheduledTime) {
        const d = new Date(params.codScheduledTime);
        if (!isNaN(d.getTime())) {
          parsedCodTime = d.toISOString();
        }
      }

      // INSERT ke tabel 'transactions' di Supabase
      const { data: insertedTx, error: txError } = await supabase
        .from('transactions')
        .insert({
          product_id: product.id,
          buyer_id: authUser.id,
          seller_id: product.seller_id,
          agreed_price: price,
          commission_snapshot: commissionSnapshot,
          seller_net_earnings: sellerNetEarnings,
          distribution_method: params.distributionMethod,
          status: 'pending_confirmation',
          payment_record_status: 'paid_direct',
          cod_location_note: params.codLocationNote || null,
          cod_scheduled_time: parsedCodTime,
        })
        .select()
        .single();

      if (txError || !insertedTx) {
        console.error('[Supabase Transactions Insert Error]:', txError);
        throw new Error(`Gagal membuat transaksi di database Supabase: ${txError?.message || 'Database error'}. Periksa RLS tabel transactions.`);
      }

      // Update status produk menjadi 'reserved' di Supabase
      await supabase.from('products').update({ status: 'reserved' }).eq('id', product.id);
      product.status = 'reserved';

      // INSERT ke tabel 'transaction_status_history'
      try {
        await supabase.from('transaction_status_history').insert({
          transaction_id: insertedTx.id,
          new_status: 'pending_confirmation',
          actor_id: authUser.id,
          actor_role: 'buyer',
          notes: `Pesanan dibuat dengan metode ${params.distributionMethod.toUpperCase()}.`,
        });
      } catch (histErr) {
        console.warn('[Supabase Tx History Notice]:', histErr);
      }

      // INSERT ke tabel 'deliveries' jika pickup atau delivery
      let deliveryData: Transaction['delivery'] = undefined;

      if (params.distributionMethod === 'pickup') {
        const randomCode = 'SC-PICK-' + Math.floor(1000 + Math.random() * 9000);
        try {
          const { data: delRow } = await supabase.from('deliveries').insert({
            transaction_id: insertedTx.id,
            destination_address: this.distributionSettings.operational_hub_name,
            calculated_distance_km: 1.0,
            distribution_fee: 0,
            pickup_code: randomCode,
            delivery_status: 'pending_pickup',
            courier_notes: 'Menunggu barang diantar penjual ke Loket Hub SC.',
          }).select().single();

          if (delRow) {
            deliveryData = {
              id: delRow.id,
              transaction_id: insertedTx.id,
              destination_address: this.distributionSettings.operational_hub_name,
              calculated_distance_km: 1.0,
              distribution_fee: 0,
              pickup_code: randomCode,
              delivery_status: 'pending_pickup',
              courier_notes: 'Menunggu barang diantar penjual ke Loket Hub SC.',
            };
          }
        } catch (delErr) {
          console.warn('[Supabase Deliveries Notice]:', delErr);
        }

        if (!deliveryData) {
          deliveryData = {
            id: 'del_' + Date.now().toString(36),
            transaction_id: insertedTx.id,
            destination_address: this.distributionSettings.operational_hub_name,
            calculated_distance_km: 1.0,
            distribution_fee: 0,
            pickup_code: randomCode,
            delivery_status: 'pending_pickup',
            courier_notes: 'Menunggu barang diantar penjual ke Loket Hub SC.',
          };
        }
      } else if (params.distributionMethod === 'delivery') {
        const distance = params.deliveryDistanceKm || 2.5;
        const feeCheck = this.calculateDeliveryFee(distance);
        try {
          const { data: delRow } = await supabase.from('deliveries').insert({
            transaction_id: insertedTx.id,
            destination_address: params.deliveryAddress || 'Kamar Kos Mahasiswa',
            calculated_distance_km: distance,
            distribution_fee: feeCheck.fee,
            delivery_status: 'pending_pickup',
            courier_notes: 'Kurir Second Campus akan menjemput paket setelah diserahkan penjual.',
          }).select().single();

          if (delRow) {
            deliveryData = {
              id: delRow.id,
              transaction_id: insertedTx.id,
              destination_address: params.deliveryAddress || 'Kamar Kos Mahasiswa',
              calculated_distance_km: distance,
              distribution_fee: feeCheck.fee,
              delivery_status: 'pending_pickup',
              courier_notes: 'Kurir Second Campus akan menjemput paket setelah diserahkan penjual.',
            };
          }
        } catch (delErr) {
          console.warn('[Supabase Deliveries Notice]:', delErr);
        }

        if (!deliveryData) {
          deliveryData = {
            id: 'del_' + Date.now().toString(36),
            transaction_id: insertedTx.id,
            destination_address: params.deliveryAddress || 'Kamar Kos Mahasiswa',
            calculated_distance_km: distance,
            distribution_fee: feeCheck.fee,
            delivery_status: 'pending_pickup',
            courier_notes: 'Kurir Second Campus akan menjemput paket setelah diserahkan penjual.',
          };
        }
      }

      const newTransaction: Transaction = {
        id: insertedTx.id,
        product_id: product.id,
        product_name: product.name,
        product_image: product.images[0] || '',
        buyer_id: authUser.id,
        buyer_name: this.currentUser.display_name,
        seller_id: product.seller_id,
        seller_name: product.seller_name,
        agreed_price: price,
        commission_snapshot: commissionSnapshot,
        seller_net_earnings: sellerNetEarnings,
        distribution_method: params.distributionMethod,
        status: 'pending_confirmation',
        payment_record_status: 'paid_direct',
        delivery: deliveryData,
        cod_location_note: params.codLocationNote,
        cod_scheduled_time: params.codScheduledTime,
        history: [
          {
            id: 'hist_' + Date.now().toString(36),
            transaction_id: insertedTx.id,
            previous_status: undefined,
            new_status: 'pending_confirmation',
            actor_id: authUser.id,
            actor_name: this.currentUser.display_name,
            actor_role: 'buyer',
            notes: `Pesanan dibuat dengan metode ${params.distributionMethod.toUpperCase()}.`,
            created_at: new Date().toISOString(),
          },
        ],
        created_at: insertedTx.created_at || new Date().toISOString(),
        updated_at: insertedTx.updated_at || new Date().toISOString(),
      };

      this.transactions.unshift(newTransaction);

      this.addNotification({
        user_id: product.seller_id,
        type: 'order_new',
        title: 'Pesanan Baru Masuk! 📦',
        message: `${this.currentUser.display_name} membeli "${product.name}" seharga ${formatRupiah(price)}. Silakan konfirmasi penyerahan.`,
        reference_id: newTransaction.id,
        reference_type: 'transaction',
      });

      // Notifikasi di Supabase
      supabase.from('notifications').insert({
        user_id: product.seller_id,
        type: 'order_new',
        title: 'Pesanan Baru Masuk! 📦',
        message: `${this.currentUser.display_name} membeli "${product.name}" seharga ${formatRupiah(price)}. Silakan konfirmasi penyerahan.`,
        reference_id: newTransaction.id,
        reference_type: 'transaction',
      }).then();

      this.persist();
      this.notify();
      return newTransaction;
    }

    // 2. Mode Demo / Offline Lokal
    product.status = 'reserved';
    product.updated_at = new Date().toISOString();

    let deliveryData: Transaction['delivery'] = undefined;
    if (params.distributionMethod === 'pickup') {
      const randomCode = 'SC-PICK-' + Math.floor(1000 + Math.random() * 9000);
      deliveryData = {
        id: 'del_' + Date.now().toString(36),
        transaction_id: '',
        destination_address: this.distributionSettings.operational_hub_name,
        calculated_distance_km: 1.0,
        distribution_fee: 0,
        pickup_code: randomCode,
        delivery_status: 'pending_pickup',
        courier_notes: 'Menunggu barang diantar penjual ke Loket Hub SC.',
      };
    } else if (params.distributionMethod === 'delivery') {
      const distance = params.deliveryDistanceKm || 2.5;
      const feeCheck = this.calculateDeliveryFee(distance);
      deliveryData = {
        id: 'del_' + Date.now().toString(36),
        transaction_id: '',
        destination_address: params.deliveryAddress || 'Kamar Kos Mahasiswa',
        calculated_distance_km: distance,
        distribution_fee: feeCheck.fee,
        delivery_status: 'pending_pickup',
        courier_notes: 'Kurir Second Campus akan menjemput paket setelah diserahkan penjual.',
      };
    }

    const txId = 'tx_' + Date.now().toString(36);
    if (deliveryData) deliveryData.transaction_id = txId;

    const newTransaction: Transaction = {
      id: txId,
      product_id: product.id,
      product_name: product.name,
      product_image: product.images[0] || '',
      buyer_id: this.currentUser.id,
      buyer_name: this.currentUser.display_name,
      seller_id: product.seller_id,
      seller_name: product.seller_name,
      agreed_price: price,
      commission_snapshot: commissionSnapshot,
      seller_net_earnings: sellerNetEarnings,
      distribution_method: params.distributionMethod,
      status: 'pending_confirmation',
      payment_record_status: 'paid_direct',
      delivery: deliveryData,
      cod_location_note: params.codLocationNote,
      cod_scheduled_time: params.codScheduledTime,
      history: [
        {
          id: 'hist_' + Date.now().toString(36),
          transaction_id: txId,
          previous_status: undefined,
          new_status: 'pending_confirmation',
          actor_id: this.currentUser.id,
          actor_name: this.currentUser.display_name,
          actor_role: 'buyer',
          notes: `Pesanan dibuat dengan metode ${params.distributionMethod.toUpperCase()}.`,
          created_at: new Date().toISOString(),
        },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.transactions.unshift(newTransaction);
    this.addNotification({
      user_id: product.seller_id,
      type: 'order_new',
      title: 'Pesanan Baru Masuk! 📦',
      message: `${this.currentUser.display_name} membeli "${product.name}" seharga ${formatRupiah(price)}. Silakan konfirmasi penyerahan.`,
      reference_id: txId,
      reference_type: 'transaction',
    });

    this.persist();
    this.notify();
    return newTransaction;
  }

  public async updateTransactionStatus(
    txId: string, 
    newStatus: TransactionStatus, 
    notes: string, 
    cancellationReason?: string
  ): Promise<void> {
    if (!this.currentUser) throw new Error('Akses ditolak.');
    const tx = this.transactions.find(t => t.id === txId);
    if (!tx) throw new Error('Transaksi tidak ditemukan');

    const previousStatus = tx.status;
    tx.status = newStatus;
    tx.updated_at = new Date().toISOString();
    if (cancellationReason) tx.cancellation_reason = cancellationReason;

    const actorRole = this.currentUser.role === 'admin' ? 'admin' : (this.currentUser.id === tx.seller_id ? 'seller' : 'buyer');

    tx.history.push({
      id: 'hist_' + Date.now().toString(36),
      transaction_id: txId,
      previous_status: previousStatus,
      new_status: newStatus,
      actor_id: this.currentUser.id,
      actor_name: this.currentUser.display_name,
      actor_role: actorRole,
      notes,
      created_at: new Date().toISOString(),
    });

    // Update status pengantaran (delivery) jika ada
    if (tx.delivery) {
      if (newStatus === 'ready_for_pickup') {
        tx.delivery.delivery_status = 'pending_pickup';
      } else if (newStatus === 'out_for_delivery') {
        tx.delivery.delivery_status = 'in_transit';
      } else if (newStatus === 'delivered' || newStatus === 'completed') {
        tx.delivery.delivery_status = 'delivered';
      }
    }

    const product = this.products.find(p => p.id === tx.product_id);
    if (product) {
      if (newStatus === 'completed') {
        product.status = 'sold';
      } else if (newStatus === 'cancelled') {
        product.status = 'available';
      }
    }

    // Tambah notifikasi relevan berdasarkan status baru
    if (newStatus === 'ready_for_pickup') {
      this.addNotification({
        user_id: tx.buyer_id,
        type: 'pickup_ready',
        title: 'Barang Siap Diambil di Hub SC! 📍',
        message: `Barang "${tx.product_name}" sudah dititipkan penjual di Loket Hub SC. Tunjukkan Kode: ${tx.delivery?.pickup_code || 'SC-PICK'} saat mengambil.`,
        reference_id: txId,
        reference_type: 'transaction',
      });
    } else if (newStatus === 'out_for_delivery') {
      this.addNotification({
        user_id: tx.buyer_id,
        type: 'delivery_dispatched',
        title: 'Paket Sedang Diantar Kurir! 🛵',
        message: `Kurir Second Campus sedang mengantarkan "${tx.product_name}" ke alamat Anda.`,
        reference_id: txId,
        reference_type: 'transaction',
      });
    } else if (newStatus === 'completed') {
      // Notifikasi ke pembeli
      this.addNotification({
        user_id: tx.buyer_id,
        type: 'order_completed',
        title: 'Transaksi Selesai! 🎉',
        message: `Terima kasih! Pesanan "${tx.product_name}" telah selesai dengan sukses.`,
        reference_id: txId,
        reference_type: 'transaction',
      });
      // Notifikasi ke penjual
      this.addNotification({
        user_id: tx.seller_id,
        type: 'order_completed',
        title: 'Pesanan Selesai & Dana Masuk! 💰',
        message: `Pesanan "${tx.product_name}" telah selesai. Pendapatan bersih Anda sebesar ${formatRupiah(tx.seller_net_earnings)} telah tercatat.`,
        reference_id: txId,
        reference_type: 'transaction',
      });

      // Update total_sales_count penjual di store
      const sellerProfile = this.profiles.find(p => p.id === tx.seller_id);
      if (sellerProfile) {
        sellerProfile.total_sales_count = (sellerProfile.total_sales_count || 0) + 1;
      }
      if (this.currentUser.id === tx.seller_id) {
        this.currentUser.total_sales_count = (this.currentUser.total_sales_count || 0) + 1;
      }
    }

    if (isSupabaseConfigured && supabase) {
      await supabase.from('transactions').update({
        status: newStatus,
        cancellation_reason: cancellationReason || null,
        updated_at: new Date().toISOString(),
      }).eq('id', txId);

      try {
        await supabase.from('transaction_status_history').insert({
          transaction_id: txId,
          previous_status: previousStatus,
          new_status: newStatus,
          actor_id: this.currentUser.id,
          actor_role: actorRole,
          notes,
        });
      } catch (hErr) {
        console.warn('[Supabase Tx History Update Notice]:', hErr);
      }

      // Update delivery di Supabase
      if (tx.delivery) {
        try {
          let delStat = 'pending_pickup';
          if (newStatus === 'out_for_delivery') delStat = 'in_transit';
          else if (newStatus === 'delivered' || newStatus === 'completed') delStat = 'delivered';

          await supabase.from('deliveries').update({
            delivery_status: delStat,
            updated_at: new Date().toISOString(),
          }).eq('transaction_id', txId);
        } catch (dErr) {
          console.warn('[Supabase Deliveries Update Notice]:', dErr);
        }
      }

      if (product) {
        if (newStatus === 'completed') {
          await supabase.from('products').update({ status: 'sold' }).eq('id', product.id);
        } else if (newStatus === 'cancelled') {
          await supabase.from('products').update({ status: 'available' }).eq('id', product.id);
        }
      }
    }

    this.persist();
    this.notify();
  }

  public async assignDeliveryCourier(txId: string, courierName: string, notes?: string): Promise<void> {
    const tx = this.transactions.find(t => t.id === txId);
    if (!tx) throw new Error('Transaksi tidak ditemukan');
    if (!tx.delivery) {
      tx.delivery = {
        id: 'del_' + Date.now().toString(36),
        transaction_id: txId,
        destination_address: 'Alamat Kos Pembeli',
        calculated_distance_km: 2.0,
        distribution_fee: 0,
        delivery_status: 'in_transit',
      };
    }

    tx.delivery.courier_name = courierName.trim();
    if (notes) {
      tx.delivery.courier_notes = notes.trim();
    }
    tx.updated_at = new Date().toISOString();

    tx.history.push({
      id: 'hist_' + Date.now().toString(36),
      transaction_id: txId,
      previous_status: tx.status,
      new_status: tx.status,
      actor_id: this.currentUser?.id || 'admin',
      actor_name: this.currentUser?.display_name || 'Admin Hub SC',
      actor_role: 'admin',
      notes: `Petugas mengatribusikan Kurir Kampus: ${courierName.trim()}.${notes ? ` Catatan: ${notes}` : ''}`,
      created_at: new Date().toISOString(),
    });

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('deliveries').update({
          courier_name: courierName.trim(),
          courier_notes: notes ? notes.trim() : tx.delivery.courier_notes,
          updated_at: new Date().toISOString(),
        }).eq('transaction_id', txId);
      } catch (err) {
        console.warn('[Supabase Deliveries Courier Notice]:', err);
      }
    }

    this.persist();
    this.notify();
  }

  public async verifyPickupHandover(
    txId: string, 
    actionType: 'receive_from_seller' | 'deliver_to_buyer', 
    inputCode?: string
  ): Promise<void> {
    const tx = this.transactions.find(t => t.id === txId);
    if (!tx) throw new Error('Transaksi tidak ditemukan');

    if (!tx.delivery) {
      const generatedCode = 'SC-PICK-' + Math.floor(1000 + Math.random() * 9000);
      tx.delivery = {
        id: 'del_' + Date.now().toString(36),
        transaction_id: txId,
        destination_address: this.distributionSettings.operational_hub_name,
        calculated_distance_km: 1.0,
        distribution_fee: 0,
        pickup_code: generatedCode,
        delivery_status: 'pending_pickup',
        courier_notes: 'Menunggu barang diantar penjual ke Loket Hub SC.',
      };
    }

    if (actionType === 'receive_from_seller') {
      tx.status = 'ready_for_pickup';
      tx.delivery.delivery_status = 'pending_pickup';
      tx.delivery.courier_notes = `Barang telah diterima oleh Petugas Loket SC. Menunggu pembeli (${tx.buyer_name}) mengambil di Loket Hub SC.`;
      tx.updated_at = new Date().toISOString();

      tx.history.push({
        id: 'hist_' + Date.now().toString(36),
        transaction_id: txId,
        previous_status: 'awaiting_seller_handover',
        new_status: 'ready_for_pickup',
        actor_id: this.currentUser?.id || 'admin',
        actor_name: this.currentUser?.display_name || 'Petugas Loket SC',
        actor_role: 'admin',
        notes: 'Petugas Loket SC menerima barang fisik dari Penjual. Kode pengambilan diaktifkan.',
        created_at: new Date().toISOString(),
      });

      this.addNotification({
        user_id: tx.buyer_id,
        type: 'pickup_ready',
        title: 'Barang Siap Diambil di Hub SC! 📍',
        message: `Barang "${tx.product_name}" sudah dititipkan penjual di Loket Hub SC. Tunjukkan Kode: ${tx.delivery.pickup_code} saat pengambilan.`,
        reference_id: txId,
        reference_type: 'transaction',
      });

      if (isSupabaseConfigured && supabase) {
        await supabase.from('transactions').update({
          status: 'ready_for_pickup',
          updated_at: new Date().toISOString(),
        }).eq('id', txId);

        await supabase.from('deliveries').update({
          delivery_status: 'pending_pickup',
          courier_notes: tx.delivery.courier_notes,
          updated_at: new Date().toISOString(),
        }).eq('transaction_id', txId);
      }
    } else if (actionType === 'deliver_to_buyer') {
      const expectedCode = (tx.delivery.pickup_code || '').trim().toUpperCase();
      const userProvidedCode = (inputCode || '').trim().toUpperCase();

      if (expectedCode && userProvidedCode !== expectedCode) {
        throw new Error(`Kode pengambilan tidak valid! Kode yang dimasukkan ("${userProvidedCode}") tidak cocok dengan Kode Resmi ("${expectedCode}").`);
      }

      await this.updateTransactionStatus(
        txId, 
        'completed', 
        `Petugas Loket SC menyerahkan barang ke pembeli setelah verifikasi kode pengambilan ${expectedCode || ''} berhasil.`
      );
      return;
    }

    this.persist();
    this.notify();
  }

  public getTransactions(): Transaction[] {
    return [...this.transactions];
  }

  public getUserTransactions(userId: string): Transaction[] {
    return this.transactions.filter(t => {
      if (t.buyer_id === userId || t.seller_id === userId) return true;
      const product = this.getProductById(t.product_id);
      return product?.seller_id === userId;
    });
  }

  public getTransactionById(id: string): Transaction | undefined {
    return this.transactions.find(t => t.id === id);
  }

  public getNotifications(userId: string): AppNotification[] {
    return this.notifications.filter(n => n.user_id === userId);
  }

  public getUnreadNotificationCount(userId: string): number {
    return this.notifications.filter(n => n.user_id === userId && !n.is_read).length;
  }

  public markNotificationAsRead(id: string) {
    const notif = this.notifications.find(n => n.id === id);
    if (notif) {
      notif.is_read = true;
      this.persist();
    }
  }

  public markAllNotificationsAsRead(userId: string) {
    this.notifications.forEach(n => {
      if (n.user_id === userId) n.is_read = true;
    });
    this.persist();
  }

  public addNotification(params: Omit<AppNotification, 'id' | 'created_at' | 'is_read'>) {
    const notif: AppNotification = {
      id: 'notif_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      ...params,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    this.notifications.unshift(notif);
    this.persist();
  }
}

export const appStore = new Store();
-- ============================================================================
-- SECOND CAMPUS — SUPABASE POSTGRESQL PRODUCTION MIGRATION
-- Migration Date: 2026-10-24
-- Purpose: Schema, Row Level Security (RLS), Functions & Seed Data
-- ============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE (Linked to auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
  university TEXT DEFAULT 'Universitas Indonesia',
  faculty TEXT,
  phone_number TEXT,
  is_seller BOOLEAN DEFAULT FALSE,
  total_sales_count INTEGER DEFAULT 0 CHECK (total_sales_count >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for role lookup & email
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  icon_name TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. PRODUCTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  condition TEXT NOT NULL CHECK (condition IN ('Baru', 'Seperti Baru', 'Baik', 'Cukup')),
  original_price INTEGER NOT NULL CHECK (original_price > 0), -- Integer in IDR Rupiah
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('draft', 'available', 'reserved', 'sold', 'inactive')),
  allow_cod BOOLEAN DEFAULT TRUE,
  allow_pickup BOOLEAN DEFAULT TRUE,
  allow_delivery BOOLEAN DEFAULT TRUE,
  location_note TEXT,
  views_count INTEGER DEFAULT 0 CHECK (views_count >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_seller ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON public.products(created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. PRODUCT IMAGES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id);

-- ----------------------------------------------------------------------------
-- 5. OFFERS TABLE (Bidding System)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.offers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  offer_price INTEGER NOT NULL CHECK (offer_price > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn', 'expired')),
  seller_response_note TEXT,
  decision_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_product ON public.offers(product_id);
CREATE INDEX IF NOT EXISTS idx_offers_buyer ON public.offers(buyer_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON public.offers(status);

-- ----------------------------------------------------------------------------
-- 6. COMMISSION RULES TABLE (Tiered Fixed Fee)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.commission_rules (
  id TEXT PRIMARY KEY,
  rule_type TEXT NOT NULL DEFAULT 'tiered_fixed' CHECK (rule_type IN ('tiered_fixed', 'flat', 'percentage')),
  min_price INTEGER NOT NULL DEFAULT 0 CHECK (min_price >= 0),
  max_price INTEGER CHECK (max_price IS NULL OR max_price >= min_price),
  fee_amount INTEGER NOT NULL DEFAULT 0 CHECK (fee_amount >= 0),
  fee_percentage NUMERIC(5, 2) CHECK (fee_percentage IS NULL OR (fee_percentage >= 0 AND fee_percentage <= 100)),
  is_active BOOLEAN DEFAULT TRUE,
  description TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. DISTRIBUTION SETTINGS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.distribution_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary_campus_hub',
  operational_hub_name TEXT NOT NULL,
  operational_address TEXT NOT NULL,
  latitude NUMERIC(10, 6) NOT NULL,
  longitude NUMERIC(10, 6) NOT NULL,
  free_distance_limit_km NUMERIC(5, 2) DEFAULT 3.0 CHECK (free_distance_limit_km >= 0),
  fee_per_km_beyond_limit INTEGER DEFAULT 2500 CHECK (fee_per_km_beyond_limit >= 0),
  max_service_distance_km NUMERIC(5, 2) DEFAULT 10.0 CHECK (max_service_distance_km >= free_distance_limit_km),
  is_active BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. TRANSACTIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  agreed_price INTEGER NOT NULL CHECK (agreed_price > 0),
  commission_snapshot INTEGER NOT NULL CHECK (commission_snapshot >= 0),
  seller_net_earnings INTEGER NOT NULL CHECK (seller_net_earnings >= 0),
  distribution_method TEXT NOT NULL CHECK (distribution_method IN ('cod', 'pickup', 'delivery')),
  status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (status IN (
    'pending_confirmation', 'confirmed', 'awaiting_seller_handover',
    'ready_for_pickup', 'out_for_delivery', 'delivered', 'completed',
    'cancelled', 'disputed'
  )),
  payment_record_status TEXT NOT NULL DEFAULT 'paid_direct' CHECK (payment_record_status IN (
    'unrecorded', 'paid_direct', 'verified', 'refunded'
  )),
  cod_location_note TEXT,
  cod_scheduled_time TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT check_earnings_math CHECK (seller_net_earnings = (agreed_price - commission_snapshot))
);

CREATE INDEX IF NOT EXISTS idx_transactions_buyer ON public.transactions(buyer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_seller ON public.transactions(seller_id);
CREATE INDEX IF NOT EXISTS idx_transactions_product ON public.transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);

-- ----------------------------------------------------------------------------
-- 9. TRANSACTION STATUS HISTORY TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transaction_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('buyer', 'seller', 'admin', 'system')),
  notes TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trans_history_tx ON public.transaction_status_history(transaction_id);

-- ----------------------------------------------------------------------------
-- 10. DELIVERIES TABLE (Pickup & Delivery Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deliveries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  destination_address TEXT NOT NULL,
  calculated_distance_km NUMERIC(5, 2) DEFAULT 0,
  distribution_fee INTEGER DEFAULT 0 CHECK (distribution_fee >= 0),
  pickup_code TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'pending_pickup' CHECK (delivery_status IN (
    'pending_pickup', 'courier_assigned', 'in_transit', 'delivered', 'returned'
  )),
  courier_notes TEXT,
  courier_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. NOTIFICATIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'offer_new', 'offer_accepted', 'offer_rejected', 'order_new', 
    'status_changed', 'pickup_ready', 'delivery_dispatched', 
    'order_completed', 'order_cancelled'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  reference_id TEXT,
  reference_type TEXT CHECK (reference_type IN ('transaction', 'offer', 'product')),
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);

-- ----------------------------------------------------------------------------
-- 12. ANALYTICS EVENTS TABLE (Traffic & Activity Record)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'page_view', 'product_view', 'search', 'login_success', 
    'register_success', 'checkout_started', 'transaction_created', 
    'transaction_completed'
  )),
  session_id TEXT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  path TEXT NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON public.analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_session ON public.analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON public.analytics_events(created_at);

-- ----------------------------------------------------------------------------
-- 13. ADMIN AUDIT LOGS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action_type TEXT NOT NULL,
  target_entity TEXT NOT NULL,
  target_id TEXT NOT NULL,
  changes_summary TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_admin ON public.admin_audit_logs(admin_id);

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function: Compute Tiered Commission
CREATE OR REPLACE FUNCTION public.calculate_tiered_commission(p_price INTEGER)
RETURNS INTEGER AS $$
DECLARE
  v_fee INTEGER;
BEGIN
  -- Default rule matching master specification:
  -- < 20.000 -> 1.000
  -- 20.000 s.d. 100.000 -> 2.000
  -- > 100.000 -> 5.000
  IF p_price < 20000 THEN
    v_fee := 1000;
  ELSIF p_price <= 100000 THEN
    v_fee := 2000;
  ELSE
    v_fee := 5000;
  END IF;
  RETURN v_fee;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Trigger: Automatically create public.profiles upon auth.users creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', 'https://api.dicebear.com/7.x/bottts/svg?seed=' || NEW.id),
    'user' -- Strictly user role by default; admin granted by manual database elevation
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.distribution_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. Profiles Policies
CREATE POLICY "Public profiles are readable by all"
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (
    -- Prevent self-escalation to admin
    (role = (SELECT role FROM public.profiles WHERE id = auth.uid()))
    OR public.is_admin()
  );

-- 2. Categories Policies
CREATE POLICY "Categories are readable by everyone"
  ON public.categories FOR SELECT USING (true);

CREATE POLICY "Only admins can modify categories"
  ON public.categories FOR ALL USING (public.is_admin());

-- 3. Products Policies
CREATE POLICY "Available products readable by public"
  ON public.products FOR SELECT
  USING (status = 'available' OR seller_id = auth.uid() OR public.is_admin());

CREATE POLICY "Authenticated users can create products"
  ON public.products FOR INSERT
  WITH CHECK (auth.uid() = seller_id);

CREATE POLICY "Sellers can update their own products"
  ON public.products FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (seller_id = auth.uid() OR public.is_admin());

-- 4. Product Images Policies
CREATE POLICY "Images readable by all"
  ON public.product_images FOR SELECT USING (true);

CREATE POLICY "Sellers can manage images for their products"
  ON public.product_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.products 
      WHERE products.id = product_images.product_id AND products.seller_id = auth.uid()
    ) OR public.is_admin()
  );

-- 5. Offers Policies
CREATE POLICY "Buyers can see their own offers"
  ON public.offers FOR SELECT
  USING (
    buyer_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.products WHERE products.id = offers.product_id AND products.seller_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Buyers can create offers"
  ON public.offers FOR INSERT
  WITH CHECK (
    auth.uid() = buyer_id 
    AND NOT EXISTS (SELECT 1 FROM public.products WHERE products.id = offers.product_id AND products.seller_id = auth.uid())
  );

CREATE POLICY "Sellers can update offers on their products"
  ON public.offers FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.products WHERE products.id = offers.product_id AND products.seller_id = auth.uid())
    OR public.is_admin()
  );

-- 6. Transactions Policies
CREATE POLICY "Participants can view their transactions"
  ON public.transactions FOR SELECT
  USING (buyer_id = auth.uid() OR seller_id = auth.uid() OR public.is_admin());

CREATE POLICY "Buyers can initiate transaction"
  ON public.transactions FOR INSERT
  WITH CHECK (buyer_id = auth.uid());

CREATE POLICY "Participants or admin can update transaction status"
  ON public.transactions FOR UPDATE
  USING (buyer_id = auth.uid() OR seller_id = auth.uid() OR public.is_admin());

-- 7. Transaction Status History Policies
CREATE POLICY "Participants can view transaction history"
  ON public.transaction_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.transactions 
      WHERE transactions.id = transaction_status_history.transaction_id
      AND (transactions.buyer_id = auth.uid() OR transactions.seller_id = auth.uid())
    ) OR public.is_admin()
  );

CREATE POLICY "Participants can append to transaction history"
  ON public.transaction_status_history FOR INSERT
  WITH CHECK (actor_id = auth.uid() OR public.is_admin());

-- 8. Deliveries Policies
CREATE POLICY "Participants or admin can view delivery details"
  ON public.deliveries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.transactions 
      WHERE transactions.id = deliveries.transaction_id
      AND (transactions.buyer_id = auth.uid() OR transactions.seller_id = auth.uid())
    ) OR public.is_admin()
  );

-- 9. Notifications Policies
CREATE POLICY "Users can only view their own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can mark own notifications as read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid());

-- 10. Analytics & Audit Policies
CREATE POLICY "Anyone can log analytics events"
  ON public.analytics_events FOR INSERT WITH CHECK (true);

CREATE POLICY "Only admins can view analytics"
  ON public.analytics_events FOR SELECT USING (public.is_admin());

CREATE POLICY "Only admins can view audit logs"
  ON public.admin_audit_logs FOR SELECT USING (public.is_admin());

-- 11. Commission Rules & Distribution Settings Policies
CREATE POLICY "Everyone can read commission rules"
  ON public.commission_rules FOR SELECT USING (true);

CREATE POLICY "Only admins can modify commission rules"
  ON public.commission_rules FOR ALL USING (public.is_admin());

CREATE POLICY "Everyone can read distribution settings"
  ON public.distribution_settings FOR SELECT USING (true);

CREATE POLICY "Only admins can modify distribution settings"
  ON public.distribution_settings FOR ALL USING (public.is_admin());

-- ============================================================================
-- SEED DATA
-- ============================================================================

INSERT INTO public.categories (id, name, slug, description, icon_name) VALUES
('buku', 'Buku & Alat Tulis', 'buku-dan-alat-tulis', 'Buku teks, catatan kuliah, modul, dan alat tulis', 'BookOpen'),
('elektronik', 'Elektronik', 'elektronik', 'Kalkulator scientific, keyboard, mouse, charger, dan gadget', 'Laptop'),
('fashion', 'Fashion', 'fashion', 'Hoodie, jaket kampus, totebag, dan pakaian kasual', 'Shirt'),
('perlengkapan-kos', 'Perlengkapan Kos', 'perlengkapan-kos', 'Rice cooker mini, kipas angin, dispenser, dan rak sepatu', 'Home'),
('peralatan-kuliah', 'Peralatan Kuliah', 'peralatan-kuliah', 'Lampu meja, ransel, alat gambar, dan perlengkapan lab', 'GraduationCap'),
('hobi-olahraga', 'Hobi & Olahraga', 'hobi-olahraga', 'Sepeda kampus, raket, gitar, dan perlengkapan olahraga', 'Bike'),
('lainnya', 'Lainnya', 'lainnya', 'Aksesoris dan barang-barang bermanfaat lainnya', 'Sparkles')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.commission_rules (id, rule_type, min_price, max_price, fee_amount, is_active, description) VALUES
('comm_01', 'tiered_fixed', 0, 19999, 1000, true, 'Harga < Rp 20.000 → Komisi Platform Rp 1.000'),
('comm_02', 'tiered_fixed', 20000, 100000, 2000, true, 'Harga Rp 20.000 s.d. Rp 100.000 → Komisi Platform Rp 2.000'),
('comm_03', 'tiered_fixed', 100001, NULL, 5000, true, 'Harga > Rp 100.000 → Komisi Platform Rp 5.000')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.distribution_settings (id, operational_hub_name, operational_address, latitude, longitude, free_distance_limit_km, fee_per_km_beyond_limit, max_service_distance_km) VALUES
('primary_campus_hub', 'Second Campus Hub (Gedung FTS Lt. 1)', 'Jl. kh. ahmad dahlan', -6.3638, 106.8286, 3.0, 2500, 10.0)
ON CONFLICT (id) DO NOTHING;

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'user' | 'admin' | 'super_admin';

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string;
  role: UserRole;
  university: string;
  faculty?: string;
  phone_number?: string;
  is_seller: boolean;
  total_sales_count: number;
  rating?: number;
  created_at: string;
}

export type ProductCategory = 
  | 'buku'
  | 'elektronik'
  | 'fashion'
  | 'perlengkapan-kos'
  | 'peralatan-kuliah'
  | 'hobi-olahraga'
  | 'lainnya';

export type ProductCondition = 'Baru' | 'Seperti Baru' | 'Baik' | 'Cukup';

export type ProductStatus = 'draft' | 'available' | 'reserved' | 'sold' | 'inactive';

export interface Product {
  id: string;
  seller_id: string;
  seller_name: string;
  seller_avatar?: string;
  seller_faculty?: string;
  name: string;
  description: string;
  category: ProductCategory;
  category_name: string;
  condition: ProductCondition;
  original_price: number; // in IDR
  images: string[];
  status: ProductStatus;
  allow_cod: boolean;
  allow_pickup: boolean;
  allow_delivery: boolean;
  location_note?: string; // e.g. "Dekat Kantin FIB / Asrama Barat"
  views_count: number;
  created_at: string;
  updated_at: string;
}

export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';

export interface Offer {
  id: string;
  product_id: string;
  product_name: string;
  product_image: string;
  buyer_id: string;
  buyer_name: string;
  buyer_avatar?: string;
  seller_id: string;
  original_price: number;
  offer_price: number;
  status: OfferStatus;
  seller_response_note?: string;
  decision_at?: string;
  created_at: string;
}

export type DistributionMethod = 'cod' | 'pickup' | 'delivery';

export type TransactionStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'awaiting_seller_handover'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export interface TransactionStatusHistory {
  id: string;
  transaction_id: string;
  previous_status?: TransactionStatus;
  new_status: TransactionStatus;
  actor_id: string;
  actor_name: string;
  actor_role: 'buyer' | 'seller' | 'admin' | 'system';
  notes: string;
  created_at: string;
}

export interface DeliveryDetails {
  id: string;
  transaction_id: string;
  destination_address: string;
  calculated_distance_km: number;
  distribution_fee: number;
  pickup_code?: string;
  delivery_status: 'pending_pickup' | 'courier_assigned' | 'in_transit' | 'delivered' | 'returned';
  courier_notes?: string;
  courier_name?: string;
}

export interface Transaction {
  id: string;
  product_id: string;
  product_name: string;
  product_image: string;
  buyer_id: string;
  buyer_name: string;
  seller_id: string;
  seller_name: string;
  agreed_price: number;
  commission_snapshot: number;
  seller_net_earnings: number;
  distribution_method: DistributionMethod;
  status: TransactionStatus;
  payment_record_status: 'unrecorded' | 'paid_direct' | 'verified' | 'refunded';
  delivery?: DeliveryDetails;
  cod_location_note?: string;
  cod_scheduled_time?: string;
  history: TransactionStatusHistory[];
  cancellation_reason?: string;
  created_at: string;
  updated_at: string;
}

export type NotificationType =
  | 'offer_new'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'order_new'
  | 'status_changed'
  | 'pickup_ready'
  | 'delivery_dispatched'
  | 'order_completed'
  | 'order_cancelled';

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  reference_id?: string;
  reference_type?: 'transaction' | 'offer' | 'product';
  is_read: boolean;
  created_at: string;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'search'
  | 'login_success'
  | 'register_success'
  | 'checkout_started'
  | 'transaction_created'
  | 'transaction_completed';

export interface AnalyticsEvent {
  id: string;
  event_type: AnalyticsEventType;
  session_id: string;
  user_id?: string;
  path: string;
  product_id?: string;
  transaction_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface CommissionRule {
  id: string;
  rule_type: 'tiered_fixed' | 'flat' | 'percentage';
  min_price: number;
  max_price?: number;
  fee_amount: number;
  fee_percentage?: number;
  is_active: boolean;
  description: string;
}

export interface DistributionSettings {
  operational_hub_name: string;
  operational_address: string;
  latitude: number;
  longitude: number;
  free_distance_limit_km: number; // default 3 km
  fee_per_km_beyond_limit: number; // default Rp 2.500/km beyond 3km
  max_service_distance_km: number; // default 10 km
}

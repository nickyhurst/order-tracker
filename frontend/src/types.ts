export const statuses = [
  "Ordered",
  "Processing",
  "Partially Shipped",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;
export type Status = (typeof statuses)[number];
export interface Category {
  id: number;
  name: string;
  is_active: boolean;
}
export interface Item {
  id?: number;
  name: string;
  quantity: number;
  unit_price: string | null;
}
export interface Shipment {
  manual_only?: boolean;
  tracking?: {
    activity?: { message: string; location: string; at: string } | null;
    enabled: boolean;
    status: string;
    updated_utc: string | null;
    eta: string | null;
    delivered_on: string | null;
  } | null;
  id?: number;
  carrier: string;
  tracking_number: string;
  tracking_url: string;
  delivery_date: string | null;
}
export interface TrackingUsage {
  mode: "test" | "production";
  enabled: boolean;
  registrations: number;
  spent: number;
  rate: number;
  limit: number;
}
export interface OrderDraft {
  purchase_type_id: number;
  retailer: string;
  order_number: string;
  order_url: string;
  order_date: string;
  status: Status;
  estimated_delivery: string | null;
  actual_delivery: string | null;
  total: string | null;
  notes: string;
  items: Item[];
  shipments: Shipment[];
}
export interface Order extends OrderDraft {
  id: number;
  category: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}
export interface Session {
  environment: "test" | "production";
  trackingEnabled: boolean;
  user: { username: string } | null;
  csrf: string;
  currency: string;
}

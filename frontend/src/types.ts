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
  id?: number;
  carrier: string;
  tracking_number: string;
  tracking_url: string;
  delivery_date: string | null;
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
  user: { username: string } | null;
  csrf: string;
  currency: string;
}

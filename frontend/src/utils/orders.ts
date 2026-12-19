import type { OrderDraft, Status } from "../types";
import { today } from "./format";

export const emptyOrder = (category: number): OrderDraft => ({
  purchase_type_id: category,
  retailer: "",
  order_number: "",
  order_url: "",
  order_date: today(),
  status: "Ordered",
  estimated_delivery: null,
  actual_delivery: null,
  total: null,
  notes: "",
  items: [{ name: "", quantity: 1, unit_price: null }],
  shipments: [],
});

export const done = (status: Status) =>
  ["Delivered", "Cancelled", "Returned"].includes(status);

export function isWaiting(status: Status): boolean {
  return status === "Ordered" || status === "Processing";
}

export function isInTransit(status: Status): boolean {
  return (
    status === "Partially Shipped" ||
    status === "Shipped" ||
    status === "Out for Delivery"
  );
}

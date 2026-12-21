import type { Order } from "../types";
import { isInTransit, isWaiting } from "./orders";

export const columns = [
  ["retailer", "Retailer / order"],
  ["order_date", "Order date"],
  ["category", "Category"],
  ["items", "Items"],
  ["shipments", "Tracking"],
  ["status", "Status"],
  ["estimated_delivery", "Expected"],
  ["total", "Total"],
] as const;
export type OrderSort = { key: (typeof columns)[number][0]; asc: boolean };

export const emptyFilters = { query: "", status: "", category: "", month: "" };
export type Filters = typeof emptyFilters;

export function orderMonths(orders: readonly Order[]) {
  const months = new Set(orders.map((order) => order.order_date.slice(0, 7)));
  const formatter = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  });
  return [...months].sort().reverse().map((value) => ({
    value,
    label: formatter.format(new Date(value + "-01T00:00:00")),
  }));
}

function matchesStatus(order: Order, filter: string): boolean {
  if (filter === "waiting") return isWaiting(order.status);
  if (filter === "transit") return isInTransit(order.status);
  return !filter || order.status === filter;
}

function sortValue(order: Order, key: OrderSort["key"]): string | number {
  switch (key) {
    case "items":
      return order.items.reduce((sum, item) => sum + item.quantity, 0);
    case "shipments":
      return order.shipments.map((s) => s.tracking_number).join(" ");
    case "total":
      return Number(order.total ?? -1);
    default:
      return order[key] ?? "";
  }
}

export function visibleOrders(
  orders: readonly Order[],
  { query, status, category, month }: Filters,
  sort: OrderSort,
): Order[] {
  const search = query.toLowerCase();
  return orders
    .filter((order) => {
      if (month && !order.order_date.startsWith(month + "-")) return false;
      if (!matchesStatus(order, status)) return false;
      if (category && order.purchase_type_id !== Number(category)) return false;
      if (!search) return true;
      return [
        order.retailer,
        order.order_number,
        order.category,
        order.notes,
        ...order.items.map((item) => item.name),
        ...order.shipments.map((s) => s.tracking_number + " " + s.carrier),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);
    })
    .sort((a, b) => {
      const x = sortValue(a, sort.key);
      const y = sortValue(b, sort.key);
      const comparison =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true });
      return sort.asc ? comparison : -comparison;
    });
}

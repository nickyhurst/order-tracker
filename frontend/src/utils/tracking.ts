import type { Order, Shipment } from "../types";
import { done, isWaiting } from "./orders";

export function scanLabel(s: Shipment) {
  return s.tracking?.status.replaceAll("_", " ") ?? "";
}

// Only derive display values. Never write an inferred status over the owner's data.
export function trackedOrder(order: Order): Order {
  if (done(order.status) || !order.shipments.some((s) => s.tracking?.enabled))
    return order;
  const scans = order.shipments.map((s) =>
    s.tracking?.enabled ? s.tracking : null,
  );
  const states = scans.map((scan, i) =>
    order.shipments[i].delivery_date ? "delivered" : scan?.status,
  );
  const delivered = states.every((s) => s === "delivered");
  const moving = states.filter(
    (s) =>
      s &&
      [
        "in_transit",
        "out_for_delivery",
        "available_for_pickup",
        "delivered",
      ].includes(s),
  );
  const result = { ...order };
  if (delivered) {
    result.status = "Delivered";
    const dates = scans.map(
      (s, i) => order.shipments[i].delivery_date || s?.delivered_on,
    );
    if (dates.every(Boolean))
      result.actual_delivery = dates.sort().at(-1) ?? null;
  } else if (moving.length === states.length) {
    result.status = states.every(
      (s) => s === "delivered" || s === "out_for_delivery",
    )
      ? "Out for Delivery"
      : "Shipped";
  } else if (moving.length && isWaiting(order.status)) {
    result.status = "Partially Shipped";
  }
  const estimates = scans.flatMap((s, i) =>
    states[i] !== "delivered" && s?.eta ? [s.eta] : [],
  );
  if (estimates.length) result.estimated_delivery = estimates.sort().at(-1)!;
  return result;
}

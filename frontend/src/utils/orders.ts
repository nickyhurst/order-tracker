import type { Order, OrderDraft, Shipment, Status } from "../types";
export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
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
export const formatMoney = (amount: string | null, currency: string) =>
  amount === null || amount === ""
    ? "—"
    : new Intl.NumberFormat(undefined, { style: "currency", currency }).format(
        Number(amount),
      );
export const formatDate = (date: string | null) =>
  date
    ? new Date(date + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
export const done = (status: Status) =>
  ["Delivered", "Cancelled", "Returned"].includes(status);
export function trackingLink(shipment: Shipment): string | undefined {
  if (shipment.tracking_url) return safeUrl(shipment.tracking_url);
  const id = encodeURIComponent(shipment.tracking_number);
  switch (shipment.carrier.toLowerCase()) {
    case "usps":
      return "https://tools.usps.com/go/TrackConfirmAction?tLabels=" + id;
    case "ups":
      return "https://www.ups.com/track?tracknum=" + id;
    case "fedex":
      return "https://www.fedex.com/fedextrack/?trknbr=" + id;
    case "dhl":
      return "https://www.dhl.com/us-en/home/tracking.html?tracking-id=" + id;
    default:
      return undefined;
  }
}
export function safeUrl(value: string): string | undefined {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}
function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text))
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function exportCsv(orders: Order[], currency: string) {
  const rows: unknown[][] = [
    [
      "Retailer",
      "Order number",
      "Order date",
      "Order page",
      "Category",
      "Status",
      "Estimated delivery",
      "Actual delivery",
      "Total",
      "Currency",
      "Items (JSON)",
      "Shipments (JSON)",
      "Notes",
      "Archived",
    ],
  ];
  for (const o of orders)
    rows.push([
      o.retailer,
      o.order_number,
      o.order_date,
      o.order_url,
      o.category,
      o.status,
      o.estimated_delivery,
      o.actual_delivery,
      o.total,
      currency,
      JSON.stringify(o.items),
      JSON.stringify(o.shipments),
      o.notes,
      o.archived ? "Yes" : "No",
    ]);
  const blob = new Blob(
    ["\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "orders-" + today() + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

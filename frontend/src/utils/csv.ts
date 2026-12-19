import type { Order } from "../types";
import { today } from "./format";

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

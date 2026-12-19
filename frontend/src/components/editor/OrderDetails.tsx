import { External, Field } from "../UI";
import {
  statuses,
  type Category,
  type Order,
  type OrderDraft,
  type Status,
} from "../../types";
import { safeUrl } from "../../utils/links";

export default function OrderDetails({
  draft,
  order,
  categories,
  currency,
  set,
}: {
  draft: OrderDraft;
  order?: Order;
  categories: Category[];
  currency: string;
  set: <K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) => void;
}) {
  return (
    <section className="panel form-panel">
      <h2>Order details</h2>
      <div className="fields">
        <Field label="Retailer *">
          <input
            required
            maxLength={160}
            value={draft.retailer}
            onChange={(e) => set("retailer", e.target.value)}
            placeholder="e.g. Bandcamp"
          />
        </Field>
        <Field label="Order number">
          <input
            maxLength={160}
            value={draft.order_number}
            onChange={(e) => set("order_number", e.target.value)}
          />
        </Field>
        <Field label="Purchase type *">
          <select
            required
            value={draft.purchase_type_id || ""}
            onChange={(e) => set("purchase_type_id", Number(e.target.value))}
          >
            <option value="" disabled>
              Select a category
            </option>
            {categories
              .filter((c) => c.is_active || c.id === order?.purchase_type_id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {!c.is_active ? " (inactive)" : ""}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Order date *">
          <input
            type="date"
            required
            value={draft.order_date}
            onChange={(e) => set("order_date", e.target.value)}
          />
        </Field>
        <Field label="Website order page" wide>
          <input
            type="url"
            maxLength={2048}
            value={draft.order_url}
            onChange={(e) => set("order_url", e.target.value)}
            placeholder="https://…"
          />
          {safeUrl(draft.order_url) && (
            <External href={safeUrl(draft.order_url)}>Open order page</External>
          )}
        </Field>
        <Field
          label={
            order?.shipments.some((s) => s.tracking?.enabled)
              ? "Manual status (pause tracking to override)"
              : "Status"
          }
        >
          <select
            value={draft.status}
            onChange={(e) => set("status", e.target.value as Status)}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label={"Total (" + currency + ")"}>
          <input
            type="number"
            min="0"
            max="9999999999.99"
            step=".01"
            value={draft.total ?? ""}
            onChange={(e) => set("total", e.target.value || null)}
          />
        </Field>
        <Field label="Estimated delivery">
          <input
            type="date"
            value={draft.estimated_delivery ?? ""}
            onChange={(e) => set("estimated_delivery", e.target.value || null)}
          />
        </Field>
        <Field label="Actual delivery">
          <input
            type="date"
            value={draft.actual_delivery ?? ""}
            onChange={(e) => set("actual_delivery", e.target.value || null)}
          />
        </Field>
      </div>
    </section>
  );
}

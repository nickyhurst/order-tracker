import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { Badge, ErrorMessage, External, Field, Icon } from "../components/UI";
import type { Category, Order, OrderDraft, Shipment, Status } from "../types";
import { statuses } from "../types";
import { emptyOrder, safeUrl, trackingLink } from "../utils/orders";
export default function OrderEditor({
  order,
  categories,
  onSaved,
  onDeleted,
  currency,
}: {
  order?: Order;
  categories: Category[];
  onSaved: (o: Order) => void;
  onDeleted: (id: number) => void;
  currency: string;
}) {
  const [draft, setDraft] = useState<OrderDraft>(() =>
    order
      ? structuredClone(order)
      : emptyOrder(categories.find((c) => c.is_active)?.id ?? 0),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const navigate = useNavigate();
  const set = <K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const o = await api.saveOrder(draft, order?.id);
      onSaved(o);
      navigate(o.archived ? "/archive" : "/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function archive() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const o = await api.archive(order.id, !order.archived);
      onSaved(o);
      navigate(o.archived ? "/archive" : "/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !order ||
      !confirm("Permanently delete this order and all its items and shipments?")
    )
      return;
    setBusy(true);
    try {
      await api.remove(order.id);
      onDeleted(order.id);
      navigate(order.archived ? "/archive" : "/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const updateItem = (i: number, patch: Partial<OrderDraft["items"][number]>) =>
    set(
      "items",
      draft.items.map((v, j) => (i === j ? { ...v, ...patch } : v)),
    );
  const updateShipment = (i: number, patch: Partial<Shipment>) =>
    set(
      "shipments",
      draft.shipments.map((v, j) => (i === j ? { ...v, ...patch } : v)),
    );
  return (
    <>
      <Link className="back" to={order?.archived ? "/archive" : "/"}>
        <Icon name="arrow" /> Back to orders
      </Link>
      <div className="page-head">
        <div>
          <h1>{order ? "Edit order" : "New order"}</h1>
          <p>
            {order
              ? order.retailer
              : "Record a purchase and add tracking details when available."}
          </p>
        </div>
        {order && <Badge status={order.status} />}
      </div>
      <ErrorMessage message={error} />
      <form onSubmit={submit} className="editor">
        <fieldset disabled={busy}>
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
                  onChange={(e) =>
                    set("purchase_type_id", Number(e.target.value))
                  }
                >
                  <option value="" disabled>
                    Select a category
                  </option>
                  {categories
                    .filter(
                      (c) => c.is_active || c.id === order?.purchase_type_id,
                    )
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
                  <External href={safeUrl(draft.order_url)}>
                    Open order page
                  </External>
                )}
              </Field>
              <Field label="Status">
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
                  onChange={(e) =>
                    set("estimated_delivery", e.target.value || null)
                  }
                />
              </Field>
              <Field label="Actual delivery">
                <input
                  type="date"
                  value={draft.actual_delivery ?? ""}
                  onChange={(e) =>
                    set("actual_delivery", e.target.value || null)
                  }
                />
              </Field>
            </div>
          </section>
          <section className="panel form-panel">
            <div className="section-head">
              <div>
                <h2>Items purchased</h2>
                <p className="muted">
                  Add each product included in this order.
                </p>
              </div>
              <button
                type="button"
                className="button"
                disabled={draft.items.length >= 200}
                onClick={() =>
                  set("items", [
                    ...draft.items,
                    { name: "", quantity: 1, unit_price: null },
                  ])
                }
              >
                <Icon name="plus" /> Add item
              </button>
            </div>
            {draft.items.map((item, i) => (
              <div className="item-line" key={i}>
                <Field label={"Item " + (i + 1) + " *"}>
                  <input
                    required
                    maxLength={255}
                    value={item.name}
                    onChange={(e) => updateItem(i, { name: e.target.value })}
                    placeholder="Item name"
                  />
                </Field>
                <Field label="Quantity *">
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    step="1"
                    required
                    value={item.quantity || ""}
                    onChange={(e) =>
                      updateItem(i, { quantity: Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label={"Unit price (" + currency + ")"}>
                  <input
                    type="number"
                    min="0"
                    max="9999999999.99"
                    step=".01"
                    value={item.unit_price ?? ""}
                    onChange={(e) =>
                      updateItem(i, { unit_price: e.target.value || null })
                    }
                  />
                </Field>
                <button
                  type="button"
                  className="button danger"
                  disabled={draft.items.length === 1}
                  onClick={() =>
                    set(
                      "items",
                      draft.items.filter((_, j) => j !== i),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
          <section className="panel form-panel">
            <div className="section-head">
              <div>
                <h2>Shipments</h2>
                <p className="muted">
                  Optional — add more than one tracking number if needed.
                </p>
              </div>
              <button
                type="button"
                className="button"
                disabled={draft.shipments.length >= 100}
                onClick={() =>
                  set("shipments", [
                    ...draft.shipments,
                    {
                      carrier: "",
                      tracking_number: "",
                      tracking_url: "",
                      delivery_date: null,
                    },
                  ])
                }
              >
                <Icon name="plus" /> Add shipment
              </button>
            </div>
            {draft.shipments.map((s, i) => (
              <div className="shipment" key={i}>
                <div className="section-head">
                  <h3>Shipment {i + 1}</h3>
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() =>
                      set(
                        "shipments",
                        draft.shipments.filter((_, j) => i !== j),
                      )
                    }
                  >
                    Remove shipment
                  </button>
                </div>
                <div className="fields">
                  <Field label="Carrier">
                    <input
                      list="carriers"
                      maxLength={100}
                      value={s.carrier}
                      onChange={(e) =>
                        updateShipment(i, { carrier: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Tracking number *">
                    <input
                      required
                      maxLength={255}
                      value={s.tracking_number}
                      onChange={(e) =>
                        updateShipment(i, { tracking_number: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Tracking page override">
                    <input
                      type="url"
                      maxLength={2048}
                      value={s.tracking_url}
                      onChange={(e) =>
                        updateShipment(i, { tracking_url: e.target.value })
                      }
                    />
                    {s.tracking_number && trackingLink(s) && (
                      <External href={trackingLink(s)}>Track package</External>
                    )}
                  </Field>
                  <Field label="Delivered date">
                    <input
                      type="date"
                      value={s.delivery_date ?? ""}
                      onChange={(e) =>
                        updateShipment(i, {
                          delivery_date: e.target.value || null,
                        })
                      }
                    />
                  </Field>
                </div>
              </div>
            ))}
            <datalist id="carriers">
              {[
                "USPS",
                "UPS",
                "FedEx",
                "DHL",
                "Amazon Logistics",
                "Royal Mail",
                "Other",
              ].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </section>
          <section className="panel form-panel">
            <h2>Notes</h2>
            <Field label="Additional information">
              <textarea
                rows={4}
                maxLength={12000}
                value={draft.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="Anything else about this order…"
              />
            </Field>
          </section>
          <div className="form-actions">
            {order && (
              <>
                <button
                  type="button"
                  className="button danger"
                  onClick={remove}
                >
                  Delete
                </button>
                <button type="button" className="button" onClick={archive}>
                  {order.archived ? "Restore" : "Archive"}
                </button>
              </>
            )}
            <span className="spacer" />
            <Link className="button" to={order?.archived ? "/archive" : "/"}>
              Cancel
            </Link>
            <button className="button primary" type="submit">
              {busy ? "Saving…" : "Save order"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

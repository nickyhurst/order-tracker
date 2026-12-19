import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useTracking } from "../hooks/useTracking";
import { Badge, ErrorMessage, Field, Icon } from "../components/UI";
import OrderDetails from "../components/editor/OrderDetails";
import OrderItems from "../components/editor/OrderItems";
import OrderShipments from "../components/editor/OrderShipments";
import OrderActions from "../components/editor/OrderActions";
import type { Category, Order, OrderDraft } from "../types";
import { emptyOrder } from "../utils/orders";
import { trackedOrder } from "../utils/tracking";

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
  const controls = useTracking(
    !!order?.shipments.some((s) => s.tracking !== undefined),
    onSaved,
  );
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
        {order && <Badge status={trackedOrder(order).status} />}
      </div>
      <ErrorMessage message={error} />
      <form onSubmit={submit} className="editor">
        <fieldset disabled={busy || !!controls.pending}>
          <OrderDetails
            draft={draft}
            order={order}
            categories={categories}
            currency={currency}
            set={set}
          />
          <OrderItems
            items={draft.items}
            currency={currency}
            onChange={(items) => set("items", items)}
          />
          <OrderShipments
            shipments={draft.shipments}
            order={order}
            controls={controls}
            onChange={(shipments) => set("shipments", shipments)}
          />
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
          <OrderActions
            order={order}
            busy={busy}
            onDelete={remove}
            onArchive={archive}
          />
        </fieldset>
      </form>
    </>
  );
}

import { useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { useTracking } from "../hooks/useTracking";
import { Icon, ErrorMessage } from "../components/UI";
import OrderCard from "../components/orders/OrderCard";
import OrderTable from "../components/orders/OrderTable";
import OrderFilters from "../components/orders/OrderFilters";
import OrderStatistics from "../components/orders/OrderStatistics";
import TrackingBudget from "../components/orders/TrackingBudget";
import {
  emptyFilters,
  orderMonths,
  visibleOrders,
  type OrderSort,
} from "../utils/orderList";
import type { Category, Order } from "../types";
import { trackedOrder } from "../utils/tracking";
import { exportCsv } from "../utils/csv";
import { done } from "../utils/orders";

const mobile = window.matchMedia(
  "(max-width: 700px), (max-width: 950px) and (pointer: coarse)",
);
function subscribeLayout(update: () => void) {
  mobile.addEventListener("change", update);
  return () => mobile.removeEventListener("change", update);
}

export default function Orders({
  trackingEnabled,
  onTrackingChanged,
  orders,
  categories,
  archive,
  currency,
}: {
  trackingEnabled?: boolean;
  onTrackingChanged: (order: Order) => void;
  orders: Order[];
  categories: Category[];
  archive: boolean;
  currency: string;
}) {
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState<OrderSort>({
    key: "order_date",
    asc: false,
  });
  const showCards = useSyncExternalStore(subscribeLayout, () => mobile.matches);
  const base = useMemo(
    () => orders.filter((o) => o.archived === archive).map(trackedOrder),
    [orders, archive],
  );
  const controls = useTracking(
    trackingEnabled ??
      base.some((o) => o.shipments.some((s) => s.tracking !== undefined)),
    onTrackingChanged,
  );
  const { usage } = controls;
  const months = useMemo(() => orderMonths(base), [base]);
  const visible = useMemo(
    () => visibleOrders(base, filters, sort),
    [base, filters, sort],
  );
  return (
    <>
      <div className="page-head orders-heading">
        <div>
          <h1>{archive ? "Archived orders" : "Orders"}</h1>
          <p>
            {archive
              ? "Review and restore your completed orders."
              : "Keep your purchases and deliveries in one place."}
          </p>
        </div>
        {!archive && usage?.enabled && <TrackingBudget usage={usage} />}
        <Link className="button primary" to="/orders/new">
          <Icon name="plus" /> New order
        </Link>
      </div>
      {!archive && (
        <OrderStatistics
          orders={base}
          status={filters.status}
          onSelect={(value) => setFilters({ ...filters, status: value })}
        />
      )}
      <ErrorMessage message={controls.trackingError} />
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{archive ? "Archive" : "Order history"}</h2>
            <span className="muted">
              {visible.length} of {base.length} orders
            </span>
          </div>
          <button
            className="button"
            disabled={!visible.length}
            onClick={() => exportCsv(visible, currency)}
          >
            <Icon name="download" /> Export CSV
          </button>
        </div>
        <OrderFilters
          months={months}
          categories={categories}
          filters={filters}
          onChange={setFilters}
          showCards={showCards}
          sort={sort}
          onSort={setSort}
        />
        {showCards ? (
          visible.length > 0 && (
            <div className="order-cards">
              {visible.map((order) => (
                <OrderCard
                  controls={controls}
                  key={order.id}
                  order={order}
                  currency={currency}
                />
              ))}
            </div>
          )
        ) : (
          <OrderTable
            orders={visible}
            currency={currency}
            controls={controls}
            sort={sort}
            onSort={setSort}
          />
        )}
        {!visible.length && (
          <div className="empty">
            <span className="empty-icon">
              <Icon name={archive ? "archive" : "box"} />
            </span>
            <h3>
              {base.length
                ? "No matching orders"
                : archive
                  ? "Nothing archived"
                  : "Start tracking your orders"}
            </h3>
            <p>
              {base.length
                ? "Try changing your search or filters."
                : archive
                  ? "Archived orders will appear here."
                  : "Add your first purchase to keep its details and tracking numbers handy."}
            </p>
            {!base.length && !archive && (
              <Link className="button primary" to="/orders/new">
                <Icon name="plus" /> Add order
              </Link>
            )}
          </div>
        )}
      </section>
      <div className="table-footer">
        {!archive && (
          <span>{base.filter((o) => !done(o.status)).length} open orders</span>
        )}
        <span>Reload for the latest saved shipment updates.</span>
      </div>
    </>
  );
}

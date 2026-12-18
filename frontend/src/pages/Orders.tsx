import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Icon, External } from "../components/UI";
import type { Category, Order } from "../types";
import { statuses } from "../types";
import {
  done,
  exportCsv,
  formatDate,
  formatMoney,
  trackingLink,
} from "../utils/orders";
type Key =
  | "retailer"
  | "order_date"
  | "category"
  | "status"
  | "total"
  | "estimated_delivery"
  | "items"
  | "shipments";
export default function Orders({
  orders,
  categories,
  archive,
  currency,
}: {
  orders: Order[];
  categories: Category[];
  archive: boolean;
  currency: string;
}) {
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [category, setCategory] = useState(""),
    [sort, setSort] = useState<{ key: Key; asc: boolean }>({
      key: "order_date",
      asc: false,
    });
  const base = orders.filter((o) => o.archived === archive);
  const rows = useMemo(
    () =>
      base
        .filter(
          (o) =>
            (!status ||
              status === "waiting" ||
              status === "transit" ||
              o.status === status) &&
            (!category || o.purchase_type_id === Number(category)) &&
            [
              o.retailer,
              o.order_number,
              o.category,
              o.notes,
              ...o.items.map((i) => i.name),
              ...o.shipments.map((s) => s.tracking_number + " " + s.carrier),
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) => {
          const v = (o: Order) =>
            sort.key === "items"
              ? o.items.reduce((n, i) => n + i.quantity, 0)
              : sort.key === "shipments"
                ? o.shipments.map((s) => s.tracking_number).join(" ")
                : sort.key === "total"
                  ? Number(o.total ?? -1)
                  : (o[sort.key] ?? "");
          const x = v(a),
            y = v(b);
          return (
            (typeof x === "number" && typeof y === "number"
              ? x - y
              : String(x).localeCompare(String(y), undefined, {
                  numeric: true,
                })) * (sort.asc ? 1 : -1)
          );
        }),
    [base, status, category, query, sort],
  );
  const stats = [
    {
      label: "Active orders",
      count: base.length,
      icon: "box" as const,
      filter: "",
    },
    {
      label: "Awaiting shipment",
      count: base.filter((o) => ["Ordered", "Processing"].includes(o.status))
        .length,
      icon: "clock" as const,
      filter: "waiting",
    },
    {
      label: "In transit",
      count: base.filter((o) =>
        ["Partially Shipped", "Shipped", "Out for Delivery"].includes(o.status),
      ).length,
      icon: "truck" as const,
      filter: "transit",
    },
    {
      label: "Delivered",
      count: base.filter((o) => o.status === "Delivered").length,
      icon: "check" as const,
      filter: "Delivered",
    },
  ];
  const visible = rows.filter((o) =>
    status === "waiting"
      ? ["Ordered", "Processing"].includes(o.status)
      : status === "transit"
        ? ["Partially Shipped", "Shipped", "Out for Delivery"].includes(
            o.status,
          )
        : true,
  );
  // Group filters are applied during the initial filter as well.
  function header(label: string, key: Key) {
    return (
      <th
        aria-sort={
          sort.key === key ? (sort.asc ? "ascending" : "descending") : "none"
        }
      >
        <button
          className="sort"
          onClick={() =>
            setSort({ key, asc: sort.key === key ? !sort.asc : true })
          }
        >
          {label}
          <span>{sort.key === key ? (sort.asc ? "↑" : "↓") : "↕"}</span>
        </button>
      </th>
    );
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{archive ? "Archived orders" : "Orders"}</h1>
          <p>
            {archive
              ? "Review and restore your completed orders."
              : "Keep your purchases and deliveries in one place."}
          </p>
        </div>
        <Link className="button primary" to="/orders/new">
          <Icon name="plus" /> New order
        </Link>
      </div>
      {!archive && (
        <div className="stats">
          {stats.map((s) => (
            <button
              key={s.label}
              className={"stat" + (status === s.filter ? " selected" : "")}
              onClick={() => setStatus(s.filter)}
            >
              <span className="stat-icon">
                <Icon name={s.icon} />
              </span>
              <span className="stat-label">{s.label}</span>
              <strong>{s.count}</strong>
            </button>
          ))}
        </div>
      )}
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
        <div className="toolbar">
          <div className="search">
            <Icon name="search" />
            <input
              aria-label="Search orders"
              placeholder="Search orders, items, tracking numbers…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="waiting">Awaiting shipment</option>
            <option value="transit">In transit</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filter category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            className="text-button"
            onClick={() => {
              setQuery("");
              setStatus("");
              setCategory("");
            }}
          >
            Clear
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {header("Retailer / order", "retailer")}
                {header("Order date", "order_date")}
                {header("Category", "category")}
                {header("Items", "items")}
                {header("Tracking", "shipments")}
                {header("Status", "status")}
                {header("Expected", "estimated_delivery")}
                {header("Total", "total")}
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link className="retailer" to={"/orders/" + o.id}>
                      {o.retailer}
                    </Link>
                    <small>{o.order_number || "No order number"}</small>
                  </td>
                  <td>{formatDate(o.order_date)}</td>
                  <td>
                    <span className="category">{o.category}</span>
                  </td>
                  <td>
                    <span className="item-name">{o.items[0]?.name}</span>
                    <small>
                      {o.items.reduce((n, i) => n + i.quantity, 0)} item(s)
                    </small>
                  </td>
                  <td>
                    {o.shipments.length ? (
                      <>
                        <External href={trackingLink(o.shipments[0])}>
                          {o.shipments[0].carrier || "Track package"}
                        </External>
                        <small className="tracking">
                          {o.shipments[0].tracking_number}
                        </small>
                        {o.shipments.length > 1 && (
                          <small>+{o.shipments.length - 1} more</small>
                        )}
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                  <td>{formatDate(o.estimated_delivery)}</td>
                  <td className="money">{formatMoney(o.total, currency)}</td>
                  <td>
                    <Link className="text-button" to={"/orders/" + o.id}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
        <span>Shipment statuses are updated manually.</span>
      </div>
    </>
  );
}

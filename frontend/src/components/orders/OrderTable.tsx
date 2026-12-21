import { useState } from "react";
import { ItemCount, ItemList } from "./HistoryItems";
import { Link } from "react-router-dom";
import type { TrackingControls } from "../../hooks/useTracking";
import { ShipmentActivity } from "../tracking/ShipmentActivity";
import { TrackingButton } from "../tracking/TrackingButton";
import { Badge, External } from "../UI";
import type { Order } from "../../types";
import { formatDate, formatMoney } from "../../utils/format";
import { trackingLink } from "../../utils/links";
import { columns, type OrderSort } from "../../utils/orderList";

export default function OrderTable({
  orders,
  currency,
  controls,
  sort,
  onSort,
}: {
  orders: Order[];
  currency: string;
  controls: TrackingControls;
  sort: OrderSort;
  onSort: (sort: OrderSort) => void;
}) {
  function header(label: string, key: OrderSort["key"]) {
    return (
      <th
        key={key}
        aria-sort={
          sort.key === key ? (sort.asc ? "ascending" : "descending") : "none"
        }
      >
        <button
          className="sort"
          onClick={() =>
            onSort({ key, asc: sort.key === key ? !sort.asc : true })
          }
        >
          {label}
          <span>{sort.key === key ? (sort.asc ? "↑" : "↓") : "↕"}</span>
        </button>
      </th>
    );
  }
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map(([key, label]) => header(label, key))}
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <OrderRow key={o.id} order={o} currency={currency} controls={controls} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderRow({
  order: o,
  currency,
  controls,
}: {
  order: Order;
  currency: string;
  controls: TrackingControls;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <tr>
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
          <ItemCount order={o} expanded={expanded} onToggle={() => setExpanded(!expanded)} />
        </td>
        <td>
          {o.shipments.length ? (
            o.shipments.map((shipment, index) => (
              <div className="table-shipment" key={shipment.id ?? index}>
                <External href={trackingLink(shipment)}>
                  {shipment.carrier || "Track package"}
                </External>
                <small
                  className="tracking"
                  title={shipment.tracking_number}
                >
                  {shipment.tracking_number}
                </small>
                <ShipmentActivity
                  shipment={shipment}
                  controls={controls}
                />
                <TrackingButton
                  order={o}
                  shipment={shipment}
                  controls={controls}
                />
              </div>
            ))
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
      {expanded && o.items.length > 1 && (
        <tr className="item-details">
          <td colSpan={columns.length + 1}>
            <ItemList order={o} currency={currency} />
          </td>
        </tr>
      )}
    </>
  );
}

import { useState } from "react";
import { ItemCount, ItemList } from "./HistoryItems";
import { Link } from "react-router-dom";
import type { TrackingControls } from "../../hooks/useTracking";
import { ShipmentActivity } from "../tracking/ShipmentActivity";
import { TrackingButton } from "../tracking/TrackingButton";
import { Badge, External } from "../UI";
import type { Order } from "../../types";
import { done } from "../../utils/orders";
import { formatDate, formatMoney } from "../../utils/format";
import { trackingLink } from "../../utils/links";

export default function OrderCard({
  order,
  currency,
  controls,
}: {
  order: Order;
  currency: string;
  controls: TrackingControls;
}) {
  const url = "/orders/" + order.id;
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="order-card">
      <header>
        <h3>
          <Link className="retailer" to={url}>
            {order.retailer}
          </Link>
        </h3>
        <Badge status={order.status} />
      </header>
      <small>
        {order.order_number || "No order number"} · {order.category}
      </small>
      <div className="order-summary">
        <span>{order.items[0]?.name}</span>
        <strong className="money">{formatMoney(order.total, currency)}</strong>
      </div>
      <div className="item-meta">
        <ItemCount
          order={order}
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
        />
        <small>Ordered {formatDate(order.order_date)}</small>
      </div>
      {expanded && order.items.length > 1 && (
        <ItemList order={order} currency={currency} />
      )}
      {order.actual_delivery ? (
        <p>Delivered {formatDate(order.actual_delivery)}</p>
      ) : order.estimated_delivery && !done(order.status) ? (
        <p>Expected {formatDate(order.estimated_delivery)}</p>
      ) : null}
      {order.shipments.map((shipment, index) => {
        const href = trackingLink(shipment);
        return (
          <div className="order-tracking" key={shipment.id ?? index}>
            <span>
              {shipment.carrier || "Shipment"} · {shipment.tracking_number}
            </span>
            <ShipmentActivity shipment={shipment} controls={controls} />
            <div className="tracking-actions">
              {href && (
                <External href={href}>
                  {shipment.manual_only
                    ? "Open carrier website"
                    : "Track package"}
                </External>
              )}
              <TrackingButton
                order={order}
                shipment={shipment}
                controls={controls}
              />
            </div>
          </div>
        );
      })}
      <Link className="button" to={url}>
        View order
      </Link>
    </article>
  );
}

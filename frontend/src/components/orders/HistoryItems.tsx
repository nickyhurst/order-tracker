import type { Order } from "../../types";
import { formatMoney } from "../../utils/format";

export function ItemCount({
  order,
  expanded,
  onToggle,
}: {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
}) {
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const label = count === 1 ? "1 item" : count + " items";
  if (order.items.length < 2) return <small>{label}</small>;

  return (
    <button
      type="button"
      className="item-toggle"
      aria-expanded={expanded}
      aria-controls={expanded ? "items-" + order.id : undefined}
      onClick={onToggle}
    >
      {label}
      <span className="sr-only">
        {" "}for {order.retailer} {order.order_number || order.id}
      </span>
    </button>
  );
}

export function ItemList({ order, currency }: { order: Order; currency: string }) {
  return (
    <ul className="history-items" id={"items-" + order.id}>
      {order.items.map((item, index) => (
        <li key={item.id ?? index}>
          <span>{item.name}</span>
          <span className="item-quantity">
            Qty {item.quantity}
            {item.unit_price != null && item.unit_price !== "" && (
              <> · {formatMoney(item.unit_price, currency)} each</>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

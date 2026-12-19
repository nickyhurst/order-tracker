import { isInTransit, isWaiting } from "../../utils/orders";
import type { Order } from "../../types";
import { Icon } from "../UI";

export default function OrderStatistics({
  orders,
  status,
  onSelect,
}: {
  orders: Order[];
  status: string;
  onSelect: (status: string) => void;
}) {
  const stats = [
    {
      label: "Active orders",
      count: orders.length,
      icon: "box" as const,
      filter: "",
    },
    {
      label: "Awaiting shipment",
      count: orders.filter((o) => isWaiting(o.status)).length,
      icon: "clock" as const,
      filter: "waiting",
    },
    {
      label: "In transit",
      count: orders.filter((o) => isInTransit(o.status)).length,
      icon: "truck" as const,
      filter: "transit",
    },
    {
      label: "Delivered",
      count: orders.filter((o) => o.status === "Delivered").length,
      icon: "check" as const,
      filter: "Delivered",
    },
  ];
  return (
    <div className="stats">
      {stats.map((s) => (
        <button
          key={s.label}
          className={"stat" + (status === s.filter ? " selected" : "")}
          onClick={() => onSelect(s.filter)}
        >
          <span className="stat-icon">
            <Icon name={s.icon} />
          </span>
          <span className="stat-label">{s.label}</span>
          <strong>{s.count}</strong>
        </button>
      ))}
    </div>
  );
}

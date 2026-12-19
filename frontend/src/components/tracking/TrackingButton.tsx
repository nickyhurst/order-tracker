import type { TrackingControls } from "../../hooks/useTracking";
import type { Order, Shipment } from "../../types";
import { done } from "../../utils/orders";

export function TrackingButton({
  order,
  shipment,
  controls,
}: {
  order: Order;
  shipment: Shipment;
  controls: TrackingControls;
}) {
  const { usage, pending, toggleTracking } = controls;
  const { tracking, id } = shipment;
  if (shipment.manual_only) {
    return (
      <small className="tracking-notice">
        Manual tracking only. EasyPost requires a connected carrier account.
      </small>
    );
  }
  if (!id || !usage?.enabled || tracking === undefined) return null;
  if (tracking?.status === "pending") {
    return (
      <small className="tracking-notice">
        Registration pending. Reload to check its status.
      </small>
    );
  }
  if (
    (!tracking || tracking.status === "unconfirmed") &&
    (order.archived || done(order.status) || shipment.delivery_date)
  )
    return null;
  if (
    !tracking &&
    (!shipment.carrier || shipment.carrier.toLowerCase() === "other")
  ) {
    return <small>Select a carrier to start tracking.</small>;
  }
  const overLimit = !tracking && usage.spent + usage.rate > usage.limit;
  const retry = tracking?.status === "unconfirmed";
  const label =
    pending === id
      ? retry
        ? "Checking…"
        : "Updating…"
      : retry
        ? "Retry tracking"
        : overLimit
          ? "Monthly limit reached"
          : tracking
            ? tracking.enabled
              ? "Pause tracking"
              : "Resume tracking"
            : "Start tracking";
  return (
    <>
      <button
        type="button"
        className="button tracking-toggle"
        aria-label={`${label} for ${shipment.carrier} ${shipment.tracking_number}`}
        disabled={overLimit || pending !== undefined}
        onClick={() => void toggleTracking(shipment)}
      >
        {label}
      </button>
      {controls.failed === id && (
        <small className="tracking-notice danger" role="alert">
          {controls.message}
        </small>
      )}
    </>
  );
}

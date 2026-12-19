import type { TrackingControls } from "../../hooks/useTracking";
import type { Shipment } from "../../types";
import { scanLabel } from "../../utils/tracking";

export function ShipmentActivity({
  shipment,
  controls,
}: {
  shipment: Shipment;
  controls: TrackingControls;
}) {
  const { id, tracking } = shipment;
  if (!id || !tracking?.enabled) return null;
  const { activity, status } = tracking;
  const label = scanLabel(shipment);
  return (
    <div className="shipment-activity">
      <strong>{label}</strong>
      {activity ? (
        <>
          <span>{activity.message}</span>
          {activity.location && <small>{activity.location}</small>}
          <small>
            <time dateTime={activity.at}>
              {new Date(activity.at).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
                timeZoneName: "short",
              })}
            </time>
          </small>
        </>
      ) : (
        !["pending", "unconfirmed"].includes(status) &&
        (controls.checked === id ? (
          <small>No carrier scans yet.</small>
        ) : (
          <button
            type="button"
            className="text-button"
            disabled={controls.pending !== undefined}
            onClick={() => void controls.loadActivity(id)}
            aria-label={`Load activity for ${shipment.carrier} ${shipment.tracking_number}`}
          >
            Load activity
          </button>
        ))
      )}
    </div>
  );
}

import { ErrorMessage, External, Field, Icon } from "../UI";
import type { TrackingControls } from "../../hooks/useTracking";
import { TrackingButton } from "../tracking/TrackingButton";
import type { Order, Shipment } from "../../types";
import { formatDate } from "../../utils/format";
import { trackingLink } from "../../utils/links";
import { scanLabel } from "../../utils/tracking";

export default function OrderShipments({
  order,
  shipments,
  controls,
  onChange,
}: {
  order?: Order;
  shipments: Shipment[];
  controls: TrackingControls;
  onChange: (shipments: Shipment[]) => void;
}) {
  const { usage, trackingError } = controls;
  const updateShipment = (i: number, patch: Partial<Shipment>) =>
    onChange(shipments.map((v, j) => (i === j ? { ...v, ...patch } : v)));

  return (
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
          disabled={shipments.length >= 100}
          onClick={() =>
            onChange([
              ...shipments,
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
      {usage?.enabled && (
        <div>
          <h3>
            EasyPost · {usage.mode === "test" ? "TEST · Simulated" : "LIVE"} ·{" "}
            {usage.registrations} reservations this month (UTC)
          </h3>
          <p>
            ${(usage.spent / 100).toFixed(2)} of $
            {(usage.limit / 100).toFixed(2)} USD reserved · $
            {(usage.rate / 100).toFixed(2)} per new package
          </p>
          <small>
            Save new or changed packages to start tracking from order history.
            Pausing switches to manual status immediately.
          </small>
        </div>
      )}
      <ErrorMessage message={trackingError} />
      {shipments.map((s, i) => (
        <div className="shipment" key={i}>
          <div className="section-head">
            <h3>Shipment {i + 1}</h3>
            <button
              type="button"
              className="text-button danger"
              onClick={() => onChange(shipments.filter((_, j) => i !== j))}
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
                onChange={(e) => updateShipment(i, { carrier: e.target.value })}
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
                <External href={trackingLink(s)}>
                  {s.manual_only ? "Open carrier website" : "Track package"}
                </External>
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
          {usage?.enabled &&
            order &&
            order.shipments
              .filter(
                (saved) =>
                  saved.id === s.id &&
                  saved.carrier === s.carrier &&
                  saved.tracking_number === s.tracking_number,
              )
              .map((saved) => (
                <div key={saved.id}>
                  {saved.tracking && (
                    <p>
                      EasyPost ·{" "}
                      {saved.tracking.enabled ? scanLabel(saved) : "paused"}
                      {saved.tracking.delivered_on
                        ? " · Delivered " +
                          formatDate(saved.tracking.delivered_on)
                        : saved.tracking.eta
                          ? " · Expected " + formatDate(saved.tracking.eta)
                          : ""}
                      {saved.tracking.updated_utc && (
                        <small>
                          Last scan update (UTC){" "}
                          {saved.tracking.updated_utc.slice(0, 16)}
                        </small>
                      )}
                    </p>
                  )}
                  <TrackingButton
                    order={order}
                    shipment={saved}
                    controls={controls}
                  />
                </div>
              ))}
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
  );
}

import { useEffect, useState } from "react";
import type { Order, Shipment, TrackingUsage } from "../types";
import { api } from "../api/client";

export function useTracking(
  configured: boolean,
  onSaved: (order: Order) => void,
) {
  const [usage, setUsage] = useState<TrackingUsage>();
  const [trackingError, setTrackingError] = useState("");
  const [pending, setPending] = useState<number>();
  const [failed, setFailed] = useState<number>();
  const [checked, setChecked] = useState<number>();

  async function loadActivity(id: number) {
    if (pending) return;
    setPending(id);
    setFailed(undefined);
    setTrackingError("");
    try {
      onSaved(await api.loadActivity(id));
      setChecked(id);
    } catch (e) {
      setFailed(id);
      setTrackingError((e as Error).message);
    } finally {
      setPending(undefined);
    }
  }

  useEffect(() => {
    if (configured)
      api
        .trackingUsage()
        .then(setUsage)
        .catch((e) => setTrackingError(e.message));
  }, [configured]);

  async function toggleTracking(s: Shipment) {
    if (pending || !usage || !s.id) return;
    const retry = s.tracking?.status === "unconfirmed";
    if (
      retry &&
      !confirm(
        `Check EasyPost for ${s.carrier} ${s.tracking_number}? If no tracker exists, retry registration using the existing reservation. ` +
          (usage.mode === "test"
            ? "This is a simulation."
            : "EasyPost may charge for a new registration."),
      )
    )
      return;
    if (
      !s.tracking &&
      !confirm(
        usage.mode === "test"
          ? `Send ${s.carrier} ${s.tracking_number} to EasyPost test mode? This reservation is simulated.`
          : `Send ${s.carrier} ${s.tracking_number} to EasyPost now? Reserve $${(usage.rate / 100).toFixed(2)} USD. This takes effect immediately.`,
      )
    )
      return;
    setPending(s.id);
    setFailed(undefined);
    setTrackingError("");
    try {
      const result = await api.track(
        s.id,
        retry || !s.tracking?.enabled,
        usage.rate,
        retry,
      );
      setUsage(result.usage);
      onSaved(result.order);
      if (result.notice) {
        setFailed(s.id);
        setTrackingError(result.notice);
      }
    } catch (e) {
      setFailed(s.id);
      setTrackingError((e as Error).message);
    } finally {
      setPending(undefined);
    }
  }

  return {
    loadActivity,
    checked,
    usage,
    trackingError: failed ? "" : trackingError,
    failed,
    message: trackingError,
    pending,
    toggleTracking,
  };
}

export type TrackingControls = ReturnType<typeof useTracking>;

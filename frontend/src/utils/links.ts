import type { Shipment } from "../types";

export function trackingLink(shipment: Shipment): string | undefined {
  if (shipment.tracking_url) return safeUrl(shipment.tracking_url);
  const id = encodeURIComponent(shipment.tracking_number);
  switch (shipment.carrier.toLowerCase()) {
    case "usps":
      return "https://tools.usps.com/go/TrackConfirmAction?tLabels=" + id;
    case "ups":
      return "https://www.ups.com/track?tracknum=" + id;
    case "fedex":
      return "https://www.fedex.com/fedextrack/?trknbr=" + id;
    case "dhl":
      return "https://www.dhl.com/us-en/home/tracking.html?tracking-id=" + id;
    default:
      return undefined;
  }
}

export function safeUrl(value: string): string | undefined {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}

import type { TrackingUsage } from "../../types";

export default function TrackingBudget({ usage }: { usage: TrackingUsage }) {
  const remaining = Math.max(0, usage.limit - usage.spent);
  return (
    <section
      className="tracking-budget"
      aria-label="EasyPost usage"
      aria-live="polite"
    >
      <div>
        <strong>EasyPost {usage.mode === "test" ? "simulation" : "estimate"}</strong>
        <span>
          <strong>${(usage.spent / 100).toFixed(2)}</strong> of $
          {(usage.limit / 100).toFixed(2)} USD
        </span>
      </div>
      <progress
        aria-label="Monthly tracking budget used"
        value={usage.spent}
        max={usage.limit}
      />
      <small>
        <span>
          {usage.registrations}{" "}
          {usage.registrations === 1 ? "reservation" : "reservations"} this month (UTC)
        </span>
        <span>${(remaining / 100).toFixed(2)} left</span>
      </small>
    </section>
  );
}

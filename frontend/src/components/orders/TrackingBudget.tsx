import type { TrackingUsage } from "../../types";

export default function TrackingBudget({ usage }: { usage: TrackingUsage }) {
  return (
    <section
      className="panel tracking-budget"
      aria-label="EasyPost usage"
      aria-live="polite"
    >
      <div>
        <strong>
          EasyPost ·{" "}
          {usage.mode === "test" ? "Simulated cost" : "Estimated cost"}
        </strong>
        <small>
          This month (UTC) · {usage.registrations}{" "}
          {usage.registrations === 1 ? "reservation" : "reservations"}
        </small>
      </div>
      <div>
        <div className="budget-amounts">
          <span>
            <strong>${(usage.spent / 100).toFixed(2)}</strong> of $
            {(usage.limit / 100).toFixed(2)} USD
          </span>
          <span>
            ${(Math.max(0, usage.limit - usage.spent) / 100).toFixed(2)} left
          </span>
        </div>
        <progress
          aria-label="Monthly tracking budget used"
          value={usage.spent}
          max={usage.limit}
        />
      </div>
    </section>
  );
}

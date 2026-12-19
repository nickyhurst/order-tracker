import { Link } from "react-router-dom";
import type { Order } from "../../types";

export default function OrderActions({
  order,
  busy,
  onDelete,
  onArchive,
}: {
  order?: Order;
  busy: boolean;
  onDelete: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="form-actions">
      {order && (
        <>
          <button type="button" className="button danger" onClick={onDelete}>
            Delete
          </button>
          <button type="button" className="button" onClick={onArchive}>
            {order.archived ? "Restore" : "Archive"}
          </button>
        </>
      )}
      <span className="spacer" />
      <Link className="button" to={order?.archived ? "/archive" : "/"}>
        Cancel
      </Link>
      <button className="button primary" type="submit">
        {busy ? "Saving…" : "Save order"}
      </button>
    </div>
  );
}

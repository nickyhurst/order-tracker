import { Field, Icon } from "../UI";
import type { Item } from "../../types";

export default function OrderItems({
  items,
  currency,
  onChange,
}: {
  items: Item[];
  currency: string;
  onChange: (items: Item[]) => void;
}) {
  const updateItem = (i: number, patch: Partial<Item>) =>
    onChange(items.map((v, j) => (i === j ? { ...v, ...patch } : v)));

  return (
    <section className="panel form-panel">
      <div className="section-head">
        <div>
          <h2>Items purchased</h2>
          <p className="muted">Add each product included in this order.</p>
        </div>
        <button
          type="button"
          className="button"
          disabled={items.length >= 200}
          onClick={() =>
            onChange([...items, { name: "", quantity: 1, unit_price: null }])
          }
        >
          <Icon name="plus" /> Add item
        </button>
      </div>
      {items.map((item, i) => (
        <div className="item-line" key={i}>
          <Field label={"Item " + (i + 1) + " *"}>
            <input
              required
              maxLength={255}
              value={item.name}
              onChange={(e) => updateItem(i, { name: e.target.value })}
              placeholder="Item name"
            />
          </Field>
          <Field label="Quantity *">
            <input
              type="number"
              min="1"
              max="100000"
              step="1"
              required
              value={item.quantity || ""}
              onChange={(e) =>
                updateItem(i, { quantity: Number(e.target.value) })
              }
            />
          </Field>
          <Field label={"Unit price (" + currency + ")"}>
            <input
              type="number"
              min="0"
              max="9999999999.99"
              step=".01"
              value={item.unit_price ?? ""}
              onChange={(e) =>
                updateItem(i, { unit_price: e.target.value || null })
              }
            />
          </Field>
          <button
            type="button"
            className="button danger"
            disabled={items.length === 1}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </div>
      ))}
    </section>
  );
}

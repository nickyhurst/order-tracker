import { useState } from "react";
import { api } from "../api/client";
import { ErrorMessage, Icon } from "../components/UI";
import type { Category } from "../types";
export default function Categories({
  categories,
  onChange,
}: {
  categories: Category[];
  onChange: (c: Category[]) => void;
}) {
  const [name, setName] = useState(""),
    [editing, setEditing] = useState<number | null>(null),
    [editName, setEditName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(value: Omit<Category, "id">, id?: number) {
    setBusy(true);
    setError("");
    try {
      onChange(await api.saveCategory(value, id));
      setName("");
      setEditing(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Purchase categories</h1>
          <p>Organize purchases using your own categories.</p>
        </div>
      </div>
      <ErrorMessage message={error} />
      <section className="panel form-panel">
        <h2>Add category</h2>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ name, is_active: true });
          }}
        >
          <input
            aria-label="Category name"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
          />
          <button className="button primary" disabled={busy}>
            <Icon name="plus" /> Add category
          </button>
        </form>
      </section>
      <section className="panel categories">
        <div className="panel-head">
          <h2>Categories</h2>
          <span className="muted">{categories.length} total</span>
        </div>
        {categories.map((c) => (
          <div className="category-row" key={c.id}>
            {editing === c.id ? (
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save({ name: editName, is_active: c.is_active }, c.id);
                }}
              >
                <input
                  aria-label="New category name"
                  required
                  maxLength={100}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <button className="button primary" disabled={busy}>
                  Save
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <strong>{c.name}</strong>
                <span
                  className={
                    "status " +
                    (c.is_active ? "status--delivered" : "status--cancelled")
                  }
                >
                  {c.is_active ? "Active" : "Inactive"}
                </span>
                <span className="spacer" />
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(c.id);
                    setEditName(c.name);
                  }}
                >
                  Rename
                </button>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    void save({ name: c.name, is_active: !c.is_active }, c.id)
                  }
                >
                  {c.is_active ? "Deactivate" : "Activate"}
                </button>
              </>
            )}
          </div>
        ))}
      </section>
      <p className="muted">
        Deactivation keeps historical orders intact while hiding the category
        from new orders.
      </p>
    </>
  );
}

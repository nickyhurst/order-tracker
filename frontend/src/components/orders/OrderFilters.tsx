import { Icon } from "../UI";
import { statuses, type Category } from "../../types";
import {
  columns,
  emptyFilters,
  type Filters,
  type OrderSort,
} from "../../utils/orderList";

export default function OrderFilters({
  months,
  categories,
  showCards,
  filters,
  onChange,
  sort,
  onSort,
}: {
  months: { value: string; label: string }[];
  categories: Category[];
  showCards: boolean;
  filters: Filters;
  onChange: (filters: Filters) => void;
  sort: OrderSort;
  onSort: (sort: OrderSort) => void;
}) {
  const { query, status, category } = filters;
  const clearFilters = () => onChange(emptyFilters);
  return (
    <>
      <div className="toolbar">
        <div className="search">
          <Icon name="search" />
          <input
            aria-label="Search orders"
            placeholder={
              showCards
                ? "Search orders…"
                : "Search orders, items, tracking numbers…"
            }
            value={query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
          />
        </div>
        {showCards && (
          <button className="text-button" onClick={clearFilters}>
            Clear
          </button>
        )}
        <select
          aria-label="Filter status"
          value={status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="waiting">Awaiting shipment</option>
          <option value="transit">In transit</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          className="category-filter"
          aria-label="Filter category"
          value={category}
          onChange={(e) => onChange({ ...filters, category: e.target.value })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="month-filter"
          aria-label="Filter order month"
          value={filters.month}
          onChange={(e) => onChange({ ...filters, month: e.target.value })}
        >
          <option value="">All months</option>
          {months.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {!showCards && (
          <button className="text-button" onClick={clearFilters}>
            Clear
          </button>
        )}
      </div>
      {showCards && (
        <div className="mobile-sort">
          <select
            aria-label="Sort orders by"
            value={sort.key}
            onChange={(e) =>
              onSort({ ...sort, key: e.target.value as OrderSort["key"] })
            }
          >
            {columns.map(([key, label]) => (
              <option key={key} value={key}>
                Sort by {label.toLowerCase()}
              </option>
            ))}
          </select>
          <button
            className="button"
            onClick={() => onSort({ ...sort, asc: !sort.asc })}
          >
            {sort.asc ? "↑ Ascending" : "↓ Descending"}
          </button>
        </div>
      )}
    </>
  );
}

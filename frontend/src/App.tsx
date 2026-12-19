import { useCallback, useEffect, useState } from "react";
import {
  HashRouter,
  NavLink,
  Route,
  Routes,
  useParams,
  Link,
} from "react-router-dom";
import { api, ApiError } from "./api/client";
import { ErrorMessage, Icon } from "./components/UI";
import Login from "./pages/Login";
import Orders from "./pages/Orders";
import OrderEditor from "./pages/OrderEditor";
import Categories from "./pages/Categories";
import type { Session, Order, Category } from "./types";
function EditRoute({
  orders,
  categories,
  onSaved,
  onDeleted,
  currency,
}: {
  orders: Order[];
  categories: Category[];
  onSaved: (o: Order) => void;
  onDeleted: (id: number) => void;
  currency: string;
}) {
  const { id } = useParams();
  const order = orders.find((o) => String(o.id) === id);
  return order ? (
    <OrderEditor
      key={order.id}
      order={order}
      categories={categories}
      onSaved={onSaved}
      onDeleted={onDeleted}
      currency={currency}
    />
  ) : (
    <div className="empty">
      <h1>Order not found</h1>
      <Link to="/">Back to orders</Link>
    </div>
  );
}
export default function App() {
  const [session, setSession] = useState<Session | null>(null),
    [orders, setOrders] = useState<Order[]>([]),
    [categories, setCategories] = useState<Category[]>([]),
    [error, setError] = useState(""),
    [loaded, setLoaded] = useState(false),
    [theme, setTheme] = useState(
      () => localStorage.getItem("order-theme") || "light",
    );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("order-theme", theme);
  }, [theme]);
  const check = useCallback(async () => {
    setError("");
    try {
      setSession(await api.session());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void check();
  }, [check]);
  const refresh = useCallback(async () => {
    setLoaded(false);
    setError("");
    try {
      const [o, c] = await Promise.all([api.orders(), api.categories()]);
      setOrders(o);
      setCategories(c);
      setLoaded(true);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 401) {
        setOrders([]);
        setCategories([]);
        void check();
      }
    }
  }, [check]);
  useEffect(() => {
    if (session?.user) void refresh();
    else {
      setLoaded(false);
      setOrders([]);
      setCategories([]);
    }
  }, [session?.user?.username, session?.environment, refresh]);
  const saved = (o: Order) =>
    setOrders((old) => [o, ...old.filter((x) => x.id !== o.id)]);
  const trackingChanged = (order: Order) =>
    setOrders((old) => old.map((o) => (o.id === order.id ? order : o)));
  const removed = (id: number) =>
    setOrders((old) => old.filter((o) => o.id !== id));
  const categoryChanged = (c: Category[]) => {
    setCategories(c);
    setOrders((old) =>
      old.map((o) => ({
        ...o,
        category:
          c.find((v) => v.id === o.purchase_type_id)?.name ?? o.category,
      })),
    );
  };
  const logout = async () => {
    try {
      setSession(await api.logout());
      setError("");
    } catch (e) {
      setError((e as Error).message);
      void check();
    }
  };
  if (!session)
    return (
      <main className="login">
        <div className="login-card">
          <h1>Order Tracker</h1>
          <ErrorMessage message={error} />
          {error ? (
            <button className="button" onClick={() => void check()}>
              Retry connection
            </button>
          ) : (
            <p>Connecting…</p>
          )}
        </div>
      </main>
    );
  const banner = session.environment === "test" && (
    <div className="test-banner" role="status">
      <strong>TEST MODE</strong> · Test database ·{" "}
      {session.trackingEnabled ? "Simulated tracking" : "Tracking off"}
    </div>
  );
  if (!session.user)
    return (
      <>
        {banner}
        <Login
          onLogin={(s) => {
            setError("");
            setSession(s);
          }}
        />
      </>
    );
  const props = {
    orders,
    categories,
    onSaved: saved,
    onDeleted: removed,
    currency: session.currency,
  };
  return (
    <HashRouter>
      {banner}
      <div className="app">
        <aside className="sidebar">
          <Link className="brand" to="/">
            <span className="brand-mark">
              <Icon name="box" />
            </span>
            <span>
              Order Tracker<small>Personal workspace</small>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            <NavLink to="/" end>
              <Icon name="list" /> Orders{" "}
              <span className="nav-count">
                {orders.filter((o) => !o.archived).length}
              </span>
            </NavLink>
            <NavLink to="/archive">
              <Icon name="archive" /> Archive
            </NavLink>
            <NavLink to="/categories">
              <Icon name="tag" /> Categories
            </NavLink>
          </nav>
          <div className="sidebar-bottom">
            <button
              className="nav-button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} />
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
            <div className="user">
              <div className="avatar">
                {session.user.username.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <strong>{session.user.username}</strong>
                <small>Personal account</small>
              </div>
              <button
                className="icon-button"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => void logout()}
              >
                <Icon name="logout" />
              </button>
            </div>
          </div>
        </aside>
        <main className="main">
          <ErrorMessage message={error} />
          {!loaded ? (
            <div className="empty">
              {error ? (
                <button className="button" onClick={() => void refresh()}>
                  Retry loading
                </button>
              ) : (
                <p>Loading orders…</p>
              )}
            </div>
          ) : (
            <Routes>
              <Route
                path="/"
                element={
                  <Orders
                    onTrackingChanged={trackingChanged}
                    key="active"
                    trackingEnabled={session.trackingEnabled}
                    orders={orders}
                    categories={categories}
                    archive={false}
                    currency={session.currency}
                  />
                }
              />
              <Route
                path="/archive"
                element={
                  <Orders
                    onTrackingChanged={trackingChanged}
                    key="archive"
                    orders={orders}
                    categories={categories}
                    archive
                    currency={session.currency}
                  />
                }
              />
              <Route
                path="/categories"
                element={
                  <Categories
                    categories={categories}
                    onChange={categoryChanged}
                  />
                }
              />
              <Route
                path="/orders/new"
                element={
                  <OrderEditor
                    key="new"
                    categories={categories}
                    onSaved={saved}
                    onDeleted={removed}
                    currency={session.currency}
                  />
                }
              />
              <Route path="/orders/:id" element={<EditRoute {...props} />} />
              <Route
                path="*"
                element={
                  <div className="empty">
                    <h1>Page not found</h1>
                    <Link to="/">Back to orders</Link>
                  </div>
                }
              />
            </Routes>
          )}
        </main>
      </div>
    </HashRouter>
  );
}

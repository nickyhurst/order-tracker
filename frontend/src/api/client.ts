import type { Category, Order, OrderDraft, Session } from "../types";
let csrf = "";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const endpoint = import.meta.env.VITE_API_URL || "./api/index.php";
async function request<T>(
  route: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const url = new URL(endpoint, window.location.href);
  url.searchParams.set("route", route);
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(method === "GET"
        ? {}
        : { "X-CSRF-Token": csrf, "Content-Type": "application/json" }),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => {
    throw new ApiError(
      response.status,
      "API did not return JSON. Check the server configuration.",
    );
  });
  if (!response.ok)
    throw new ApiError(response.status, result.error || "Request failed.");
  return result as T;
}
async function sessionRequest(route: string, method = "GET", data?: unknown) {
  const s = await request<Session>(route, method, data);
  csrf = s.csrf;
  return s;
}
export const api = {
  session: () => sessionRequest("session"),
  login: (username: string, password: string) =>
    sessionRequest("login", "POST", { username, password }),
  logout: () => sessionRequest("logout", "POST"),
  orders: () => request<Order[]>("orders"),
  categories: () => request<Category[]>("categories"),
  saveOrder: (draft: OrderDraft, id?: number) =>
    request<Order>(id ? "orders/" + id : "orders", id ? "PUT" : "POST", draft),
  archive: (id: number, archived: boolean) =>
    request<Order>("orders/" + id, "PATCH", { archived }),
  remove: (id: number) => request<{ ok: boolean }>("orders/" + id, "DELETE"),
  saveCategory: (category: Omit<Category, "id">, id?: number) =>
    request<Category[]>(
      id ? "categories/" + id : "categories",
      id ? "PUT" : "POST",
      category,
    ),
};

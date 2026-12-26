"""Browser checks against mocked API (not a replacement for real API tests).
Run from project root: python tests/frontend_smoke.py
Requires Python playwright and Chromium; set CHROMIUM_PATH if needed.
"""
import json, os, pathlib, subprocess, time
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
server = subprocess.Popen(["python", "-m", "http.server", "8793", "--bind", "127.0.0.1", "--directory", str(root / "frontend/dist")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
categories = [{"id": 1, "name": "Music", "is_active": True}, {"id": 2, "name": "Books", "is_active": True}]
orders = []
signed_in = False

def handler(route):
    global signed_in, categories, orders
    from urllib.parse import urlparse, parse_qs
    path = parse_qs(urlparse(route.request.url).query)["route"][0]
    method = route.request.method
    data = route.request.post_data_json if route.request.post_data else {}
    if path == "session":
        payload = {"user": {"username": "owner"} if signed_in else None, "csrf": "mock", "currency": "USD", "trackingEnabled": True}
    elif path == "login":
        signed_in = True
        payload = {"user": {"username": "owner"}, "csrf": "mock", "currency": "USD", "trackingEnabled": True}
    elif path == "tracking" and method == "GET":
        payload = {"enabled": True, "mode": "test", "registrations": 1, "spent": 3, "limit": 300, "rate": 3}
    elif path == "logout":
        signed_in = False
        payload = {"user": None, "csrf": "mock", "currency": "USD"}
    elif path == "categories":
        if method == "POST":
            categories.append({"id": 3, **data})
        payload = categories
    elif path.startswith("categories/"):
        cid = int(path.split("/")[1])
        categories = [{**c, **data} if c["id"] == cid else c for c in categories]
        payload = categories
    elif path == "orders":
        if method == "POST":
            orders.append({**data, "id": len(orders)+1,"archived": False, "category": next(c["name"] for c in categories if c["id"] == data["purchase_type_id"]), "created_at": "", "updated_at": ""})
            payload = orders[-1]
        else:
            payload = orders
    elif path.startswith("orders/"):
        oid = int(path.split("/")[1])
        order = next(o for o in orders if o["id"] == oid)
        if method == "DELETE":
            orders.remove(order)
            payload = {"ok": True}
        else:
            order.update(data)
            payload = order
    else:
        raise AssertionError(path)
    route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))

try:
    time.sleep(.8)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width":1440,"height":950})
        page.set_default_timeout(10000)
        errors=[]
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/api/index.php?*", handler)
        page.goto("http://127.0.0.1:8793/")
        page.get_by_label("Username").fill("owner")
        page.get_by_label("Password").fill("mock password")
        page.get_by_role("button", name="Sign in").click()
        page.get_by_role("heading",name="Orders",exact=True).wait_for()
        budget = page.get_by_role("region", name="EasyPost usage")
        budget.wait_for()
        assert "EasyPost simulation" in budget.inner_text()
        assert "1 reservation this month (UTC)" in budget.inner_text()
        assert "$2.97 left" in budget.inner_text()
        assert budget.get_by_role("progressbar").get_attribute("value") == "3"
        box = budget.bounding_box()
        button = page.get_by_role("link",name="New order").bounding_box()
        assert box["x"] > 720 and box["x"] + box["width"] <= button["x"]
        assert box["y"] <= button["y"] < box["y"] + box["height"]
        page.get_by_role("link",name="New order").click()
        page.get_by_label("Retailer *").fill("Record Shop")
        page.get_by_label("Order date *").fill("2026-01-01")
        page.get_by_label("Item 1 *").fill("Thrash LP")
        page.get_by_role("button",name="Add item").click()
        page.get_by_label("Item 2 *").fill("Second LP")
        page.get_by_label("Quantity *").first.fill("2")
        page.get_by_label("Unit price (USD)").first.fill("12.50")
        page.get_by_role("button",name="Add shipment").click()
        page.get_by_label("Carrier",exact=True).fill("UPS")
        page.get_by_label("Tracking number *").fill("EXAMPLE123")
        page.get_by_label("Status",exact=True).select_option("Shipped")
        page.get_by_role("button",name="Save order").click()
        page.get_by_role("link",name="Record Shop").wait_for()
        for width in (1440, 701, 320, 390):
            page.set_viewport_size({"width": width, "height": 950})
            view = page.locator("table" if width > 700 else ".order-card")
            toggle = view.get_by_role("button", name="3 items for Record Shop")
            toggle.wait_for()
            assert toggle.get_attribute("aria-expanded") == "false"
            toggle.press("Enter")
            items = view.locator(".history-items li")
            items.last.wait_for()
            assert items.count() == 2
            assert "Thrash LP" in items.first.inner_text()
            assert "Qty 2 · $12.50 each" in items.first.inner_text()
            assert "Second LP" in items.last.inner_text()
            assert items.last.locator(".item-quantity").inner_text() == "Qty 1"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            toggle.click()
            items.first.wait_for(state="detached")
        orders.append({**orders[0], "id": 2, "retailer": "Older Shop",
                       "order_date": "2025-01-31", "status": "Delivered"})
        page.reload()
        month = page.get_by_label("Filter order month")
        page.get_by_role("link", name="Older Shop").wait_for()
        assert month.input_value() == ""
        assert month.locator("option").evaluate_all("opts => opts.map(o => o.value)") == [
            "", "2026-01", "2025-01"
        ]
        month.select_option("2025-01")
        assert page.get_by_role("link", name="Record Shop").count() == 0
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.set_viewport_size({"width": 1440, "height": 950})
        month.select_option("2026-01")
        assert page.get_by_role("link", name="Older Shop").count() == 0
        page.get_by_label("Search orders").fill("Second LP")
        page.get_by_label("Filter category").select_option("1")
        page.get_by_role("button",name="In transit").click()
        assert page.get_by_role("link",name="Record Shop").count()==1
        with page.expect_download() as filtered:
            page.get_by_role("button",name="Export CSV").click()
        csv = filtered.value.path().read_text(encoding="utf-8-sig")
        assert "Record Shop" in csv and "Older Shop" not in csv
        page.get_by_label("Search orders").fill("missing")
        page.get_by_text("No matching orders").wait_for()
        page.get_by_role("button",name="Clear").click()
        assert month.input_value() == ""
        page.get_by_role("link", name="Older Shop").wait_for()
        page.get_by_role("link",name="Record Shop").wait_for()
        with page.expect_download() as download:
            page.get_by_role("button",name="Export CSV").click()
        assert download.value.suggested_filename.endswith(".csv")
        if os.getenv("SCREENSHOT"): page.screenshot(path=os.environ["SCREENSHOT"])
        page.get_by_role("link",name="Record Shop").click()
        page.get_by_role("button",name="Archive",exact=True).click()
        page.get_by_role("heading",name="Archived orders").wait_for()
        assert budget.count() == 0
        month.select_option("2026-01")
        assert month.locator("option").count() == 2
        page.get_by_role("link",name="Record Shop").click()
        page.get_by_role("button",name="Restore").click()
        page.get_by_role("link",name="Record Shop").wait_for()
        page.get_by_role("link",name="Categories").click()
        page.get_by_label("Category name",exact=True).fill("Collectibles")
        page.get_by_role("button",name="Add category").click()
        page.get_by_text("Collectibles",exact=True).wait_for()
        page.get_by_role("button",name="Dark mode").click()
        assert page.locator("html").get_attribute("data-theme")=="dark"
        page.get_by_role("button",name="Sign out").click()
        page.get_by_role("heading",name="Welcome back").wait_for()
        assert not errors, errors
        browser.close()
        print("PASS: login, create order with multiple items, tracking, filter, CSV, archive/restore, categories, theme, logout (mock API).")
finally:
    server.terminate()
    server.wait()

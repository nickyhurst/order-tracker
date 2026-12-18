"""Real API integration test for a disposable DB. Requires initialized account.
Run: OT_API_URL=http://127.0.0.1:8080/index.php OT_USERNAME=owner python tests/api_smoke.py
Password prompted. Creates then deletes one test order and deactivates a test category.
"""
import getpass, json, os, uuid, urllib.request, urllib.parse, urllib.error, http.cookiejar
base=os.environ.get("OT_API_URL","http://127.0.0.1:8080/index.php")
opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
csrf=""
def call(route,method="GET",data=None,expected=200):
    req=urllib.request.Request(base+"?"+urllib.parse.urlencode({"route":route}),data=json.dumps(data).encode() if data is not None else None,method=method,headers={"Content-Type":"application/json","X-CSRF-Token":csrf})
    try:
        with opener.open(req) as r: status,payload=r.status,json.load(r)
    except urllib.error.HTTPError as e: status,payload=e.code,json.load(e)
    assert status==expected,(route,method,status,payload)
    return payload
session=call("session"); csrf=session["csrf"]
call("orders",expected=401)
session=call("login","POST",{"username":os.environ.get("OT_USERNAME","owner"),"password":getpass.getpass("Test account password: ")})
csrf=session["csrf"]
name="Smoke-test-"+uuid.uuid4().hex[:10]
cat=next(c for c in call("categories","POST",{"name":name,"is_active":True},201) if c["name"]==name)
oid=None
try:
    draft={"purchase_type_id":cat["id"],"retailer":"Smoke test retailer","order_date":"2026-12-18","status":"Ordered","items":[{"name":"Item A","quantity":2,"unit_price":"5.00"},{"name":"Item B","quantity":1}],"shipments":[{"carrier":"UPS","tracking_number":"TEST123"},{"carrier":"USPS","tracking_number":"TEST456"}]}
    call("orders","POST",{**draft,"order_url":"javascript:alert(1)"},422)
    saved=call("orders","POST",draft,201); oid=saved["id"]
    assert len(saved["items"])==2 and len(saved["shipments"])==2
    assert any(o["id"]==oid for o in call("orders"))
    assert call(f"orders/{oid}","PUT",{**draft,"status":"Delivered"})["status"]=="Delivered"
    assert call(f"orders/{oid}","PATCH",{"archived":True})["archived"]
    assert not call(f"orders/{oid}","PATCH",{"archived":False})["archived"]
    call(f"orders/{oid}","DELETE"); call(f"orders/{oid}",expected=404); oid=None
finally:
    if oid is not None: call(f"orders/{oid}","DELETE")
    call(f"categories/{cat['id']}","PUT",{"name":name,"is_active":False})
    csrf=call("logout","POST")["csrf"]
    call("orders",expected=401)
print("PASS: real API authentication, validation, order CRUD, archive, categories, logout.")

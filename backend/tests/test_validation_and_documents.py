"""H-2, H-3, H-7, M-1, M-4, M-5 coverage."""
import os
from tests.helpers import make_customer, make_product, make_quotation


def test_blank_email_customer_created(client, auth_a):
    # H-2: "" email used to 422; now accepted (normalised to null).
    r = client.post(
        "/customers/",
        json={"company_name": "Acme", "contact_person": "Jo", "email": ""},
        headers=auth_a,
    )
    assert r.status_code == 200, r.text
    assert r.json()["email"] is None


def test_product_hsn_and_gst_persist_on_create(client, auth_a):
    # H-3: these were silently dropped on create.
    r = make_product(client, auth_a, hsn_code="7214", gst_rate=12)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["hsn_code"] == "7214"
    assert body["gst_rate"] == 12


def test_invalid_gst_slab_rejected(client, auth_a):
    assert make_product(client, auth_a, gst_rate=13).status_code == 422


def test_pagination_bounds(client, auth_a):
    # M-4: page=0 / negative / huge limit -> 422 not 500.
    assert client.get("/customers/?page=0", headers=auth_a).status_code == 422
    assert client.get("/customers/?page=-1", headers=auth_a).status_code == 422
    assert client.get("/customers/?limit=100000000", headers=auth_a).status_code == 422


def test_delete_customer_with_quotation_returns_409(client, auth_a):
    # H-7: used to be an unhandled 500.
    c = make_customer(client, auth_a).json()
    p = make_product(client, auth_a).json()
    make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}])
    r = client.delete(f"/customers/{c['id']}", headers=auth_a)
    assert r.status_code == 409
    assert "quotation" in r.json()["detail"].lower()


def test_delete_product_in_quotation_returns_409(client, auth_a):
    c = make_customer(client, auth_a).json()
    p = make_product(client, auth_a).json()
    make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}])
    assert client.delete(f"/products/{p['id']}", headers=auth_a).status_code == 409


def test_customer_lookup_endpoint(client, auth_a):
    # M-5: slim lookup replaces limit:1000 catalogue fetches.
    make_customer(client, auth_a, company_name="Zeta Corp")
    rows = client.get("/customers/lookup", headers=auth_a).json()
    assert rows and set(rows[0].keys()) == {"id", "company_name"}


def test_pdf_generates_with_angle_bracket_name(client, auth_a, tmp_path):
    # M-1: "<" in a name used to crash reportlab -> 500.
    c = make_customer(client, auth_a, company_name="M/s <Traders").json()
    p = make_product(client, auth_a).json()
    q = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 2}]).json()
    r = client.get(f"/quotations/{q['id']}/pdf", headers=auth_a)
    assert r.status_code == 200
    assert r.content[:4] == b"%PDF"


def test_quotation_response_includes_customer_name(client, auth_a):
    c = make_customer(client, auth_a, company_name="Named Co").json()
    p = make_product(client, auth_a).json()
    q = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}]).json()
    assert q["customer_name"] == "Named Co"


def test_quotation_search_by_customer_name(client, auth_a):
    # M-2: server-side join makes customer-name search actually work.
    c = make_customer(client, auth_a, company_name="Findable Ltd").json()
    p = make_product(client, auth_a).json()
    make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}])
    res = client.get("/quotations/?search=Findable", headers=auth_a).json()
    assert res["total"] == 1

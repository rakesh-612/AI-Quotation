"""H-4, H-6, H-8 and quotation validation coverage."""
from tests.helpers import make_customer, make_product, make_quotation


def _setup(client, headers, price=1000.0):
    c = make_customer(client, headers).json()
    p = make_product(client, headers, unit_price=price).json()
    return c, p


def test_discount_exceeding_subtotal_rejected(client, auth_a):
    c, p = _setup(client, auth_a, price=1000.0)
    r = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}], discount=5000)
    assert r.status_code == 400  # H-6


def test_negative_discount_and_bad_tax_rejected(client, auth_a):
    c, p = _setup(client, auth_a)
    items = [{"product_id": p["id"], "quantity": 1}]
    assert make_quotation(client, auth_a, c["id"], items, discount=-5).status_code == 422
    assert make_quotation(client, auth_a, c["id"], items, tax=-1).status_code == 422
    assert make_quotation(client, auth_a, c["id"], items, tax=200).status_code == 422


def test_zero_quantity_rejected(client, auth_a):
    c, p = _setup(client, auth_a)
    assert make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 0}]).status_code == 422


def test_empty_items_rejected(client, auth_a):
    c, _ = _setup(client, auth_a)
    assert make_quotation(client, auth_a, c["id"], []).status_code == 422


def test_bad_product_midlist_creates_nothing(client, auth_a):
    # H-4: a 404 partway through must not leave an orphan quotation behind.
    c, p = _setup(client, auth_a)
    r = make_quotation(
        client, auth_a, c["id"],
        [{"product_id": p["id"], "quantity": 1}, {"product_id": 99999, "quantity": 1}],
    )
    assert r.status_code == 404
    listing = client.get("/quotations/", headers=auth_a).json()
    assert listing["total"] == 0


def test_status_enum_enforced(client, auth_a):
    c, p = _setup(client, auth_a)
    q = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}]).json()
    assert client.patch(f"/quotations/{q['id']}/status?status=banana", headers=auth_a).status_code == 422  # H-8
    assert client.patch(f"/quotations/{q['id']}/status?status=approved", headers=auth_a).status_code == 200


def test_update_recomputes_grand_total(client, auth_a):
    c, p = _setup(client, auth_a, price=1000.0)  # subtotal 1000, tax 18 -> 1180
    q = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}]).json()
    assert abs(q["grand_total"] - 1180.0) < 0.001
    upd = client.put(f"/quotations/{q['id']}", json={"discount": 100}, headers=auth_a).json()
    # (1000-100)*1.18 = 1062
    assert abs(upd["grand_total"] - 1062.0) < 0.001

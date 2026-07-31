"""C-1 and tenant-isolation coverage."""
from tests.helpers import make_customer, make_product, make_quotation


def test_two_users_first_quotation_both_succeed(client, auth_a, auth_b):
    # C-1: user B's first quotation used to collide with user A's QTN-00001.
    ca = make_customer(client, auth_a).json()
    pa = make_product(client, auth_a).json()
    r1 = make_quotation(client, auth_a, ca["id"], [{"product_id": pa["id"], "quantity": 1}])
    assert r1.status_code == 200, r1.text

    cb = make_customer(client, auth_b).json()
    pb = make_product(client, auth_b).json()
    r2 = make_quotation(client, auth_b, cb["id"], [{"product_id": pb["id"], "quantity": 1}])
    assert r2.status_code == 200, r2.text  # used to be a 500

    assert r1.json()["quotation_number"] != r2.json()["quotation_number"]


def test_delete_then_create_no_collision(client, auth_a):
    # C-1 second case: count-based numbering collided after a delete.
    c = make_customer(client, auth_a).json()
    p = make_product(client, auth_a).json()
    q1 = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}]).json()
    q2 = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}]).json()
    assert client.delete(f"/quotations/{q2['id']}", headers=auth_a).status_code == 200
    q3 = make_quotation(client, auth_a, c["id"], [{"product_id": p["id"], "quantity": 1}])
    assert q3.status_code == 200, q3.text
    assert q3.json()["quotation_number"] not in (q1["quotation_number"],)


def test_cannot_access_other_users_data(client, auth_a, auth_b):
    c = make_customer(client, auth_a).json()
    # B must not see A's customer - 404, not 403 (don't leak existence).
    assert client.get(f"/customers/{c['id']}", headers=auth_b).status_code == 404
    assert client.put(f"/customers/{c['id']}", json={"phone": "1"}, headers=auth_b).status_code == 404
    assert client.delete(f"/customers/{c['id']}", headers=auth_b).status_code == 404


def test_dashboard_revenue_scoped_per_user(client, auth_a, auth_b):
    ca = make_customer(client, auth_a).json()
    pa = make_product(client, auth_a).json()
    make_quotation(client, auth_a, ca["id"], [{"product_id": pa["id"], "quantity": 10}])
    b_summary = client.get("/dashboard/summary", headers=auth_b).json()
    assert b_summary["total_revenue"] == 0
    assert b_summary["total_quotations"] == 0

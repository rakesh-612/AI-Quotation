"""Small builders used across the test modules."""


def make_customer(client, headers, **overrides):
    payload = {"company_name": "Acme Industries", "contact_person": "Jo"}
    payload.update(overrides)
    return client.post("/customers/", json=payload, headers=headers)


def make_product(client, headers, **overrides):
    payload = {"name": "Steel Rack", "unit_price": 100.0}
    payload.update(overrides)
    return client.post("/products/", json=payload, headers=headers)


def make_quotation(client, headers, customer_id, items, **overrides):
    payload = {"customer_id": customer_id, "items": items}
    payload.update(overrides)
    return client.post("/quotations/", json=payload, headers=headers)

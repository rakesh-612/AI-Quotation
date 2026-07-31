import NetworkManager from "@/app/services/NetworkManager";
import {
    fetchCustomers,
    addCustomer,
    fetchCustomerById,
    updateCustomer,
    deleteCustomer,
    setCustomers,
    setSelectedCustomer,
    addCustomerToList,
    updateCustomerInList,
    removeCustomerFromList,
} from "@/app/slices/CustomerSlice/CustomerSlice";
import { call, put, takeLatest } from "redux-saga/effects";

// FIX (H-2): empty optional fields used to be sent as "" (or the controlled
// inputs' default empty string), and the backend's EmailStr/validation
// rejected "" as a malformed email - so saving a customer without an email
// 422'd. We trim, and coerce blanks to null so optional fields are simply
// omitted rather than sent as invalid empty strings. (The backend now also
// normalises "" -> null as a second line of defense.)
const orNull = (v) => {
    if (v === undefined || v === null) return null;
    const t = String(v).trim();
    return t === "" ? null : t;
};

const toBackendPayload = (form) => ({
    company_name: (form.companyName || "").trim(),
    contact_person: (form.contactName || "").trim(),
    email: orNull(form.email),
    phone: orNull(form.phone),
    gstin: orNull(form.gstin),
    state: orNull(form.state),
    address: orNull(form.address),
});

const toFrontendCustomer = (c) => ({
    id: c.id,
    companyName: c.company_name,
    contactName: c.contact_person,
    email: c.email,
    phone: c.phone,
    gstin: c.gstin,
    state: c.state,
    address: c.address,
});

// ============================================================
// SAGA: fetchCustomers
// ============================================================
function* onFetchCustomers(action) {
    const { param, onFetchCustomersSuccess, onFetchCustomersFailure, onFetchCustomersError } =
        action.payload || {};

    try {
        const response = yield call(NetworkManager.getCustomers, param);

        if (response.status === 200) {
            const customers = (response.data || []).map(toFrontendCustomer);
            yield put(setCustomers(customers));
            if (onFetchCustomersSuccess) yield call(onFetchCustomersSuccess, customers);
        } else {
            if (onFetchCustomersFailure) yield call(onFetchCustomersFailure, response.data);
        }
    } catch (error) {
        if (onFetchCustomersError) yield call(onFetchCustomersError, error);
    }
}

export function* onWatchFetchCustomers() {
    yield takeLatest(fetchCustomers.type, onFetchCustomers);
}

// ============================================================
// SAGA: addCustomer
// ============================================================
function* onAddCustomer(action) {
    const { param, onAddCustomerSuccess, onAddCustomerFailure, onAddCustomerError } =
        action.payload || {};

    try {
        const payload = toBackendPayload(param);
        const response = yield call(NetworkManager.createCustomer, payload);

        if (response.status === 200 || response.status === 201) {
            const customer = toFrontendCustomer(response.data);
            yield put(addCustomerToList(customer));
            if (onAddCustomerSuccess)
                yield call(onAddCustomerSuccess, {
                    ...customer,
                    message: "Customer added successfully.",
                });
        } else {
            if (onAddCustomerFailure) yield call(onAddCustomerFailure, response.data);
        }
    } catch (error) {
        // Route structured 4xx (e.g. validation) detail to Failure so the UI
        // can show it; only network/5xx errors fall through to Error.
        const data = error?.response?.data;
        if (data && onAddCustomerFailure) yield call(onAddCustomerFailure, data);
        else if (onAddCustomerError) yield call(onAddCustomerError, error);
    }
}

export function* onWatchAddCustomer() {
    yield takeLatest(addCustomer.type, onAddCustomer);
}

// ============================================================
// SAGA: fetchCustomerById
// ============================================================
function* onFetchCustomerById(action) {
    const {
        param,
        onFetchCustomerByIdSuccess,
        onFetchCustomerByIdFailure,
        onFetchCustomerByIdError,
    } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getCustomerById, param?.customerId);

        if (response.status === 200) {
            const customer = toFrontendCustomer(response.data);
            yield put(setSelectedCustomer(customer));
            if (onFetchCustomerByIdSuccess) yield call(onFetchCustomerByIdSuccess, customer);
        } else {
            if (onFetchCustomerByIdFailure) yield call(onFetchCustomerByIdFailure, response.data);
        }
    } catch (error) {
        if (onFetchCustomerByIdError) yield call(onFetchCustomerByIdError, error);
    }
}

export function* onWatchFetchCustomerById() {
    yield takeLatest(fetchCustomerById.type, onFetchCustomerById);
}

// ============================================================
// SAGA: updateCustomer
// FIX: pass the already-mapped camelCase `customer` object to the
// success callback instead of the raw snake_case response.data.
// ============================================================
function* onUpdateCustomer(action) {
    const { param, onUpdateCustomerSuccess, onUpdateCustomerFailure, onUpdateCustomerError } =
        action.payload || {};

    try {
        const { customerId, ...form } = param || {};
        const payload = toBackendPayload(form);
        const response = yield call(NetworkManager.updateCustomer, customerId, payload);

        if (response.status === 200) {
            const customer = toFrontendCustomer(response.data);
            yield put(updateCustomerInList(customer));
            if (onUpdateCustomerSuccess) yield call(onUpdateCustomerSuccess, customer);
        } else {
            if (onUpdateCustomerFailure) yield call(onUpdateCustomerFailure, response.data);
        }
    } catch (error) {
        const data = error?.response?.data;
        if (data && onUpdateCustomerFailure) yield call(onUpdateCustomerFailure, data);
        else if (onUpdateCustomerError) yield call(onUpdateCustomerError, error);
    }
}

export function* onWatchUpdateCustomer() {
    yield takeLatest(updateCustomer.type, onUpdateCustomer);
}

// ============================================================
// SAGA: deleteCustomer
// ============================================================
function* onDeleteCustomer(action) {
    const { param, onDeleteCustomerSuccess, onDeleteCustomerFailure, onDeleteCustomerError } =
        action.payload || {};

    try {
        const response = yield call(NetworkManager.deleteCustomer, param?.customerId);

        if (response.status === 200) {
            yield put(removeCustomerFromList(param?.customerId));
            if (onDeleteCustomerSuccess) yield call(onDeleteCustomerSuccess, response.data);
        } else {
            if (onDeleteCustomerFailure) yield call(onDeleteCustomerFailure, response.data);
        }
    } catch (error) {
        // H-7: the backend returns a 409 with an actionable detail when a
        // customer still has quotations. Surface it via Failure.
        const data = error?.response?.data;
        if (data && onDeleteCustomerFailure) yield call(onDeleteCustomerFailure, data);
        else if (onDeleteCustomerError) yield call(onDeleteCustomerError, error);
    }
}

export function* onWatchDeleteCustomer() {
    yield takeLatest(deleteCustomer.type, onDeleteCustomer);
}
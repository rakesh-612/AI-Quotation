import NetworkManager from "@/app/services/NetworkManager";
import {
    createQuotation,
    fetchQuotations,
    fetchQuotationById,
    updateQuotation,
    updateQuotationStatus,
    deleteQuotation,
    fetchQuotationItems,
    downloadQuotationPdf,
    sendQuotation,
    generateAiQuotation,
    setQuotations,
    setSelectedQuotation,
    addQuotationToList,
    updateQuotationInList,
    updateQuotationStatusInList,
    removeQuotationFromList,
    setQuotationItems,
} from "@/app/slices/QuotationSlice/QuotationSlice";
import { call, put, takeLatest } from "redux-saga/effects";

// ── Field mapping helper ─────────────────────────────────────
// Backend QuotationResponse (quotation_schema.py) returns snake_case fields:
// quotation_number, customer_id, subtotal, discount, tax, grand_total,
// status, created_at.
//
// NOTE on gaps:
// - `customerName`: the backend only returns customer_id, not a joined name.
//   We resolve it here from an optional `customerLookup` map (id -> company
//   name) if the caller has one (e.g. from the already-loaded customer list).
//   If no lookup is supplied, we fall back to showing the id. The detail
//   view (QuotationDetailView.js) resolves the full customer record
//   separately via fetchCustomerById, so this fallback only matters for
//   list/dashboard contexts.
// - `validUntil`: the backend Quotation model has no validity-date concept
//   at all. Left undefined here rather than fabricated — if you need this,
//   it requires a new column/field on the backend Quotation model first.
const toFrontendQuotation = (q, customerLookup = {}) => ({
    id: q.id,
    quoteNumber: q.quotation_number,
    customerId: q.customer_id,
    customerName: customerLookup[q.customer_id] || `Customer #${q.customer_id}`,
    subtotal: q.subtotal,
    discount: q.discount,
    tax: q.tax,
    grandTotal: q.grand_total,
    status: q.status,
    createdAt: q.created_at, // NEW — now returned by the backend schema
    // validUntil: not provided by backend
});

// ============================================================
// SAGA: createQuotation
// PURPOSE: param shape matches backend QuotationCreate directly:
//          { customer_id, discount, tax, items: [{ product_id, quantity }] }
// ============================================================
function* onCreateQuotation(action) {
    const { param, onCreateQuotationSuccess, onCreateQuotationFailure, onCreateQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.createQuotation, param);

        if (response.status === 200 || response.status === 201) {
            const quotation = toFrontendQuotation(response.data, param?.customerLookup);
            yield put(addQuotationToList(quotation));
            // Also stash as "selected" so a post-create view (popup) can
            // render immediately without an extra fetch.
            yield put(setSelectedQuotation(quotation));
            if (onCreateQuotationSuccess) yield call(onCreateQuotationSuccess, quotation);
        } else {
            if (onCreateQuotationFailure) yield call(onCreateQuotationFailure, response.data);
        }
    } catch (error) {
        if (onCreateQuotationError) yield call(onCreateQuotationError, error);
    }
}

export function* onWatchCreateQuotation() {
    yield takeLatest(createQuotation.type, onCreateQuotation);
}

// ============================================================
// SAGA: fetchQuotations
// ============================================================
function* onFetchQuotations(action) {
    const { param, onFetchQuotationsSuccess, onFetchQuotationsFailure, onFetchQuotationsError } = action.payload || {};

    try {
        // param may optionally include `customerLookup: { [id]: companyName }`
        // built by the caller from already-loaded customers, for display only.
        const { customerLookup, ...queryParams } = param || {};
        const response = yield call(NetworkManager.getQuotations, queryParams);

        if (response.status === 200) {
            const quotations = (response.data || []).map((q) => toFrontendQuotation(q, customerLookup));
            yield put(setQuotations(quotations));
            if (onFetchQuotationsSuccess) yield call(onFetchQuotationsSuccess, quotations);
        } else {
            if (onFetchQuotationsFailure) yield call(onFetchQuotationsFailure, response.data);
        }
    } catch (error) {
        if (onFetchQuotationsError) yield call(onFetchQuotationsError, error);
    }
}

export function* onWatchFetchQuotations() {
    yield takeLatest(fetchQuotations.type, onFetchQuotations);
}

// ============================================================
// SAGA: fetchQuotationById
// ============================================================
function* onFetchQuotationById(action) {
    const { param, onFetchQuotationByIdSuccess, onFetchQuotationByIdFailure, onFetchQuotationByIdError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getQuotationById, param?.quotationId);

        if (response.status === 200) {
            const quotation = toFrontendQuotation(response.data, param?.customerLookup);
            yield put(setSelectedQuotation(quotation));
            if (onFetchQuotationByIdSuccess) yield call(onFetchQuotationByIdSuccess, quotation);
        } else {
            if (onFetchQuotationByIdFailure) yield call(onFetchQuotationByIdFailure, response.data);
        }
    } catch (error) {
        if (onFetchQuotationByIdError) yield call(onFetchQuotationByIdError, error);
    }
}

export function* onWatchFetchQuotationById() {
    yield takeLatest(fetchQuotationById.type, onFetchQuotationById);
}

// ============================================================
// SAGA: updateQuotation
// PURPOSE: param: { quotationId, ...QuotationUpdate fields, customerLookup? }
// ============================================================
function* onUpdateQuotation(action) {
    const { param, onUpdateQuotationSuccess, onUpdateQuotationFailure, onUpdateQuotationError } = action.payload || {};

    try {
        const { quotationId, customerLookup, ...updateFields } = param || {};
        const response = yield call(NetworkManager.updateQuotation, quotationId, updateFields);

        if (response.status === 200) {
            const quotation = toFrontendQuotation(response.data, customerLookup);
            yield put(updateQuotationInList(quotation));
            yield put(setSelectedQuotation(quotation));
            if (onUpdateQuotationSuccess) yield call(onUpdateQuotationSuccess, quotation);
        } else {
            if (onUpdateQuotationFailure) yield call(onUpdateQuotationFailure, response.data);
        }
    } catch (error) {
        if (onUpdateQuotationError) yield call(onUpdateQuotationError, error);
    }
}

export function* onWatchUpdateQuotation() {
    yield takeLatest(updateQuotation.type, onUpdateQuotation);
}

// ============================================================
// SAGA: updateQuotationStatus
// PURPOSE: param: { quotationId, status }
//          Backend route is PATCH /quotations/{id}/status?status=...
//          Used for both the generic status dropdown AND the Accept/Reject
//          buttons on the detail view (status="approved" / "rejected").
// ============================================================
function* onUpdateQuotationStatus(action) {
    const { param, onUpdateQuotationStatusSuccess, onUpdateQuotationStatusFailure, onUpdateQuotationStatusError } = action.payload || {};

    try {
        const { quotationId, status } = param || {};
        const response = yield call(NetworkManager.updateQuotationStatus, quotationId, status);

        if (response.status === 200) {
            yield put(updateQuotationStatusInList({ quotationId, status }));
            if (onUpdateQuotationStatusSuccess) yield call(onUpdateQuotationStatusSuccess, response.data);
        } else {
            if (onUpdateQuotationStatusFailure) yield call(onUpdateQuotationStatusFailure, response.data);
        }
    } catch (error) {
        if (onUpdateQuotationStatusError) yield call(onUpdateQuotationStatusError, error);
    }
}

export function* onWatchUpdateQuotationStatus() {
    yield takeLatest(updateQuotationStatus.type, onUpdateQuotationStatus);
}

// ============================================================
// SAGA: deleteQuotation
// ============================================================
function* onDeleteQuotation(action) {
    const { param, onDeleteQuotationSuccess, onDeleteQuotationFailure, onDeleteQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.deleteQuotation, param?.quotationId);

        if (response.status === 200) {
            yield put(removeQuotationFromList(param?.quotationId));
            if (onDeleteQuotationSuccess) yield call(onDeleteQuotationSuccess, response.data);
        } else {
            if (onDeleteQuotationFailure) yield call(onDeleteQuotationFailure, response.data);
        }
    } catch (error) {
        if (onDeleteQuotationError) yield call(onDeleteQuotationError, error);
    }
}

export function* onWatchDeleteQuotation() {
    yield takeLatest(deleteQuotation.type, onDeleteQuotation);
}

// ============================================================
// SAGA: fetchQuotationItems
// ============================================================
function* onFetchQuotationItems(action) {
    const { param, onFetchQuotationItemsSuccess, onFetchQuotationItemsFailure, onFetchQuotationItemsError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getQuotationItems, param?.quotationId);

        if (response.status === 200) {
            yield put(setQuotationItems(response.data));
            if (onFetchQuotationItemsSuccess) yield call(onFetchQuotationItemsSuccess, response.data);
        } else {
            if (onFetchQuotationItemsFailure) yield call(onFetchQuotationItemsFailure, response.data);
        }
    } catch (error) {
        if (onFetchQuotationItemsError) yield call(onFetchQuotationItemsError, error);
    }
}

export function* onWatchFetchQuotationItems() {
    yield takeLatest(fetchQuotationItems.type, onFetchQuotationItems);
}

// ============================================================
// SAGA: downloadQuotationPdf
// PURPOSE: response.data is a Blob (axios responseType: 'blob').
//          We trigger a browser download via a temporary <a> link rather
//          than returning the blob through state, since binary blobs don't
//          belong in serializable Redux state.
// ============================================================
function* onDownloadQuotationPdf(action) {
    const { param, onDownloadQuotationPdfSuccess, onDownloadQuotationPdfFailure, onDownloadQuotationPdfError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.downloadQuotationPdf, param?.quotationId);

        if (response.status === 200) {
            if (typeof window !== "undefined") {
                const blobUrl = window.URL.createObjectURL(response.data);
                const link = document.createElement("a");
                link.href = blobUrl;
                link.download = param?.fileName || `quotation_${param?.quotationId}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl);
            }
            if (onDownloadQuotationPdfSuccess) yield call(onDownloadQuotationPdfSuccess, response.data);
        } else {
            if (onDownloadQuotationPdfFailure) yield call(onDownloadQuotationPdfFailure, response.data);
        }
    } catch (error) {
        if (onDownloadQuotationPdfError) yield call(onDownloadQuotationPdfError, error);
    }
}

export function* onWatchDownloadQuotationPdf() {
    yield takeLatest(downloadQuotationPdf.type, onDownloadQuotationPdf);
}

// ============================================================
// SAGA: sendQuotation
// ============================================================
function* onSendQuotation(action) {
    const { param, onSendQuotationSuccess, onSendQuotationFailure, onSendQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.sendQuotation, param?.quotationId);

        if (response.status === 200) {
            yield put(updateQuotationStatusInList({ quotationId: param?.quotationId, status: "sent" }));
            if (onSendQuotationSuccess) yield call(onSendQuotationSuccess, response.data);
        } else {
            if (onSendQuotationFailure) yield call(onSendQuotationFailure, response.data);
        }
    } catch (error) {
        if (onSendQuotationError) yield call(onSendQuotationError, error);
    }
}

export function* onWatchSendQuotation() {
    yield takeLatest(sendQuotation.type, onSendQuotation);
}

// ============================================================
// SAGA: generateAiQuotation
// PURPOSE: param: { requirement: string }
//          Returns a priced breakdown (not a persisted quotation) — caller
//          decides whether to then call createQuotation with the result.
// ============================================================
function* onGenerateAiQuotation(action) {
    const { param, onGenerateAiQuotationSuccess, onGenerateAiQuotationFailure, onGenerateAiQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.generateAiQuotation, param);

        if (response.status === 200) {
            if (onGenerateAiQuotationSuccess) yield call(onGenerateAiQuotationSuccess, response.data);
        } else {
            if (onGenerateAiQuotationFailure) yield call(onGenerateAiQuotationFailure, response.data);
        }
    } catch (error) {
        if (onGenerateAiQuotationError) yield call(onGenerateAiQuotationError, error);
    }
}

export function* onWatchGenerateAiQuotation() {
    yield takeLatest(generateAiQuotation.type, onGenerateAiQuotation);
}
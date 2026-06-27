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
    duplicateQuotation,
    generateAiQuotation,
    duplicateQuotation,
    setQuotations,
    setSelectedQuotation,
    addQuotationToList,
    updateQuotationInList,
    updateQuotationStatusInList,
    removeQuotationFromList,
    setQuotationItems,
} from "@/app/slices/QuotationSlice/QuotationSlice";
import { call, put, takeLatest } from "redux-saga/effects";

const formatDateForDisplay = (iso) => {
    if (!iso) return undefined;
    try {
        return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    } catch {
        return undefined;
    }
};

// ── Field mapping helper ─────────────────────────────────────
// Backend QuotationResponse (quotation_schema.py) returns snake_case fields:
// quotation_number, customer_id, subtotal, discount, tax, grand_total,
// status, created_at, valid_until.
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
    createdAt: q.created_at,
    validUntil: formatDateForDisplay(q.valid_until),
    validUntilRaw: q.valid_until,
});

// ============================================================
// SAGA: createQuotation
// ============================================================
function* onCreateQuotation(action) {
    const { param, onCreateQuotationSuccess, onCreateQuotationFailure, onCreateQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.createQuotation, param);

        if (response.status === 200 || response.status === 201) {
            const quotation = toFrontendQuotation(response.data, param?.customerLookup);
            yield put(addQuotationToList(quotation));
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
// SAGA: duplicateQuotation
// NEW (Point 10) — clones a quotation via POST /quotations/{id}/duplicate
// ============================================================
function* onDuplicateQuotation(action) {
    const { param, onDuplicateQuotationSuccess, onDuplicateQuotationFailure, onDuplicateQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.duplicateQuotation, param?.quotationId);

        if (response.status === 200 || response.status === 201) {
            const quotation = toFrontendQuotation(response.data, param?.customerLookup);
            yield put(addQuotationToList(quotation));
            if (onDuplicateQuotationSuccess) yield call(onDuplicateQuotationSuccess, quotation);
        } else {
            if (onDuplicateQuotationFailure) yield call(onDuplicateQuotationFailure, response.data);
        }
    } catch (error) {
        if (onDuplicateQuotationError) yield call(onDuplicateQuotationError, error);
    }
}

export function* onWatchDuplicateQuotation() {
    yield takeLatest(duplicateQuotation.type, onDuplicateQuotation);
}

// ============================================================
// SAGA: generateAiQuotation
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

// ============================================================
// SAGA: duplicateQuotation
// NEW (Point 10 enhancement) — "Clone Quotation".
// PURPOSE: param: { quotationId }
//   1. Fetch the source quotation's items + header.
//   2. Create a brand new quotation (new quotation_number, status reset
//      to "draft", fresh valid_until via the backend's own 15-day default)
//      with the same customer, discount, tax, and line items.
// This intentionally does NOT call a dedicated backend "/duplicate"
// endpoint — composing the two existing endpoints client-side avoids
// adding new backend surface area for what's fundamentally just
// "create with pre-filled values".
// ============================================================
function* onDuplicateQuotation(action) {
    const { param, onDuplicateQuotationSuccess, onDuplicateQuotationFailure, onDuplicateQuotationError } = action.payload || {};

    try {
        const sourceResponse = yield call(NetworkManager.getQuotationById, param?.quotationId);
        if (sourceResponse.status !== 200) {
            if (onDuplicateQuotationFailure) yield call(onDuplicateQuotationFailure, sourceResponse.data);
            return;
        }

        const itemsResponse = yield call(NetworkManager.getQuotationItems, param?.quotationId);
        if (itemsResponse.status !== 200) {
            if (onDuplicateQuotationFailure) yield call(onDuplicateQuotationFailure, itemsResponse.data);
            return;
        }

        const source = sourceResponse.data;
        const items = itemsResponse.data || [];

        if (items.length === 0) {
            if (onDuplicateQuotationFailure) {
                yield call(onDuplicateQuotationFailure, { detail: "This quotation has no items to duplicate." });
            }
            return;
        }

        const createResponse = yield call(NetworkManager.createQuotation, {
            customer_id: source.customer_id,
            discount: source.discount,
            tax: source.tax,
            items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
        });

        if (createResponse.status === 200 || createResponse.status === 201) {
            const quotation = toFrontendQuotation(createResponse.data, param?.customerLookup);
            yield put(addQuotationToList(quotation));
            yield put(setSelectedQuotation(quotation));
            if (onDuplicateQuotationSuccess) yield call(onDuplicateQuotationSuccess, quotation);
        } else {
            if (onDuplicateQuotationFailure) yield call(onDuplicateQuotationFailure, createResponse.data);
        }
    } catch (error) {
        if (onDuplicateQuotationError) yield call(onDuplicateQuotationError, error);
    }
}

export function* onWatchDuplicateQuotation() {
    yield takeLatest(duplicateQuotation.type, onDuplicateQuotation);
}
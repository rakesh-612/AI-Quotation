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
// The backend now returns customer_name on QuotationResponse directly (M-5),
// so we prefer that and fall back to any client-provided lookup only if it's
// somehow missing.
const toFrontendQuotation = (q, customerLookup = {}) => ({
    id: q.id,
    quoteNumber: q.quotation_number,
    customerId: q.customer_id,
    customerName: q.customer_name || customerLookup[q.customer_id] || `Customer #${q.customer_id}`,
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
            // FIX (M-3): the list endpoint now returns { items, total, page,
            // limit } instead of a bare array, so real pagination is possible.
            const payload = response.data || {};
            const rows = Array.isArray(payload) ? payload : payload.items || [];
            const total = Array.isArray(payload) ? rows.length : payload.total ?? rows.length;
            const quotations = rows.map((q) => toFrontendQuotation(q, customerLookup));
            yield put(setQuotations(quotations));
            if (onFetchQuotationsSuccess) yield call(onFetchQuotationsSuccess, { items: quotations, total });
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
// SAGA: duplicateQuotation  — "Clone Quotation".
//
// FIX (L-1): this used to reimplement duplication client-side with three
// sequential calls (GET /{id}, GET /{id}/items, POST /), which was
// non-atomic (a mid-way failure could leave a partial or nothing), tripled
// latency, and dropped valid_until. The backend already has a correct,
// atomic POST /quotations/{id}/duplicate endpoint - and NetworkManager
// already wraps it - so we call that directly.
// ============================================================
function* onDuplicateQuotation(action) {
    const { param, onDuplicateQuotationSuccess, onDuplicateQuotationFailure, onDuplicateQuotationError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.duplicateQuotation, param?.quotationId);

        if (response.status === 200 || response.status === 201) {
            const quotation = toFrontendQuotation(response.data, param?.customerLookup);
            yield put(addQuotationToList(quotation));
            yield put(setSelectedQuotation(quotation));
            if (onDuplicateQuotationSuccess) yield call(onDuplicateQuotationSuccess, quotation);
        } else {
            if (onDuplicateQuotationFailure) yield call(onDuplicateQuotationFailure, response.data);
        }
    } catch (error) {
        // Surface the backend's real 400/404 detail (e.g. "no items to duplicate").
        const detail = error?.response?.data;
        if (detail && onDuplicateQuotationFailure) {
            yield call(onDuplicateQuotationFailure, detail);
        } else if (onDuplicateQuotationError) {
            yield call(onDuplicateQuotationError, error);
        }
    }
}

export function* onWatchDuplicateQuotation() {
    yield takeLatest(duplicateQuotation.type, onDuplicateQuotation);
}
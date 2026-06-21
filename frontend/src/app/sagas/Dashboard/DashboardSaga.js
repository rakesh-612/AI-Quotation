import NetworkManager from "@/app/services/NetworkManager";
import {
    fetchDashboardSummary,
    fetchRecentQuotations,
    fetchStatusSummary,
    setDashboardSummary,
    setRecentQuotations,
    setStatusSummary,
} from "@/app/slices/DashboardSlice/DashboardSlice";
import { call, put, takeLatest } from "redux-saga/effects";

// ── Field mapping helpers ────────────────────────────────────
// Backend /dashboard/summary (dashboard.py) returns snake_case:
// total_customers, total_products, total_quotations, total_revenue.
const toFrontendSummary = (s) => ({
    totalCustomers: s.total_customers,
    totalProducts: s.total_products,
    totalQuotations: s.total_quotations,
    totalRevenue: s.total_revenue,
});

// Same quotation shape used in QuotationSaga.js, kept in sync here so
// recent-quotations rows render with the fields QuotationsList.js expects.
// NOTE: customerName / validUntil have the same backend gaps documented in
// QuotationSaga.js — no joined customer name or validity-date field exists
// on the backend today.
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
});

// Backend /dashboard/status-summary returns: draft, sent, approved, rejected.
// NOTE: QuotationsList.js filter tabs use "Accepted", not "Approved" — the
// backend's actual status value is "approved" (see quotation.py status
// field default + PATCH route). Mapped here as `approved` to match what the
// backend really returns; if the UI needs "Accepted" wording, that's a
// frontend label change, not a data mapping issue.
const toFrontendStatusSummary = (s) => ({
    draft: s.draft,
    sent: s.sent,
    approved: s.approved,
    rejected: s.rejected,
});

// ============================================================
// SAGA: fetchDashboardSummary
// ============================================================
function* onFetchDashboardSummary(action) {
    const { onFetchDashboardSummarySuccess, onFetchDashboardSummaryFailure, onFetchDashboardSummaryError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getDashboardSummary);

        if (response.status === 200) {
            const summary = toFrontendSummary(response.data);
            yield put(setDashboardSummary(summary));
            if (onFetchDashboardSummarySuccess) yield call(onFetchDashboardSummarySuccess, summary);
        } else {
            if (onFetchDashboardSummaryFailure) yield call(onFetchDashboardSummaryFailure, response.data);
        }
    } catch (error) {
        if (onFetchDashboardSummaryError) yield call(onFetchDashboardSummaryError, error);
    }
}

export function* onWatchFetchDashboardSummary() {
    yield takeLatest(fetchDashboardSummary.type, onFetchDashboardSummary);
}

// ============================================================
// SAGA: fetchRecentQuotations
// PURPOSE: param: { limit?: number, customerLookup?: { [id]: companyName } }
// ============================================================
function* onFetchRecentQuotations(action) {
    const { param, onFetchRecentQuotationsSuccess, onFetchRecentQuotationsFailure, onFetchRecentQuotationsError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getRecentQuotations, param?.limit);

        if (response.status === 200) {
            const quotations = (response.data || []).map((q) => toFrontendQuotation(q, param?.customerLookup));
            yield put(setRecentQuotations(quotations));
            if (onFetchRecentQuotationsSuccess) yield call(onFetchRecentQuotationsSuccess, quotations);
        } else {
            if (onFetchRecentQuotationsFailure) yield call(onFetchRecentQuotationsFailure, response.data);
        }
    } catch (error) {
        if (onFetchRecentQuotationsError) yield call(onFetchRecentQuotationsError, error);
    }
}

export function* onWatchFetchRecentQuotations() {
    yield takeLatest(fetchRecentQuotations.type, onFetchRecentQuotations);
}

// ============================================================
// SAGA: fetchStatusSummary
// ============================================================
function* onFetchStatusSummary(action) {
    const { onFetchStatusSummarySuccess, onFetchStatusSummaryFailure, onFetchStatusSummaryError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getStatusSummary);

        if (response.status === 200) {
            const statusSummary = toFrontendStatusSummary(response.data);
            yield put(setStatusSummary(statusSummary));
            if (onFetchStatusSummarySuccess) yield call(onFetchStatusSummarySuccess, statusSummary);
        } else {
            if (onFetchStatusSummaryFailure) yield call(onFetchStatusSummaryFailure, response.data);
        }
    } catch (error) {
        if (onFetchStatusSummaryError) yield call(onFetchStatusSummaryError, error);
    }
}

export function* onWatchFetchStatusSummary() {
    yield takeLatest(fetchStatusSummary.type, onFetchStatusSummary);
}
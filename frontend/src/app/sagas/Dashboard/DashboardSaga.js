import NetworkManager from "@/app/services/NetworkManager";
import {
    fetchDashboardSummary,
    fetchRecentQuotations,
    fetchStatusSummary,
    fetchRevenueTrend,
    setDashboardSummary,
    setRecentQuotations,
    setStatusSummary,
    setRevenueTrend,
} from "@/app/slices/DashboardSlice/DashboardSlice";
import { call, put, takeLatest } from "redux-saga/effects";

// ── Field mapping helpers ────────────────────────────────────
const toFrontendSummary = (s) => ({
    totalCustomers: s.total_customers,
    totalProducts: s.total_products,
    totalQuotations: s.total_quotations,
    totalRevenue: s.total_revenue,
});

const toFrontendQuotation = (q, customerLookup = {}) => ({
    id: q.id,
    quoteNumber: q.quotation_number,
    customerId: q.customer_id,
    // M-5: recent-quotations now includes customer_name resolved server-side.
    customerName: q.customer_name || customerLookup[q.customer_id] || `Customer #${q.customer_id}`,
    subtotal: q.subtotal,
    discount: q.discount,
    tax: q.tax,
    grandTotal: q.grand_total,
    status: q.status,
});

const toFrontendStatusSummary = (s) => ({
    draft: s.draft,
    sent: s.sent,
    approved: s.approved,
    rejected: s.rejected,
});

// NEW (Point 10) — backend returns [{month, revenue}]; pass through as-is,
// it's already shaped for the chart.
const toFrontendRevenueTrend = (data) => (data || []).map((d) => ({
    month: d.month,
    revenue: d.revenue,
}));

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

// ============================================================
// SAGA: fetchRevenueTrend
// NEW (Point 10 enhancement) — backs the Dashboard revenue trend chart.
// PURPOSE: param: { months?: number } (defaults to 6 on the backend)
// ============================================================
function* onFetchRevenueTrend(action) {
    const { param, onFetchRevenueTrendSuccess, onFetchRevenueTrendFailure, onFetchRevenueTrendError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getRevenueTrend, param?.months);

        if (response.status === 200) {
            const trend = toFrontendRevenueTrend(response.data);
            yield put(setRevenueTrend(trend));
            if (onFetchRevenueTrendSuccess) yield call(onFetchRevenueTrendSuccess, trend);
        } else {
            if (onFetchRevenueTrendFailure) yield call(onFetchRevenueTrendFailure, response.data);
        }
    } catch (error) {
        if (onFetchRevenueTrendError) yield call(onFetchRevenueTrendError, error);
    }
}

export function* onWatchFetchRevenueTrend() {
    yield takeLatest(fetchRevenueTrend.type, onFetchRevenueTrend);
}
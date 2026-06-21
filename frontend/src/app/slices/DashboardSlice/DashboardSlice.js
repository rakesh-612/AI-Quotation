import { createSlice } from "@reduxjs/toolkit";

const dashboardInitialState = {
    summary: {
        totalCustomers: 0,
        totalProducts: 0,
        totalQuotations: 0,
        totalRevenue: 0,
    },
    recentQuotations: [],
    statusSummary: {
        draft: 0,
        sent: 0,
        approved: 0,
        rejected: 0,
    },
};

export const dashboardSlice = createSlice({
    name: "dashboardSlice",
    initialState: dashboardInitialState,
    reducers: {
        // ── Saga-triggered actions (body handled in DashboardSaga) ──
        fetchDashboardSummary: () => { },
        fetchRecentQuotations: () => { },
        fetchStatusSummary: () => { },

        // ── Reducers that mutate state directly ─────────────────
        setDashboardSummary: (state, action) => {
            state.summary = action.payload;
        },
        setRecentQuotations: (state, action) => {
            state.recentQuotations = action.payload;
        },
        setStatusSummary: (state, action) => {
            state.statusSummary = action.payload;
        },
        clearDashboardState: () => dashboardInitialState,
    },
});

export const {
    fetchDashboardSummary,
    fetchRecentQuotations,
    fetchStatusSummary,
    setDashboardSummary,
    setRecentQuotations,
    setStatusSummary,
    clearDashboardState,
} = dashboardSlice.actions;

export default dashboardSlice.reducer;
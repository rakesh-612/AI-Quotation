import { createSlice } from "@reduxjs/toolkit";

const quotationInitialState = {
    list: [],
    selected: null,
    items: [],
    pagination: {
        page: 1,
        limit: 10,
    },
};

export const quotationSlice = createSlice({
    name: "quotationSlice",
    initialState: quotationInitialState,
    reducers: {
        // ── Saga-triggered actions (body handled in QuotationSaga) ──
        createQuotation: () => { },
        fetchQuotations: () => { },
        fetchQuotationById: () => { },
        updateQuotation: () => { },
        updateQuotationStatus: () => { },
        deleteQuotation: () => { },
        fetchQuotationItems: () => { },
        downloadQuotationPdf: () => { },
        sendQuotation: () => { },
        duplicateQuotation: () => { }, // NEW — Point 10 enhancement
        generateAiQuotation: () => { },

        // ── Reducers that mutate state directly ─────────────────
        setQuotations: (state, action) => {
            state.list = action.payload;
        },
        setSelectedQuotation: (state, action) => {
            state.selected = action.payload;
        },
        addQuotationToList: (state, action) => {
            state.list = [action.payload, ...state.list];
        },
        updateQuotationInList: (state, action) => {
            const updated = action.payload;
            state.list = state.list.map((q) =>
                (q._id || q.id) === (updated._id || updated.id) ? updated : q
            );
            if (state.selected && (state.selected._id || state.selected.id) === (updated._id || updated.id)) {
                state.selected = updated;
            }
        },
        updateQuotationStatusInList: (state, action) => {
            const { quotationId, status } = action.payload;
            state.list = state.list.map((q) =>
                (q._id || q.id) === quotationId ? { ...q, status } : q
            );
            if (state.selected && (state.selected._id || state.selected.id) === quotationId) {
                state.selected = { ...state.selected, status };
            }
        },
        removeQuotationFromList: (state, action) => {
            const removedId = action.payload;
            state.list = state.list.filter((q) => (q._id || q.id) !== removedId);
        },
        setQuotationItems: (state, action) => {
            state.items = action.payload;
        },
        clearQuotationState: () => quotationInitialState,
    },
});

export const {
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
    clearQuotationState,
} = quotationSlice.actions;

export default quotationSlice.reducer;
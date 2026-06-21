import { createSlice } from "@reduxjs/toolkit";

const customerInitialState = {
    list: [],
    selected: null,
    pagination: {
        page: 1,
        limit: 10,
    },
};

export const customerSlice = createSlice({
    name: "customerSlice",
    initialState: customerInitialState,
    reducers: {
        // ── Saga-triggered actions (body handled in CustomerSaga) ──
        fetchCustomers: () => { },
        addCustomer: () => { },
        fetchCustomerById: () => { },
        updateCustomer: () => { },
        deleteCustomer: () => { },

        // ── Reducers that mutate state directly ─────────────────
        setCustomers: (state, action) => {
            state.list = action.payload;
        },
        setSelectedCustomer: (state, action) => {
            state.selected = action.payload;
        },
        addCustomerToList: (state, action) => {
            state.list = [action.payload, ...state.list];
        },
        updateCustomerInList: (state, action) => {
            const updated = action.payload;
            state.list = state.list.map((c) =>
                (c._id || c.id) === (updated._id || updated.id) ? updated : c
            );
            if (state.selected && (state.selected._id || state.selected.id) === (updated._id || updated.id)) {
                state.selected = updated;
            }
        },
        removeCustomerFromList: (state, action) => {
            const removedId = action.payload;
            state.list = state.list.filter((c) => (c._id || c.id) !== removedId);
        },
        clearCustomerState: () => customerInitialState,
    },
});

export const {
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
    clearCustomerState,
} = customerSlice.actions;

export default customerSlice.reducer;

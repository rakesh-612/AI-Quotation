import { createSlice } from "@reduxjs/toolkit";

const productInitialState = {
    list: [],
    selected: null,
    pagination: {
        page: 1,
        limit: 10,
    },
};

export const productSlice = createSlice({
    name: "productSlice",
    initialState: productInitialState,
    reducers: {
        // ── Saga-triggered actions (body handled in ProductSaga) ──
        fetchProducts: () => { },
        addProduct: () => { },
        fetchProductById: () => { },
        updateProduct: () => { },
        deleteProduct: () => { },

        // ── Reducers that mutate state directly ─────────────────
        setProducts: (state, action) => {
            state.list = action.payload;
        },
        setSelectedProduct: (state, action) => {
            state.selected = action.payload;
        },
        addProductToList: (state, action) => {
            state.list = [action.payload, ...state.list];
        },
        updateProductInList: (state, action) => {
            const updated = action.payload;
            state.list = state.list.map((p) =>
                (p._id || p.id) === (updated._id || updated.id) ? updated : p
            );
            if (state.selected && (state.selected._id || state.selected.id) === (updated._id || updated.id)) {
                state.selected = updated;
            }
        },
        removeProductFromList: (state, action) => {
            const removedId = action.payload;
            state.list = state.list.filter((p) => (p._id || p.id) !== removedId);
        },
        clearProductState: () => productInitialState,
    },
});

export const {
    fetchProducts,
    addProduct,
    fetchProductById,
    updateProduct,
    deleteProduct,
    setProducts,
    setSelectedProduct,
    addProductToList,
    updateProductInList,
    removeProductFromList,
    clearProductState,
} = productSlice.actions;

export default productSlice.reducer;

import { createSlice } from "@reduxjs/toolkit";
import { initialState } from '../state';

export const loginSlice = createSlice({
    name: "loginSlice",
    initialState: {
        ...initialState,
        redirectPath: '',
    },
    reducers: {

        createQuotation: () => { },
        fetchQuotations: () => { }, 

        fetchCustomers: () => { },
        addCustomer: () => { },

        fetchProducts: () => { },
        addProduct: () => { },

        sendAiChatMessage: () => { },

        fetchSettings: () => { },
        saveSettings: () => { },

    }
});

// Action creators are generated for each case reducer function
export const {

    createQuotation,
    fetchQuotations,

    fetchCustomers,
    addCustomer,

    fetchProducts,
    addProduct,

    sendAiChatMessage,

    fetchSettings,
    saveSettings,

} = loginSlice.actions;

export default loginSlice.reducer;
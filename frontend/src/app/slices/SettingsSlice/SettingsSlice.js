import { createSlice } from "@reduxjs/toolkit";

const settingsInitialState = {
    profile: {
        companyName: "",
        gstin: "",
        address: "",
        logoUrl: "",
        aiGroundingEnabled: true, // M-13
    },
};

export const settingsSlice = createSlice({
    name: "settingsSlice",
    initialState: settingsInitialState,
    reducers: {
        fetchSettings: () => { },
        updateSettings: () => { },
        setSettings: (state, action) => {
            state.profile = action.payload;
        },
        clearSettingsState: () => settingsInitialState,
    },
});

export const { fetchSettings, updateSettings, setSettings, clearSettingsState } = settingsSlice.actions;

export default settingsSlice.reducer;
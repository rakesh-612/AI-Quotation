import { createSlice } from "@reduxjs/toolkit";
import { initialState } from '../state';

export const loginSlice = createSlice({
    name: "loginSlice",
    initialState: {
        ...initialState,
        redirectPath: '',
        currentUser: null,
    },
    reducers: {
        authenticate: () => { },
        userInfo: (state, action) => {
            // FIX (L-4): removed a console.log that dumped the entire auth
            // state (including the token in the payload) to the browser console.
            return { ...state, ...{ userInfo: action.payload } };
        },
        verifyOTP: () => { },
        userLogout: () => { },
        logout: () => { },
        setRedirectPath: (state, action) => {
            state.redirectPath = action.payload;
        },

        // ── NEW: actually use GET /auth/me ───────────────────
        // Saga-triggered action — body handled in LoginSaga.
        fetchCurrentUser: () => { },
        setCurrentUser: (state, action) => {
            state.currentUser = action.payload;
        },
    }
});

// Action creators are generated for each case reducer function
export const {
    authenticate,
    userInfo,
    verifyOTP,
    userLogout,
    logout,
    setRedirectPath,
    fetchCurrentUser,
    setCurrentUser,
} = loginSlice.actions;

export default loginSlice.reducer;
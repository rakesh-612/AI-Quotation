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
            console.log('state:', state, ', action:', action)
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
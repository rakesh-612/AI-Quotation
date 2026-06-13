import { createSlice } from "@reduxjs/toolkit";
import { initialState } from '../state';

export const loginSlice = createSlice({
    name: "loginSlice",
    initialState: {
        ...initialState,
        redirectPath: '',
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
} = loginSlice.actions;

export default loginSlice.reducer;
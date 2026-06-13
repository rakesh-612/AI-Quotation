import NetworkManager from "@/app/services/NetworkManager";
import { authenticate, verifyOTP } from "@/app/slices/LoginSlice/LoginSlice";
import { call, put, takeLatest } from "redux-saga/effects";
// import { MOCKUP, API_ERROR_MSG } from '../../services/config';

function* onLogin(action) {
    const { param, onLoginAuthSuccess, onLoginAuthFailure, onLoginAuthError } = action.payload;

    try {
        // Call your custom API instead of Firebase
        const response = yield call(NetworkManager.login, param);
        console.log("NetworkManager.email response:", response);

        if (response.status === 200) {
            // Optional: Save email to localStorage if needed
            if (param?.email) {
                window.localStorage.setItem("userEmail", param.email);
            }

            if (onLoginAuthSuccess) yield call(onLoginAuthSuccess, response.data);
        } else {
            if (onLoginAuthFailure) yield call(onLoginAuthFailure, response.data);
        }
    } catch (error) {
        if (onLoginAuthError) yield call(onLoginAuthError, error);
    }
}

export function* onWatchLogin() {
    yield takeLatest(authenticate.type, onLogin);
}

function* onVerifyOTP(action) {
    const { param, onVerifyOTPSuccess, onVerifyOTPFailure, onVerifyOTPError } = action.payload;

    try {
        // Call your custom API instead of Firebase
        const response = yield call(NetworkManager.verifyOTP, param);
        console.log("NetworkManager.email response:", response);

        if (response.status === 200) {
            if (onVerifyOTPSuccess) yield call(onVerifyOTPSuccess, response.data);
        } else {
            if (onVerifyOTPFailure) yield call(onVerifyOTPFailure, response.data);
        }
    } catch (error) {
        if (onVerifyOTPError) yield call(onVerifyOTPError, error);
    }
}

export function* onWatchVerifyOTP() {
    yield takeLatest(verifyOTP.type, onVerifyOTP);
}
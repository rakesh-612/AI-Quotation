import NetworkManager from "@/app/services/NetworkManager";
import { authenticate, verifyOTP, fetchCurrentUser, setCurrentUser } from "@/app/slices/LoginSlice/LoginSlice";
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

// ============================================================
// SAGA: fetchCurrentUser
// NEW — actually calls GET /auth/me, which existed on the backend but was
// never used anywhere in the frontend. Sidebar.js now calls this on mount
// to confirm/refresh the displayed email from the server instead of
// trusting localStorage alone for the entire session.
// ============================================================
function* onFetchCurrentUser(action) {
    const { onFetchCurrentUserSuccess, onFetchCurrentUserFailure, onFetchCurrentUserError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getCurrentUser);

        if (response.status === 200) {
            yield put(setCurrentUser(response.data));
            // Keep localStorage in sync so other parts of the app (and the
            // 401 interceptor's cleanup) stay consistent.
            if (typeof window !== "undefined" && response.data?.email) {
                window.localStorage.setItem("userEmail", response.data.email);
            }
            if (onFetchCurrentUserSuccess) yield call(onFetchCurrentUserSuccess, response.data);
        } else {
            if (onFetchCurrentUserFailure) yield call(onFetchCurrentUserFailure, response.data);
        }
    } catch (error) {
        if (onFetchCurrentUserError) yield call(onFetchCurrentUserError, error);
    }
}

export function* onWatchFetchCurrentUser() {
    yield takeLatest(fetchCurrentUser.type, onFetchCurrentUser);
}
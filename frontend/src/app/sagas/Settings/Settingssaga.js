import NetworkManager from "@/app/services/NetworkManager";
import { fetchSettings, updateSettings, setSettings } from "@/app/slices/SettingsSlice/SettingsSlice";
import { call, put, takeLatest } from "redux-saga/effects";

const toFrontendSettings = (s) => ({
    companyName: s.company_name || "",
    gstin: s.gstin || "",
    address: s.address || "",
    logoUrl: s.logo_url || "",
    // M-13: whether AI chat may be grounded in the user's real business data.
    // Defaults to true to match the backend server_default.
    aiGroundingEnabled: s.ai_grounding_enabled ?? true,
});

const toBackendSettings = (form) => ({
    company_name: form.companyName,
    gstin: form.gstin,
    address: form.address,
    logo_url: form.logoUrl,
    ai_grounding_enabled: form.aiGroundingEnabled,
});

function* onFetchSettings(action) {
    const { onFetchSettingsSuccess, onFetchSettingsFailure, onFetchSettingsError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getSettings);

        if (response.status === 200) {
            const settings = toFrontendSettings(response.data);
            yield put(setSettings(settings));
            if (onFetchSettingsSuccess) yield call(onFetchSettingsSuccess, settings);
        } else {
            if (onFetchSettingsFailure) yield call(onFetchSettingsFailure, response.data);
        }
    } catch (error) {
        if (onFetchSettingsError) yield call(onFetchSettingsError, error);
    }
}

export function* onWatchFetchSettings() {
    yield takeLatest(fetchSettings.type, onFetchSettings);
}

function* onUpdateSettings(action) {
    const { param, onUpdateSettingsSuccess, onUpdateSettingsFailure, onUpdateSettingsError } = action.payload || {};

    try {
        const payload = toBackendSettings(param);
        const response = yield call(NetworkManager.updateSettings, payload);

        if (response.status === 200) {
            const settings = toFrontendSettings(response.data);
            yield put(setSettings(settings));
            if (onUpdateSettingsSuccess) yield call(onUpdateSettingsSuccess, settings);
        } else {
            if (onUpdateSettingsFailure) yield call(onUpdateSettingsFailure, response.data);
        }
    } catch (error) {
        if (onUpdateSettingsError) yield call(onUpdateSettingsError, error);
    }
}

export function* onWatchUpdateSettings() {
    yield takeLatest(updateSettings.type, onUpdateSettings);
}
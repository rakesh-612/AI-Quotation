import { combineReducers } from "redux";
import storage from "redux-persist/lib/storage";

import loginReducer from "./LoginSlice/LoginSlice";
import quotationReducer from "./QuotationSlice/QuotationSlice";
import customerReducer from "./CustomerSlice/CustomerSlice";
import productReducer from "./ProductSlice/ProductSlice";
import dashboardReducer from "./DashboardSlice/DashboardSlice";
import aiChatSlice from "./AiSlice/AiSlice";
import settingsReducer from "./SettingsSlice/SettingsSlice"; // NEW — Point 10

import { userLogout } from "./LoginSlice/LoginSlice";


const allReducers = combineReducers({
    loginSlice: loginReducer,
    quotation: quotationReducer,
    customer: customerReducer,
    product: productReducer,
    dashboard: dashboardReducer,
    aiChat: aiChatSlice,
    settings: settingsReducer, // NEW — Point 10
});

const rootReducer = (state, action) => {
    // FIX (L-2): this used to also test action.type === "login/userLogout", a
    // string that no action ever dispatches (the slice is named "loginSlice",
    // so the real type is "loginSlice/userLogout" === userLogout.type). The
    // dead literal is removed; the whole store is reset to its initial state
    // on userLogout, and the persisted mirror is cleared, so the next user on
    // this browser starts clean (H-1).
    if (action.type === userLogout.type) {
        storage.removeItem("persist:root");
        return allReducers(undefined, action);
    }

    return allReducers(state, action);
};

export default rootReducer;
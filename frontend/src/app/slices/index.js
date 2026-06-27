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

    if (action.type === "login/userLogout" || action.type === userLogout.type) {
        storage.removeItem("persist:root");
        return allReducers(undefined, action);
    }

    // if (action.type === userLogout.type) {
    //     storage.removeItem("persist:root");
    //     return allReducers(undefined, action);
    // }

    return allReducers(state, action);
};

export default rootReducer;
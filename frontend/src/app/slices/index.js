import { combineReducers } from "redux";
import storage from "redux-persist/lib/storage";

import loginReducer from "./LoginSlice/LoginSlice";

import { userLogout } from "./LoginSlice/LoginSlice";


const allReducers = combineReducers({
    loginSlice: loginReducer,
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
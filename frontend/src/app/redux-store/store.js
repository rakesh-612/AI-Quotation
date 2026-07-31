import { persistStore, persistReducer } from "redux-persist";
import { configureStore } from "@reduxjs/toolkit";
import storage from "redux-persist/lib/storage";
import createSagaMiddleware from "redux-saga";

import rootSaga from "../sagas/rootSaga";
import allReducers from "../slices";

// FIX (H-1, defense-in-depth): previously the ENTIRE store was persisted to
// localStorage, so one tenant's customers, products, quotations and revenue
// sat in the browser and were rehydrated on next load - surviving an
// incomplete logout and readable by anyone with the device. We now whitelist
// only non-sensitive UI settings; business data is always re-fetched from the
// API (scoped to the authenticated user) rather than restored from disk.
const persistConfig = {
  key: "root",
  storage,
  whitelist: ["settings"],
};

const persistedReducer = persistReducer(
  persistConfig,
  allReducers
);

const sagaMiddleware = createSagaMiddleware();

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
      thunk: false,
    }).concat(sagaMiddleware),
});

sagaMiddleware.run(rootSaga);

export const persistor = persistStore(store);
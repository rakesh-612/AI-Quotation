import { all, take, fork } from 'redux-saga/effects'
import { REHYDRATE } from 'redux-persist/lib/constants';
import { onWatchLogin, onWatchVerifyOTP, onWatchFetchCurrentUser } from './Login/LoginSaga';
import {
    onWatchCreateQuotation,
    onWatchFetchQuotations,
    onWatchFetchQuotationById,
    onWatchUpdateQuotation,
    onWatchUpdateQuotationStatus,
    onWatchDeleteQuotation,
    onWatchFetchQuotationItems,
    onWatchDownloadQuotationPdf,
    onWatchSendQuotation,
    onWatchGenerateAiQuotation,
} from './Quotation/QuotationSaga';
import {
    onWatchFetchCustomers,
    onWatchAddCustomer,
    onWatchFetchCustomerById,
    onWatchUpdateCustomer,
    onWatchDeleteCustomer,
} from './Customer/CustomerSaga';
import {
    onWatchFetchProducts,
    onWatchAddProduct,
    onWatchFetchProductById,
    onWatchUpdateProduct,
    onWatchDeleteProduct,
} from './Product/ProductSaga';
import {
    onWatchFetchDashboardSummary,
    onWatchFetchRecentQuotations,
    onWatchFetchStatusSummary,
} from './Dashboard/DashboardSaga';
import { onWatchSendAiChatMessage } from './Ai/AiSaga';

function* rootSaga() {
    yield take(REHYDRATE)
    yield all([
        onWatchLogin(),
        onWatchVerifyOTP(),
        onWatchFetchCurrentUser(), // NEW — wires up GET /auth/me

        onWatchCreateQuotation(),
        onWatchFetchQuotations(),
        onWatchFetchQuotationById(),
        onWatchUpdateQuotation(),
        onWatchUpdateQuotationStatus(),
        onWatchDeleteQuotation(),
        onWatchFetchQuotationItems(),
        onWatchDownloadQuotationPdf(),
        onWatchSendQuotation(),
        onWatchGenerateAiQuotation(),

        onWatchFetchCustomers(),
        onWatchAddCustomer(),
        onWatchFetchCustomerById(),
        onWatchUpdateCustomer(),
        onWatchDeleteCustomer(),

        onWatchFetchProducts(),
        onWatchAddProduct(),
        onWatchFetchProductById(),
        onWatchUpdateProduct(),
        onWatchDeleteProduct(),

        onWatchFetchDashboardSummary(),
        onWatchFetchRecentQuotations(),
        onWatchFetchStatusSummary(),

        onWatchSendAiChatMessage(),
    ]);
}

export default rootSaga;
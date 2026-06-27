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
    onWatchDuplicateQuotation,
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
    onWatchFetchRevenueTrend,
} from './Dashboard/DashboardSaga';
import { onWatchSendAiChatMessage } from './Ai/AiSaga';
import { onWatchFetchSettings, onWatchUpdateSettings } from './Settings/Settingssaga';

function* rootSaga() {
    yield take(REHYDRATE)
    yield all([
        onWatchLogin(),
        onWatchVerifyOTP(),
        onWatchFetchCurrentUser(),

        onWatchCreateQuotation(),
        onWatchFetchQuotations(),
        onWatchFetchQuotationById(),
        onWatchUpdateQuotation(),
        onWatchUpdateQuotationStatus(),
        onWatchDeleteQuotation(),
        onWatchFetchQuotationItems(),
        onWatchDownloadQuotationPdf(),
        onWatchSendQuotation(),
        onWatchDuplicateQuotation(),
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
        onWatchFetchRevenueTrend(),

        onWatchSendAiChatMessage(),

        onWatchFetchSettings(), // NEW — Point 10
        onWatchUpdateSettings(), // NEW — Point 10
    ]);
}

export default rootSaga;
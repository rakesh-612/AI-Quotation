import { all, take, fork } from 'redux-saga/effects'
import { REHYDRATE } from 'redux-persist/lib/constants';
import { onWatchLogin, onWatchVerifyOTP } from './Login/LoginSaga';

function* rootSaga() {
    yield take(REHYDRATE)
    yield all([
        onWatchLogin(),
        onWatchVerifyOTP(),
    ]);
}

export default rootSaga;
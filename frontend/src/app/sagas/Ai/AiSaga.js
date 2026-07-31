import NetworkManager from "@/app/services/NetworkManager";
import { sendAiChatMessage } from "@/app/slices/AiSlice/AiSlice";
import { call, takeLatest } from "redux-saga/effects";

// Keep at most this many prior turns of context. Beyond this the oldest
// turns are dropped rather than accumulated forever.
const MAX_HISTORY_TURNS = 10;

// ============================================================
// SAGA: sendAiChatMessage
// PURPOSE: AiChat.js sends { message, history }.
//
// FIX (M-8): history used to be flattened into the prompt string as
// "User: ...\nAssistant: ..." with no cap. Two problems: (1) it grew
// without bound, so a long chat eventually sent a huge prompt every turn
// (quadratic token cost, and eventually a hard failure); and (2) it let a
// user type "Assistant: <anything>" into their message to forge a turn and
// steer the model. The backend now accepts a structured `history` array of
// {role, content}, so we send the last N turns as real, separated messages -
// the message text can no longer masquerade as a different role, and only a
// bounded window is ever sent.
// ============================================================
function* onSendAiChatMessage(action) {
    const { param, onSendAiChatMessageSuccess, onSendAiChatMessageFailure, onSendAiChatMessageError } = action.payload || {};

    try {
        const history = (param?.history || [])
            .filter((m) => m && m.content && (m.role === "user" || m.role === "assistant"))
            .slice(-MAX_HISTORY_TURNS)
            .map((m) => ({ role: m.role, content: String(m.content) }));

        const response = yield call(NetworkManager.generateAiChatResponse, {
            prompt: param?.message,
            history,
        });

        if (response.status === 200) {
            // Backend AIResponse returns { response: string }.
            // Map to `reply` so AiChat.js fallback chain resolves cleanly.
            const mapped = { reply: response.data?.response };
            if (onSendAiChatMessageSuccess) yield call(onSendAiChatMessageSuccess, mapped);
        } else {
            if (onSendAiChatMessageFailure) yield call(onSendAiChatMessageFailure, response.data);
        }
    } catch (error) {
        if (onSendAiChatMessageError) yield call(onSendAiChatMessageError, error);
    }
}

export function* onWatchSendAiChatMessage() {
    yield takeLatest(sendAiChatMessage.type, onSendAiChatMessage);
}
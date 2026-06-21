import NetworkManager from "@/app/services/NetworkManager";
import { sendAiChatMessage } from "@/app/slices/AiSlice/AiSlice";
import { call, takeLatest } from "redux-saga/effects";

// ============================================================
// SAGA: sendAiChatMessage
// PURPOSE: AiChat.js sends { message, history }.
//          Backend /ai/generate only accepts a single `prompt` field so
//          we format the conversation history into the prompt string itself,
//          giving the model full context for multi-turn replies without any
//          backend schema changes.
// ============================================================
function* onSendAiChatMessage(action) {
    const { param, onSendAiChatMessageSuccess, onSendAiChatMessageFailure, onSendAiChatMessageError } = action.payload || {};

    try {
        // Build conversation context from history so the model can
        // reference prior messages — e.g. follow-up questions work correctly.
        const historyContext = (param?.history || [])
            .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
            .join("\n");

        const fullPrompt = historyContext
            ? `${historyContext}\nUser: ${param?.message}`
            : param?.message;

        const response = yield call(NetworkManager.generateAiChatResponse, { prompt: fullPrompt });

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
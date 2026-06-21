import { createSlice } from "@reduxjs/toolkit";

const aiChatInitialState = {};

export const aiChatSlice = createSlice({
    name: "aiChatSlice",
    initialState: aiChatInitialState,
    reducers: {
        // ── Saga-triggered action (body handled in AiChatSaga) ──
        sendAiChatMessage: () => { },

        // Conversation messages are managed in local component state (AiChat.js)
        // and do not need to live in Redux — they belong to the session only.
        clearAiChatState: () => aiChatInitialState,
    },
});

export const {
    sendAiChatMessage,
    clearAiChatState,
} = aiChatSlice.actions;

export default aiChatSlice.reducer;
"use client";

import { useState, useRef, useEffect } from "react";
import { useDispatch } from "react-redux";
import { SendHorizonal, Bot, User } from "lucide-react";
import AppShell from "../../sidebar/components/Sidebar";
import { sendAiChatMessage } from "@/app/slices/AiSlice/AiSlice";

const SUGGESTIONS = [
    "Summarize this month's quotes",
    "Which customers haven't responded?",
    "Help me write a follow-up message",
];

// ── Message bubble ───────────────────────────────────────────
const MessageBubble = ({ message }) => {
    const isUser = message.role === "user";
    return (
        <div className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
            <div
                className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${isUser ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500"
                    }`}
            >
                {isUser ? <User size={14} /> : <Bot size={14} />}
            </div>
            <div
                className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${isUser
                        ? "bg-blue-600 text-white rounded-tr-sm"
                        : "bg-slate-100 text-slate-700 rounded-tl-sm"
                    }`}
            >
                {message.content}
            </div>
        </div>
    );
};

// ── Typing indicator ─────────────────────────────────────────
const TypingIndicator = () => (
    <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Bot size={14} />
        </div>
        <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]" />
            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
            <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
        </div>
    </div>
);

// ── Welcome state ─────────────────────────────────────────────
const WelcomeState = ({ onSuggestion }) => (
    <div className="flex flex-col items-center justify-center flex-1 gap-5 py-16">
        <p className="text-sm text-slate-400 text-center">
            Ask anything about your quotations, customers, or get help writing follow-up messages.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
                <button
                    key={s}
                    onClick={() => onSuggestion(s)}
                    className="text-sm text-slate-600 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 px-4 py-2 rounded-full transition-colors"
                >
                    {s}
                </button>
            ))}
        </div>
    </div>
);

// ── AI Chat content ──────────────────────────────────────────
const AiChatContent = () => {
    const dispatch = useDispatch();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    const handleSend = (text) => {
        const trimmed = (text ?? input).trim();
        if (!trimmed || loading) return;

        const userMsg = { id: Date.now(), role: "user", content: trimmed };
        setMessages((prev) => [...prev, userMsg]);
        setInput("");
        setLoading(true);

        dispatch(
            sendAiChatMessage({
                param: {
                    message: trimmed,
                    // Full conversation history is sent so AiSaga can build
                    // a multi-turn prompt for the /ai/generate endpoint.
                    history: messages.map(({ role, content }) => ({ role, content })),
                },
                onSendAiChatMessageSuccess: (response) => {
                    setLoading(false);
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: Date.now() + 1,
                            role: "assistant",
                            content:
                                response?.reply ||
                                response?.message ||
                                "Here's what I found.",
                        },
                    ]);
                    inputRef.current?.focus();
                },
                onSendAiChatMessageFailure: () => {
                    setLoading(false);
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: Date.now() + 1,
                            role: "assistant",
                            content: "Sorry, I couldn't process that. Please try again.",
                        },
                    ]);
                },
                onSendAiChatMessageError: () => {
                    setLoading(false);
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: Date.now() + 1,
                            role: "assistant",
                            content: "Something went wrong. Please try again.",
                        },
                    ]);
                },
            })
        );
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="flex-1 flex flex-col p-8">
            <h1 className="text-2xl font-bold text-slate-800 mb-5">AI Chat</h1>

            <div className="flex-1 flex flex-col bg-white rounded-xl border border-slate-100 overflow-hidden">
                <div className="flex-1 overflow-y-auto px-6 py-6">
                    {messages.length === 0 ? (
                        <WelcomeState onSuggestion={(s) => handleSend(s)} />
                    ) : (
                        <div className="space-y-4 max-w-3xl mx-auto">
                            {messages.map((msg) => (
                                <MessageBubble key={msg.id} message={msg} />
                            ))}
                            {loading && <TypingIndicator />}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                <div className="border-t border-slate-100 px-4 py-4">
                    <div className="flex items-center gap-3 max-w-3xl mx-auto">
                        <input
                            ref={inputRef}
                            type="text"
                            placeholder="Ask anything about your business..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={loading}
                            className="flex-1 text-sm px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 placeholder:text-slate-300 text-slate-700 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:opacity-50 transition"
                        />
                        <button
                            onClick={() => handleSend()}
                            disabled={!input.trim() || loading}
                            className="w-11 h-11 flex items-center justify-center flex-shrink-0 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-colors"
                        >
                            <SendHorizonal size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const AiChat = () => (
    <AppShell>
        <AiChatContent />
    </AppShell>
);

export default AiChat;
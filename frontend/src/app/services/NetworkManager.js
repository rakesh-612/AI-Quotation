import axios from "axios";
import { isEmpty } from "../shared/utils";

const APIURL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://ai-quotation-lbyh.onrender.com/";

const axiosAuthInstance = axios.create({
    baseURL: APIURL,
});

const axiosAIQutInstance = axios.create({
    baseURL: APIURL,
});

// ============================================================
// FIX: Global 401 handling. Any expired/invalid JWT now clears stale
// auth state and redirects to "/" instead of every screen independently
// failing with scattered "failed to load" toasts.
// ============================================================
const handleAuthError = (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
        localStorage.removeItem("authToken");
        localStorage.removeItem("userEmail");
        window.location.href = "/";
    }
    return Promise.reject(error);
};

axiosAuthInstance.interceptors.response.use((res) => res, handleAuthError);
axiosAIQutInstance.interceptors.response.use((res) => res, handleAuthError);

const axiosHeaders = (isFormData, isFile) => {
    const headers = {
        "Content-Type": isFile
            ? "blob"
            : isFormData
                ? "multipart/form-data"
                : "application/json",
        // FIX: "Access-Control-Allow-Origin" was being sent as a *request*
        // header from the browser. That header only has meaning on a
        // *response* from the server — sending it from the client does
        // nothing (browsers ignore request-side CORS headers entirely)
        // and was just confusing leftover code. CORS is configured
        // server-side (FastAPI CORSMiddleware), not here. Removed.
    };

    if (typeof window !== 'undefined' && !isEmpty(localStorage.getItem("authToken"))) {
        headers.Authorization = "Bearer " + localStorage.getItem("authToken");
    }

    const headersInfo = { headers: { ...headers } };
    return headersInfo;
};

const authRequests = {
    get: async (path, isFormData) => {
        return await axiosAuthInstance.get(path, axiosHeaders(isFormData));
    },
    post: async (path, params, isFormData) => {
        return await axiosAuthInstance.post(path, params, axiosHeaders(isFormData));
    },
    put: async (path, params, isFormData) => {
        return await axiosAuthInstance.put(path, params, axiosHeaders(isFormData));
    },
    delete: async (path, params, isFormData) => {
        return await axiosAuthInstance.delete(path, {
            data: params,
            headers: axiosHeaders(isFormData).headers,
        });
    },
};

const aiQutRequests = {
    get: async (path, isFormData) => {
        return await axiosAIQutInstance.get(path, axiosHeaders(isFormData));
    },
    getBlob: async (path) => {
        const { headers } = axiosHeaders(false);
        return await axiosAIQutInstance.get(path, { headers, responseType: "blob" });
    },
    post: async (path, params, isFormData) => {
        return await axiosAIQutInstance.post(path, params, axiosHeaders(isFormData));
    },
    put: async (path, params, isFormData) => {
        return await axiosAIQutInstance.put(path, params, axiosHeaders(isFormData));
    },
    patch: async (path, params, isFormData) => {
        return await axiosAIQutInstance.patch(path, params, axiosHeaders(isFormData));
    },
    delete: async (path, params, isFormData) => {
        return await axiosAIQutInstance.delete(path, {
            data: params,
            headers: axiosHeaders(isFormData).headers,
        });
    },
};

// NOTE: a third axios instance + request group for direct file-upload
// endpoints used to exist here, pointed at NEXT_PUBLIC_FILEUPLOAD_BASE_API_URL.
// Removed — nothing in the app calls it (Settings' "Logo URL" field is a
// plain text input, not an upload), and the env var isn't set anywhere.
// Re-add it if/when an actual file upload feature is built.

const path = {
    login: "/auth/login",
    verifyOTP: "/auth/verify-otp",
    me: "/auth/me",

    quotations: "/quotations/",
    quotationById: "/quotations/",
    quotationStatus: "/quotations/",
    quotationItems: "/quotations/",
    quotationPdf: "/quotations/",
    quotationSend: "/quotations/",

    customers: "/customers/",
    customerById: "/customers/",

    products: "/products/",
    productById: "/products/",

    dashboardSummary: "/dashboard/summary",
    dashboardRecentQuotations: "/dashboard/recent-quotations",
    dashboardStatusSummary: "/dashboard/status-summary",
    // NOTE: /dashboard/revenue removed from here — total_revenue is already
    // included in /dashboard/summary's response (see dashboard.py), so this
    // was a redundant, never-called endpoint wrapper. The backend route
    // itself is untouched in case something else relies on it directly.

    aiGenerate: "/ai/generate",
    aiGenerateQuotation: "/ai-quotation/generate",
};

const NetworkManager = {

    login: async (params) => {
        return await authRequests.post(path.login, params, false);
    },

    verifyOTP: async (params) => {
        return await authRequests.post(path.verifyOTP, params, false);
    },

    // NEW — was defined on the backend (auth.py GET /auth/me) but never
    // called from anywhere in the frontend. Used by LoginSaga's
    // fetchCurrentUser to keep the sidebar's displayed email in sync with
    // the server rather than relying solely on a localStorage value set
    // once at login time.
    getCurrentUser: async () => {
        return await authRequests.get(path.me, false);
    },

    createQuotation: async (params) => {
        return await aiQutRequests.post(path.quotations, params, false);
    },

    getQuotations: async (params) => {
        const query = new URLSearchParams(
            Object.entries(params || {}).reduce((acc, [key, value]) => {
                if (value !== undefined && value !== null && value !== "") {
                    acc[key] = value;
                }
                return acc;
            }, {})
        ).toString();

        const url = query ? `${path.quotations}?${query}` : path.quotations;
        return await aiQutRequests.get(url, false);
    },

    getQuotationById: async (quotationId) => {
        return await aiQutRequests.get(`${path.quotationById}${quotationId}`, false);
    },

    updateQuotation: async (quotationId, params) => {
        return await aiQutRequests.put(`${path.quotationById}${quotationId}`, params, false);
    },

    updateQuotationStatus: async (quotationId, status) => {
        return await aiQutRequests.patch(`${path.quotationStatus}${quotationId}/status?status=${encodeURIComponent(status)}`, {}, false);
    },

    deleteQuotation: async (quotationId) => {
        return await aiQutRequests.delete(`${path.quotationById}${quotationId}`, {}, false);
    },

    getQuotationItems: async (quotationId) => {
        return await aiQutRequests.get(`${path.quotationItems}${quotationId}/items`, false);
    },

    downloadQuotationPdf: async (quotationId) => {
        return await aiQutRequests.getBlob(`${path.quotationPdf}${quotationId}/pdf`);
    },

    sendQuotation: async (quotationId) => {
        return await aiQutRequests.post(`${path.quotationSend}${quotationId}/send`, {}, false);
    },

    generateAiQuotation: async (params) => {
        return await aiQutRequests.post(path.aiGenerateQuotation, params, false);
    },

    generateAiChatResponse: async (params) => {
        return await aiQutRequests.post(path.aiGenerate, params, false);
    },

    createCustomer: async (params) => {
        return await aiQutRequests.post(path.customers, params, false);
    },

    getCustomers: async (params) => {
        const query = new URLSearchParams(
            Object.entries(params || {}).reduce((acc, [key, value]) => {
                if (value !== undefined && value !== null && value !== "") {
                    acc[key] = value;
                }
                return acc;
            }, {})
        ).toString();

        const url = query ? `${path.customers}?${query}` : path.customers;
        return await aiQutRequests.get(url, false);
    },

    getCustomerById: async (customerId) => {
        return await aiQutRequests.get(`${path.customerById}${customerId}`, false);
    },

    updateCustomer: async (customerId, params) => {
        return await aiQutRequests.put(`${path.customerById}${customerId}`, params, false);
    },

    deleteCustomer: async (customerId) => {
        return await aiQutRequests.delete(`${path.customerById}${customerId}`, {}, false);
    },

    createProduct: async (params) => {
        return await aiQutRequests.post(path.products, params, false);
    },

    getProducts: async (params) => {
        const query = new URLSearchParams(
            Object.entries(params || {}).reduce((acc, [key, value]) => {
                if (value !== undefined && value !== null && value !== "") {
                    acc[key] = value;
                }
                return acc;
            }, {})
        ).toString();

        const url = query ? `${path.products}?${query}` : path.products;
        return await aiQutRequests.get(url, false);
    },

    getProductById: async (productId) => {
        return await aiQutRequests.get(`${path.productById}${productId}`, false);
    },

    updateProduct: async (productId, params) => {
        return await aiQutRequests.put(`${path.productById}${productId}`, params, false);
    },

    deleteProduct: async (productId) => {
        return await aiQutRequests.delete(`${path.productById}${productId}`, {}, false);
    },

    getDashboardSummary: async () => {
        return await aiQutRequests.get(path.dashboardSummary, false);
    },

    getRecentQuotations: async (limit) => {
        const url = limit ? `${path.dashboardRecentQuotations}?limit=${encodeURIComponent(limit)}` : path.dashboardRecentQuotations;
        return await aiQutRequests.get(url, false);
    },

    getStatusSummary: async () => {
        return await aiQutRequests.get(path.dashboardStatusSummary, false);
    },

};

export default NetworkManager;
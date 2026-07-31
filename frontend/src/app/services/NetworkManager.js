import axios from "axios";
import { getToken, getRefreshToken, setSession, clearSession } from "../shared/auth";

const APIURL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://ai-quotation-lbyh.onrender.com/";

const axiosAuthInstance = axios.create({
    baseURL: APIURL,
});

const axiosAIQutInstance = axios.create({
    baseURL: APIURL,
});

// FIX (M-6, H-1): access tokens are now short-lived, so a request can 401
// simply because the token expired mid-session. Rather than dumping the user
// straight to /login on every expiry, the interceptor first tries to refresh
// the token once (using the stored refresh token) and replay the request.
// Only if refresh itself fails do we clear the WHOLE session - which now
// includes the persisted Redux store (clearSession) so the next user on this
// browser can't see the previous user's cached data - and redirect.
let refreshInFlight = null;

const doRefresh = async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    // Collapse concurrent refreshes into a single request.
    if (!refreshInFlight) {
        refreshInFlight = axios
            .post(`${APIURL}auth/refresh`, { refresh_token: refreshToken })
            .then((res) => {
                setSession({ token: res.data?.token, refreshToken: res.data?.refresh_token });
                return res.data?.token || null;
            })
            .catch(() => null)
            .finally(() => {
                refreshInFlight = null;
            });
    }
    return refreshInFlight;
};

const makeAuthErrorHandler = (instance) => async (error) => {
    const original = error?.config;
    const status = error?.response?.status;

    if (status === 401 && original && !original._retried) {
        original._retried = true;
        const newToken = await doRefresh();
        if (newToken) {
            original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` };
            return instance(original);
        }
    }

    if (status === 401 && typeof window !== "undefined") {
        clearSession();
        window.location.href = "/login";
    }
    return Promise.reject(error);
};

axiosAuthInstance.interceptors.response.use((res) => res, makeAuthErrorHandler(axiosAuthInstance));
axiosAIQutInstance.interceptors.response.use((res) => res, makeAuthErrorHandler(axiosAIQutInstance));

const axiosHeaders = (isFormData, isFile) => {
    const headers = {
        "Content-Type": isFile
            ? "blob"
            : isFormData
                ? "multipart/form-data"
                : "application/json",
    };

    const token = getToken();
    if (token) {
        headers.Authorization = "Bearer " + token;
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

const path = {
    login: "/auth/login",
    verifyOTP: "/auth/verify-otp",
    me: "/auth/me",
    logout: "/auth/logout",
    refresh: "/auth/refresh",

    customerLookup: "/customers/lookup", // NEW (M-5) - slim id+name list

    quotations: "/quotations/",
    quotationById: "/quotations/",
    quotationStatus: "/quotations/",
    quotationItems: "/quotations/",
    quotationPdf: "/quotations/",
    quotationSend: "/quotations/",
    quotationDuplicate: "/quotations/",

    customers: "/customers/",
    customerById: "/customers/",

    products: "/products/",
    productById: "/products/",

    dashboardSummary: "/dashboard/summary",
    dashboardRecentQuotations: "/dashboard/recent-quotations",
    dashboardStatusSummary: "/dashboard/status-summary",
    dashboardRevenueTrend: "/dashboard/revenue-trend", // NEW — Point 10

    aiGenerate: "/ai/generate",
    aiGenerateQuotation: "/ai-quotation/generate",

    settings: "/settings/", // NEW — Point 10
};

const NetworkManager = {

    login: async (params) => {
        return await authRequests.post(path.login, params, false);
    },

    verifyOTP: async (params) => {
        return await authRequests.post(path.verifyOTP, params, false);
    },

    getCurrentUser: async () => {
        return await authRequests.get(path.me, false);
    },

    // FIX (M-6): server-side token revocation on logout.
    logout: async () => {
        return await authRequests.post(path.logout, {}, false);
    },

    // FIX (M-5): slim lookup for customer pickers, replacing limit:1000 fetches.
    getCustomerLookup: async () => {
        return await aiQutRequests.get(path.customerLookup, false);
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

    // NEW (Point 10) — clones a quotation via POST /quotations/{id}/duplicate
    duplicateQuotation: async (quotationId) => {
        return await aiQutRequests.post(`${path.quotationDuplicate}${quotationId}/duplicate`, {}, false);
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

    // NEW — Point 10: revenue trend chart data
    getRevenueTrend: async (months) => {
        const url = months ? `${path.dashboardRevenueTrend}?months=${encodeURIComponent(months)}` : path.dashboardRevenueTrend;
        return await aiQutRequests.get(url, false);
    },

    // NEW — Point 10: real backend-persisted settings
    getSettings: async () => {
        return await aiQutRequests.get(path.settings, false);
    },

    updateSettings: async (params) => {
        return await aiQutRequests.put(path.settings, params, false);
    },

};

export default NetworkManager;
import axios from "axios";
import { isEmpty } from "../shared/utils";

const AMPERSAND = '&';

const APIURL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://ai-quotation-lbyh.onrender.com/";

const axiosAuthInstance = axios.create({
    baseURL: APIURL,
});

const axiosAIQutInstance = axios.create({
    baseURL: APIURL,
});

const axiosFileUploadInstance = axios.create({
    baseURL: process.env.NEXT_PUBLIC_FILEUPLOAD_BASE_API_URL
});


const axiosHeaders = (isFormData, isFile) => {
    const headers = {
        "Content-Type": isFile
            ? "blob"
            : isFormData
                ? "multipart/form-data"
                : "application/json",
        "Access-Control-Allow-Origin": "*",
    };

    // PersistGate ensures localStorage is available, but keep safety check
    if (typeof window !== 'undefined' && !isEmpty(localStorage.getItem("logInUserToken"))) {
        headers.Authorization = "Bearer " + localStorage.getItem("logInUserToken");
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
    post: async (path, params, isFormData) => {
        return await axiosAIQutInstance.post(
            path,
            params,
            axiosHeaders(isFormData)
        );
    },
    put: async (path, params, isFormData) => {
        return await axiosAIQutInstance.put(
            path,
            params,
            axiosHeaders(isFormData)
        );
    },
    delete: async (path, params, isFormData) => {
        return await axiosAIQutInstance.delete(path, {
            data: params,
            headers: axiosHeaders(isFormData).headers,
        });
    },
};

const fileUploadRequests = {
    get: async (path, isFormData) => { return await axiosFileUploadInstance.get(path, axiosHeaders(isFormData)) },
    post: async (path, params, isFormData) => { return await axiosFileUploadInstance.post(path, params, axiosHeaders(isFormData)) },
    put: async (path, params, isFormData) => { return await axiosFileUploadInstance.put(path, params, axiosHeaders(isFormData)) },
    delete: async (path, params, isFormData) => { return await axiosFileUploadInstance.delete(path, { data: params, headers: axiosHeaders(isFormData).headers }) },
}

const path = {
    getJobDerived: "/job/",
    addJob: "/create",
    editJob: "/update",
    deleteJob: "/delete/",

    // auth
    login: "/auth/login",
    verifyOTP: "/auth/verify-otp"

};

const NetworkManager = {
    
    login: async (params) => {
        return await authRequests.post(path.login, params, false);
    },

    verifyOTP: async (params) => {
        console.log("params:", params);
        return await authRequests.post(path.verifyOTP, params, false);
    },

    // getJobDerived: async () => {
    //     return await aiQutRequests.get(path.getJobDerived, false);
    // },

    // addNewJob: async (params) => {
    //     return await aiQutRequests.post(`${path.addJob}`, params, false);
    // },

    // editJob: async (params) => {
    //     return await aiQutRequests.put(path.editJob, params, false);
    // },

    // deleteJob: async (params) => {
    //     return await aiQutRequests.delete(path.deleteJob + params, false);
    // },

    // getLeadsData: async ({ pageNo, pageSize } = {}) => {
    //     const url = `${path.leadsData}/${pageNo}/${pageSize}`;
    //     return await aiQutRequests.get(url, false);
    // },

    // getLeadsCount: async () => {
    //     return await aiQutRequests.get(path.leadsCount, false);
    // },

    // addLead: async (params) => {
    //     return await aiQutRequests.post(`${path.addLeads}`, params, false);
    // },

    // deleteLead: async (params) => {
    //     return await aiQutRequests.delete(path.deleteLead + params, false);
    // },

    // editLead: async (leadId, params) => {
    //     return await aiQutRequests.put(`${path.editLead}/${leadId}`, params, false);
    // },

};

export default NetworkManager;

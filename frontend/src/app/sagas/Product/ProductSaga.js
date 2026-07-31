import NetworkManager from "@/app/services/NetworkManager";
import {
    fetchProducts,
    addProduct,
    fetchProductById,
    updateProduct,
    deleteProduct,
    setProducts,
    setSelectedProduct,
    addProductToList,
    updateProductInList,
    removeProductFromList,
} from "@/app/slices/ProductSlice/ProductSlice";
import { call, put, takeLatest } from "redux-saga/effects";

// FIX: category only included when explicitly provided, or on create.
// On update it's omitted unless the form sets it, so we never overwrite
// an existing category with "". Also now maps hsn_code/gst_rate both
// ways so those fields actually persist instead of being dropped.
// Parse a GST rate that may arrive as "18", "18%", or a number, into a
// number. Undefined/blank -> null so the backend applies its 18% default.
// (L-8: the Product form now uses a fixed-slab <select>, so this will always
// be one of the valid slabs, but we keep the parse defensive.)
const parseGst = (v) => {
    if (v === undefined || v === null || v === "") return null;
    const n = parseFloat(String(v).replace("%", "").trim());
    return Number.isFinite(n) ? n : null;
};

const toBackendPayload = (form, { includeCategory = true } = {}) => {
    const payload = {
        name: (form.productName || "").trim(),
        description: form.description,
        unit: form.unit,
        unit_price: Number(form.basePrice) || 0,
        hsn_code: (form.hsnCode || "").trim() || null,
        gst_rate: parseGst(form.gstRate),
    };

    if (form.category !== undefined) {
        payload.category = form.category;
    } else if (includeCategory) {
        payload.category = "";
    }

    return payload;
};

const toFrontendProduct = (p) => ({
    id: p.id,
    productName: p.name,
    description: p.description,
    category: p.category,
    unit: p.unit,
    basePrice: p.unit_price,
    hsnCode: p.hsn_code,
    gstRate: p.gst_rate != null ? `${p.gst_rate}%` : "18%",
});

// ============================================================
// SAGA: fetchProducts
// ============================================================
function* onFetchProducts(action) {
    const { param, onFetchProductsSuccess, onFetchProductsFailure, onFetchProductsError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getProducts, param);

        if (response.status === 200) {
            const products = (response.data || []).map(toFrontendProduct);
            yield put(setProducts(products));
            if (onFetchProductsSuccess) yield call(onFetchProductsSuccess, products);
        } else {
            if (onFetchProductsFailure) yield call(onFetchProductsFailure, response.data);
        }
    } catch (error) {
        if (onFetchProductsError) yield call(onFetchProductsError, error);
    }
}

export function* onWatchFetchProducts() {
    yield takeLatest(fetchProducts.type, onFetchProducts);
}

// ============================================================
// SAGA: addProduct
// ============================================================
function* onAddProduct(action) {
    const { param, onAddProductSuccess, onAddProductFailure, onAddProductError } = action.payload || {};

    try {
        const payload = toBackendPayload(param);
        const response = yield call(NetworkManager.createProduct, payload);

        if (response.status === 200 || response.status === 201) {
            const product = toFrontendProduct(response.data);
            yield put(addProductToList(product));
            if (onAddProductSuccess) yield call(onAddProductSuccess, {
                ...product,
                message: "Product added successfully.",
            });
        } else {
            if (onAddProductFailure) yield call(onAddProductFailure, response.data);
        }
    } catch (error) {
        const data = error?.response?.data;
        if (data && onAddProductFailure) yield call(onAddProductFailure, data);
        else if (onAddProductError) yield call(onAddProductError, error);
    }
}

export function* onWatchAddProduct() {
    yield takeLatest(addProduct.type, onAddProduct);
}

// ============================================================
// SAGA: fetchProductById
// ============================================================
function* onFetchProductById(action) {
    const { param, onFetchProductByIdSuccess, onFetchProductByIdFailure, onFetchProductByIdError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.getProductById, param?.productId);

        if (response.status === 200) {
            const product = toFrontendProduct(response.data);
            yield put(setSelectedProduct(product));
            if (onFetchProductByIdSuccess) yield call(onFetchProductByIdSuccess, product);
        } else {
            if (onFetchProductByIdFailure) yield call(onFetchProductByIdFailure, response.data);
        }
    } catch (error) {
        if (onFetchProductByIdError) yield call(onFetchProductByIdError, error);
    }
}

export function* onWatchFetchProductById() {
    yield takeLatest(fetchProductById.type, onFetchProductById);
}

// ============================================================
// SAGA: updateProduct
// ============================================================
function* onUpdateProduct(action) {
    const { param, onUpdateProductSuccess, onUpdateProductFailure, onUpdateProductError } = action.payload || {};

    try {
        const { productId, ...form } = param || {};
        const payload = toBackendPayload(form, { includeCategory: false });
        const response = yield call(NetworkManager.updateProduct, productId, payload);

        if (response.status === 200) {
            const product = toFrontendProduct(response.data);
            yield put(updateProductInList(product));
            // FIX (L-3): hand the callback the SAME mapped, camelCase product
            // that goes into the store - it used to receive the raw snake_case
            // API row, so any consumer reading e.g. `productName` from the
            // update result silently got undefined (create passed the mapped
            // object; only update was inconsistent).
            if (onUpdateProductSuccess) yield call(onUpdateProductSuccess, product);
        } else {
            if (onUpdateProductFailure) yield call(onUpdateProductFailure, response.data);
        }
    } catch (error) {
        const data = error?.response?.data;
        if (data && onUpdateProductFailure) yield call(onUpdateProductFailure, data);
        else if (onUpdateProductError) yield call(onUpdateProductError, error);
    }
}

export function* onWatchUpdateProduct() {
    yield takeLatest(updateProduct.type, onUpdateProduct);
}

// ============================================================
// SAGA: deleteProduct
// ============================================================
function* onDeleteProduct(action) {
    const { param, onDeleteProductSuccess, onDeleteProductFailure, onDeleteProductError } = action.payload || {};

    try {
        const response = yield call(NetworkManager.deleteProduct, param?.productId);

        if (response.status === 200) {
            yield put(removeProductFromList(param?.productId));
            if (onDeleteProductSuccess) yield call(onDeleteProductSuccess, response.data);
        } else {
            if (onDeleteProductFailure) yield call(onDeleteProductFailure, response.data);
        }
    } catch (error) {
        // axios throws on 4xx/5xx. A structured 4xx (e.g. the H-7 409 delete
        // guard) carries an actionable detail - route that to Failure so the
        // UI shows it; only true network/5xx errors fall through to Error.
        const data = error?.response?.data;
        if (data && onDeleteProductFailure) yield call(onDeleteProductFailure, data);
        else if (onDeleteProductError) yield call(onDeleteProductError, error);
    }
}

export function* onWatchDeleteProduct() {
    yield takeLatest(deleteProduct.type, onDeleteProduct);
}
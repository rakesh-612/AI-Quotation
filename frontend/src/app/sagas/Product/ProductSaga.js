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
const toBackendPayload = (form, { includeCategory = true } = {}) => {
    const payload = {
        name: form.productName,
        description: form.description,
        unit: form.unit,
        unit_price: form.basePrice,
        hsn_code: form.hsnCode || null,
        gst_rate: form.gstRate ? parseFloat(form.gstRate.replace("%", "")) : null,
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
        if (onAddProductError) yield call(onAddProductError, error);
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
            if (onUpdateProductSuccess) yield call(onUpdateProductSuccess, response.data);
        } else {
            if (onUpdateProductFailure) yield call(onUpdateProductFailure, response.data);
        }
    } catch (error) {
        if (onUpdateProductError) yield call(onUpdateProductError, error);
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
        if (onDeleteProductError) yield call(onDeleteProductError, error);
    }
}

export function* onWatchDeleteProduct() {
    yield takeLatest(deleteProduct.type, onDeleteProduct);
}
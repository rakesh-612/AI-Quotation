export const isEmpty = (val) => (
    (val === undefined || val == null || val.length <= 0 || val === '' || val === "null") ? true : false
)
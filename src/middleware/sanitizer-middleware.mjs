import xss from "xss";

function sanitize(obj) {
    for (const [key, value] of Object.entries(obj)) {
        if (key === "password") continue;
        if (typeof value === "string") obj[key] = xss(value);
        else if (value && typeof value === "object") sanitize(value);
    }
}

export const xssSanitizer = (req, res, next) => {
    if (req.body && typeof req.body === "object") sanitize(req.body);
    next();
};

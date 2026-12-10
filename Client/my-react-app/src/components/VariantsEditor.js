import React from "react";

const SUGGESTED = ["100ml", "50ml", "30ml"];
const MAX_SIZES = 6;

export const newRow = (label = "") => ({
  key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  label,
  price: "",
  quantity: "",
  hasImage: false,
  file: null,
  preview: null,
});

export const rowsFromProduct = (product) =>
  (product.variants || []).map((v) => ({
    key: v._id,
    _id: v._id,
    label: v.label,
    price: v.price,
    quantity: v.quantity,
    hasImage: !!v.hasImage,
    file: null,
    preview: null,
  }));

// Returns a message when something is wrong, or "" when all is fine
export const validateRows = (rows) => {
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const name = r.label.trim() || `Size ${i + 1}`;
    if (!r.label.trim()) return `${name}: enter a size label, like 100ml`;
    if (!(Number(r.price) >= 2))
      return `${name}: the price must be at least R2`;
    if (
      r.quantity === "" ||
      !Number.isInteger(Number(r.quantity)) ||
      Number(r.quantity) < 0
    )
      return `${name}: enter the stock (0 or more)`;
  }
  const labels = rows.map((r) => r.label.trim().toLowerCase());
  if (new Set(labels).size !== labels.length)
    return "Each size can only be added once";
  return "";
};

// Adds the sizes (and their photos) to the FormData sent to the server
export const appendVariants = (formData, rows) => {
  const clean = rows.map((r) => ({
    _id: r._id,
    label: r.label,
    price: r.price,
    quantity: r.quantity,
  }));
  formData.append("variants", JSON.stringify(clean));
  rows.forEach((r, i) => {
    if (r.file) formData.append(`variantImage_${i}`, r.file);
  });
};

const VariantsEditor = ({ rows, onChange, productId, version }) => {
  const update = (key, patch) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key) => onChange(rows.filter((r) => r.key !== key));
  const add = (label = "") => {
    if (rows.length >= MAX_SIZES) return;
    onChange([...rows, newRow(label)]);
  };
  const handleFile = (key, file) => {
    if (!file) return;
    update(key, { file, preview: URL.createObjectURL(file) });
  };

  const used = rows.map((r) => r.label.trim().toLowerCase());
  const suggestions = SUGGESTED.filter((s) => !used.includes(s));

  const thumbFor = (r) => {
    if (r.preview) return r.preview;
    if (r._id && r.hasImage && productId)
      return `/api/product/image/${productId}/variant/${r._id}?t=${
        version ? new Date(version).getTime() : ""
      }`;
    return null;
  };

  return (
    <div className="border rounded p-3 bg-white">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <strong>Sizes (optional)</strong>
        <span className="text-muted small">
          Each size has its own price, stock and photo.
        </span>
      </div>

      {rows.length === 0 && (
        <p className="text-muted small mb-2">
          No sizes added. This product is sold as a single item.
        </p>
      )}

      {rows.map((r) => {
        const src = thumbFor(r);
        return (
          <div className="border rounded p-2 mb-2" key={r.key}>
            <div className="row g-2 align-items-end">
              <div className="col-6 col-md-2">
                <label
                  className="form-label small mb-1"
                  htmlFor={`size-label-${r.key}`}
                >
                  Size
                </label>
                <input
                  id={`size-label-${r.key}`}
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="e.g. 100ml"
                  maxLength={20}
                  value={r.label}
                  onChange={(e) => update(r.key, { label: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label
                  className="form-label small mb-1"
                  htmlFor={`size-price-${r.key}`}
                >
                  Price (R)
                </label>
                <input
                  id={`size-price-${r.key}`}
                  type="number"
                  className="form-control form-control-sm"
                  min="2"
                  step="0.01"
                  value={r.price}
                  onChange={(e) => update(r.key, { price: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label
                  className="form-label small mb-1"
                  htmlFor={`size-stock-${r.key}`}
                >
                  Stock
                </label>
                <input
                  id={`size-stock-${r.key}`}
                  type="number"
                  className="form-control form-control-sm"
                  min="0"
                  step="1"
                  value={r.quantity}
                  onChange={(e) => update(r.key, { quantity: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-4">
                <label
                  className="form-label small mb-1"
                  htmlFor={`size-photo-${r.key}`}
                >
                  Photo for this size
                </label>
                <input
                  id={`size-photo-${r.key}`}
                  type="file"
                  accept="image/*"
                  className="form-control form-control-sm"
                  onChange={(e) => handleFile(r.key, e.target.files[0])}
                />
              </div>
              <div className="col-6 col-md-1 text-center">
                {src ? (
                  <img
                    src={src}
                    alt={r.label || "Size"}
                    style={{
                      height: "48px",
                      width: "48px",
                      objectFit: "cover",
                    }}
                    className="img-thumbnail p-0"
                  />
                ) : (
                  <span className="text-muted small">No photo</span>
                )}
              </div>
              <div className="col-6 col-md-1 text-end">
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => remove(r.key)}
                  aria-label={`Remove size ${r.label || ""}`}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {rows.length < MAX_SIZES && (
        <div className="d-flex gap-2 flex-wrap mt-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => add(s)}
            >
              + {s}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => add("")}
          >
            + Other size
          </button>
        </div>
      )}

      <div className="form-text mt-2">
        If a size has no photo, the main product photo is shown. Photos must be
        under 1MB each.
      </div>
    </div>
  );
};

export default VariantsEditor;

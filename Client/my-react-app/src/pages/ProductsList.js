import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { useAuth } from "../Context/Auth";
import VariantsEditor, {
  rowsFromProduct,
  validateRows,
  appendVariants,
} from "../components/VariantsEditor";

const LOW_STOCK_THRESHOLD = 20;

const PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><rect width='100%' height='100%' fill='#efe8dc'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#8a8378' font-family='sans-serif' font-size='11'>No image</text></svg>`,
  );

const formatPrice = (price) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(price);

const hasSizes = (product) => (product.variants || []).length > 0;

const isLow = (product) =>
  hasSizes(product)
    ? product.variants.some((v) => (v.quantity ?? 0) < LOW_STOCK_THRESHOLD)
    : (product.quantity ?? 0) < LOW_STOCK_THRESHOLD;

const ProductsList = () => {
  const { auth } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editFormData, setEditFormData] = useState({});

  // Sizes
  const [sizesFor, setSizesFor] = useState(null);
  const [sizeRows, setSizeRows] = useState([]);
  const [savingSizes, setSavingSizes] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/products");
      if (data.products) {
        setProducts(data.products);
      }
    } catch (error) {
      toast.error("Error fetching products.");
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/categories");
      if (data.categories) setCategories(data.categories);
    } catch (error) {
      toast.error("Error fetching categories.");
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditFormData({
      ...editFormData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const startEditing = (product) => {
    setEditingProduct(product._id);
    setEditFormData({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category?._id || product.category,
      quantity: product.quantity || "",
      shipping: product.shipping || false,
    });
  };

  const handleUpdate = async () => {
    try {
      const current = products.find((p) => p._id === editingProduct);
      const payload = { ...editFormData };
      // For products with sizes, price and stock come from the sizes
      if (current && hasSizes(current)) {
        delete payload.price;
        delete payload.quantity;
      }

      const { data } = await axios.put(
        `/api/product/${editingProduct}`,
        payload,
        { headers: { Authorization: auth.token } },
      );
      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Product updated successfully");
        setEditingProduct(null);
        fetchProducts();
      }
    } catch (error) {
      toast.error("Error updating product.");
    }
  };

  const handleDelete = async (id) => {
    try {
      const { data } = await axios.delete(`/api/product/${id}`, {
        headers: { Authorization: auth.token },
      });
      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Product deleted successfully");
        fetchProducts();
      }
    } catch (error) {
      toast.error("Error deleting product.");
    }
  };

  // ---- Sizes of an existing product ----
  const toggleSizes = (product) => {
    if (sizesFor === product._id) {
      setSizesFor(null);
      return;
    }
    setEditingProduct(null);
    setSizesFor(product._id);
    setSizeRows(rowsFromProduct(product));
  };

  const saveSizes = async (product) => {
    const problem = validateRows(sizeRows);
    if (problem) {
      toast.error(problem);
      return;
    }

    setSavingSizes(true);
    try {
      const token = auth?.token
        ? auth.token.startsWith("Bearer ")
          ? auth.token
          : `Bearer ${auth.token}`
        : "";
      const fd = new FormData();
      appendVariants(fd, sizeRows);

      const { data } = await axios.put(
        `/api/product/${product._id}/variants`,
        fd,
        {
          headers: {
            Authorization: token,
            "Content-Type": "multipart/form-data",
          },
        },
      );

      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Sizes saved");
        setSizesFor(null);
        fetchProducts();
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Error saving sizes.");
    } finally {
      setSavingSizes(false);
    }
  };

  const lowStockCount = products.filter(isLow).length;

  return (
    <div className="card">
      <Toaster position="top-right" />
      <div className="card-header bg-primary text-white">Products</div>
      <div className="card-body">
        {lowStockCount > 0 && (
          <div className="alert alert-warning py-2 px-3 mb-3" role="alert">
            ⚠️ {lowStockCount} product{lowStockCount > 1 ? "s" : ""} low on
            stock (below {LOW_STOCK_THRESHOLD} units)
          </div>
        )}

        {products.length > 0 ? (
          products.map((product) => {
            const low = isLow(product);
            const sized = hasSizes(product);
            const editing = editingProduct === product._id;
            const imgVersion = product.updatedAt
              ? new Date(product.updatedAt).getTime()
              : "";

            return (
              <div
                key={product._id}
                className={`border rounded p-3 mb-3 ${
                  low ? "border-danger" : "border-success"
                }`}
              >
                <div className="d-flex gap-3 align-items-start">
                  <img
                    src={`/api/product/image/${product._id}?t=${imgVersion}`}
                    alt={product.name}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = PLACEHOLDER;
                    }}
                    style={{
                      width: "80px",
                      height: "80px",
                      objectFit: "cover",
                    }}
                    className="rounded"
                  />

                  <div className="flex-grow-1">
                    {editing ? (
                      <>
                        <input
                          type="text"
                          className="form-control mb-2"
                          name="name"
                          aria-label="Name"
                          value={editFormData.name}
                          onChange={handleEditChange}
                        />
                        <textarea
                          className="form-control mb-2"
                          name="description"
                          aria-label="Description"
                          value={editFormData.description}
                          onChange={handleEditChange}
                        />
                        {sized ? (
                          <p className="small text-muted mb-2">
                            Price and stock come from the sizes. Use the Sizes
                            button to change them.
                          </p>
                        ) : (
                          <>
                            <input
                              type="number"
                              className="form-control mb-2"
                              name="price"
                              aria-label="Price"
                              value={editFormData.price}
                              onChange={handleEditChange}
                            />
                            <input
                              type="number"
                              className="form-control mb-2"
                              name="quantity"
                              aria-label="Quantity"
                              value={editFormData.quantity}
                              onChange={handleEditChange}
                            />
                          </>
                        )}
                        <select
                          className="form-select mb-2"
                          name="category"
                          aria-label="Category"
                          value={editFormData.category}
                          onChange={handleEditChange}
                        >
                          {categories.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          className="btn btn-success btn-sm me-2"
                          onClick={handleUpdate}
                        >
                          Save
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingProduct(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="d-flex align-items-center gap-2 mb-1">
                          <h6 className="mb-0">{product.name}</h6>
                          {low && (
                            <span className="badge bg-danger">Low Stock</span>
                          )}
                        </div>
                        <p
                          className="mb-1 text-muted"
                          style={{ fontSize: "14px" }}
                        >
                          {product.description}
                        </p>

                        {sized ? (
                          <div className="mb-2">
                            {product.variants.map((v) => (
                              <span
                                key={v._id}
                                className="badge bg-secondary me-2 mb-1"
                                style={{ fontWeight: 500 }}
                              >
                                {v.label} · {formatPrice(v.price)} ·{" "}
                                {v.quantity} in stock
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mb-1">
                            <strong>{formatPrice(product.price)}</strong>{" "}
                            &middot; Qty: {product.quantity ?? 0}
                          </p>
                        )}

                        <p className="mb-1" style={{ fontSize: "14px" }}>
                          Shipping: {product.shipping ? "Yes" : "No"}
                        </p>
                        <p
                          className="mb-2 text-muted"
                          style={{ fontSize: "13px" }}
                        >
                          Category: {product.category?.name || "Unknown"}
                        </p>

                        <button
                          className="btn btn-warning btn-sm me-2"
                          onClick={() => startEditing(product)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-outline-primary btn-sm me-2"
                          onClick={() => toggleSizes(product)}
                        >
                          {sized ? "Edit sizes" : "Add sizes"}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(product._id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {sizesFor === product._id && (
                  <div className="mt-3">
                    <VariantsEditor
                      rows={sizeRows}
                      onChange={setSizeRows}
                      productId={product._id}
                      version={product.updatedAt}
                    />
                    <div className="mt-2 d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-warning btn-sm"
                        onClick={() => saveSizes(product)}
                        disabled={savingSizes}
                      >
                        {savingSizes ? "Saving..." : "Save sizes"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => setSizesFor(null)}
                        disabled={savingSizes}
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="form-text">
                      The product price becomes the lowest size price, and the
                      quantity is the total stock of all sizes.
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <p className="text-muted">No products found</p>
        )}
      </div>
    </div>
  );
};

export default ProductsList;

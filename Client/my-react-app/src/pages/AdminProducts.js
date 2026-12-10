import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { useAuth } from "../Context/Auth";
import VariantsEditor, {
  rowsFromProduct,
  validateRows,
  appendVariants,
} from "../components/VariantsEditor";

const Thumb = ({ id, name }) => {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="text-muted">No image</span>
  ) : (
    <img
      src={`/api/product/image/${id}`}
      alt={name}
      style={{ height: "50px" }}
      className="img-thumbnail"
      onError={() => setFailed(true)}
    />
  );
};

const AdminProducts = () => {
  const { auth } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);

  // Sizes
  const [createRows, setCreateRows] = useState([]);
  const [sizesFor, setSizesFor] = useState(null);
  const [sizeRows, setSizeRows] = useState([]);
  const [savingSizes, setSavingSizes] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    quantity: "",
    shipping: false,
    photo: null,
  });

  // Edit form states
  const [editFormData, setEditFormData] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    quantity: "",
    shipping: false,
    photo: null,
  });

  const authHeader = () =>
    auth?.token
      ? auth.token.startsWith("Bearer ")
        ? auth.token
        : `Bearer ${auth.token}`
      : "";

  const fetchProducts = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/products");
      if (data.products) {
        setProducts(data.products);
      } else {
        toast.error("No products found.");
      }
    } catch (error) {
      toast.error("Error fetching products.");
      console.error(error);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/categories");
      if (data.categories) {
        setCategories(data.categories);
        if (data.categories.length > 0) {
          setFormData((prev) => ({
            ...prev,
            category: data.categories[0]._id,
          }));
        }
      }
    } catch (error) {
      toast.error("Error fetching categories.");
      console.error(error);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: checked });
    } else if (type === "file") {
      setFormData({ ...formData, photo: e.target.files[0] });
      setSelectedImage(URL.createObjectURL(e.target.files[0]));
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  // Handle edit form input changes
  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setEditFormData({ ...editFormData, [name]: checked });
    } else if (type === "file") {
      setEditFormData({ ...editFormData, photo: e.target.files[0] });
    } else {
      setEditFormData({ ...editFormData, [name]: value });
    }
  };

  // Create Product
  const handleCreate = async (e) => {
    e.preventDefault();

    if (!formData.category) {
      toast.error("Please select a category before creating a product.");
      return;
    }

    const problem = validateRows(createRows);
    if (problem) {
      toast.error(problem);
      return;
    }

    try {
      const productFormData = new FormData();

      Object.keys(formData).forEach((key) => {
        if (key === "photo" && formData.photo) {
          productFormData.append("photo", formData.photo);
        } else if (key === "shipping") {
          productFormData.append("shipping", String(formData.shipping));
        } else if (
          formData[key] !== null &&
          formData[key] !== undefined &&
          formData[key] !== ""
        ) {
          productFormData.append(key, formData[key]);
        }
      });

      if (createRows.length > 0) {
        appendVariants(productFormData, createRows);
      }

      const { data } = await axios.post("/api/product", productFormData, {
        headers: {
          Authorization: authHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Product created successfully");
        setFormData({
          name: "",
          description: "",
          price: "",
          category: categories.length > 0 ? categories[0]._id : "",
          quantity: "",
          shipping: false,
          photo: null,
        });
        setSelectedImage(null);
        setCreateRows([]);
        fetchProducts();
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Error creating product.");
      console.error(error);
    }
  };

  // Update Product
  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await axios.put(
        `/api/product/${editingProduct}`,
        editFormData,
        {
          headers: {
            Authorization: auth.token,
          },
        },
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
      console.error(error);
    }
  };

  // Delete Product
  const handleDelete = async (id) => {
    try {
      const { data } = await axios.delete(`/api/product/${id}`, {
        headers: {
          Authorization: auth.token,
        },
      });

      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Product deleted successfully");
        fetchProducts();
      }
    } catch (error) {
      toast.error("Error deleting product.");
      console.error(error);
    }
  };

  // Start editing product
  const startEditing = (product) => {
    setEditingProduct(product._id);
    setEditFormData({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category?._id || product.category,
      quantity: product.quantity || "",
      shipping: product.shipping || false,
      photo: null,
    });
  };

  const cancelEditing = () => {
    setEditingProduct(null);
  };

  // Sizes of an existing product
  const toggleSizes = (product) => {
    if (sizesFor === product._id) {
      setSizesFor(null);
      return;
    }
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
      const fd = new FormData();
      appendVariants(fd, sizeRows);

      const { data } = await axios.put(
        `/api/product/${product._id}/variants`,
        fd,
        {
          headers: {
            Authorization: authHeader(),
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
      console.error(error);
    } finally {
      setSavingSizes(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat("en-ZA", {
      style: "currency",
      currency: "ZAR",
    }).format(price);
  };

  const hasSizes = (product) => (product.variants || []).length > 0;

  return (
    <div className="container mt-5">
      <Toaster position="top-right" />
      <h3>Manage Products</h3>

      {/* Add Product Form */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Add New Product</h5>
        </div>
        <div className="card-body">
          <form onSubmit={handleCreate}>
            <div className="row">
              <div className="col-md-6">
                <div className="mb-3">
                  <label className="form-label">Product Name*</label>
                  <input
                    type="text"
                    className="form-control"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label">Description*</label>
                  <textarea
                    className="form-control"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows="3"
                    required
                  ></textarea>
                </div>

                <div className="mb-3">
                  <label className="form-label">
                    Price*{" "}
                    {createRows.length > 0 && (
                      <span className="text-muted small">(set by sizes)</span>
                    )}
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    min="2"
                    required={createRows.length === 0}
                    disabled={createRows.length > 0}
                  />
                </div>
              </div>

              <div className="col-md-6">
                <div className="mb-3">
                  <label className="form-label">Category*</label>
                  <select
                    className="form-select"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label">
                    Quantity*{" "}
                    {createRows.length > 0 && (
                      <span className="text-muted small">(set by sizes)</span>
                    )}
                  </label>
                  <input
                    type="number"
                    className="form-control"
                    name="quantity"
                    value={formData.quantity}
                    onChange={handleChange}
                    min="1"
                    required={createRows.length === 0}
                    disabled={createRows.length > 0}
                  />
                </div>

                <div className="mb-3 form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id="shipping"
                    name="shipping"
                    checked={formData.shipping}
                    onChange={handleChange}
                  />
                  <label className="form-check-label" htmlFor="shipping">
                    Shipping Required
                  </label>
                </div>

                <div className="mb-3">
                  <label className="form-label">Main photo</label>
                  <input
                    type="file"
                    className="form-control"
                    name="photo"
                    onChange={handleChange}
                    accept="image/*"
                  />
                  {selectedImage && (
                    <div className="mt-2">
                      <img
                        src={selectedImage}
                        alt="Product preview"
                        style={{ height: "100px" }}
                        className="img-thumbnail"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mb-3">
              <VariantsEditor rows={createRows} onChange={setCreateRows} />
            </div>

            <button type="submit" className="btn btn-primary">
              Create Product
            </button>
          </form>
        </div>
      </div>

      {/* Products List */}
      <div className="card">
        <div className="card-header">
          <h5>Products List</h5>
        </div>
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-bordered">
              <thead className="table-dark">
                <tr>
                  <th>Image</th>
                  <th>Name</th>
                  <th>Price</th>
                  <th>Sizes</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Shipping</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.length > 0 ? (
                  products.map((product) => (
                    <React.Fragment key={product._id}>
                      <tr>
                        <td style={{ width: "80px" }}>
                          <Thumb id={product._id} name={product.name} />
                        </td>
                        <td>
                          {editingProduct === product._id ? (
                            <input
                              type="text"
                              className="form-control"
                              name="name"
                              value={editFormData.name}
                              onChange={handleEditChange}
                            />
                          ) : (
                            product.name
                          )}
                        </td>
                        <td>
                          {editingProduct === product._id &&
                          !hasSizes(product) ? (
                            <input
                              type="number"
                              className="form-control"
                              name="price"
                              value={editFormData.price}
                              onChange={handleEditChange}
                              min="2"
                            />
                          ) : hasSizes(product) ? (
                            <>
                              <span className="text-muted small">From </span>
                              {formatPrice(product.price)}
                            </>
                          ) : (
                            formatPrice(product.price)
                          )}
                        </td>
                        <td>
                          {hasSizes(product)
                            ? product.variants.map((v) => v.label).join(", ")
                            : "—"}
                        </td>
                        <td>
                          {editingProduct === product._id ? (
                            <select
                              className="form-select"
                              name="category"
                              value={editFormData.category}
                              onChange={handleEditChange}
                            >
                              {categories.map((c) => (
                                <option key={c._id} value={c._id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            product.category?.name || "Unknown Category"
                          )}
                        </td>
                        <td>
                          {editingProduct === product._id &&
                          !hasSizes(product) ? (
                            <input
                              type="number"
                              className="form-control"
                              name="quantity"
                              value={editFormData.quantity}
                              onChange={handleEditChange}
                              min="0"
                            />
                          ) : (
                            product.quantity || "N/A"
                          )}
                        </td>
                        <td>
                          {editingProduct === product._id ? (
                            <div className="form-check">
                              <input
                                type="checkbox"
                                className="form-check-input"
                                name="shipping"
                                checked={editFormData.shipping}
                                onChange={handleEditChange}
                              />
                            </div>
                          ) : product.shipping ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>
                        <td>
                          {editingProduct === product._id ? (
                            <>
                              <button
                                className="btn btn-success btn-sm me-2"
                                onClick={handleUpdate}
                              >
                                Save
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={cancelEditing}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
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
                                Sizes
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDelete(product._id)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>

                      {sizesFor === product._id && (
                        <tr>
                          <td colSpan="8" className="bg-light">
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
                              The product price becomes the lowest size price,
                              and the quantity is the total stock of all sizes.
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <tr>
                    <td colSpan="8" className="text-center">
                      No products found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminProducts;

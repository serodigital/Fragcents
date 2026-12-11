import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import { useAuth } from "../Context/Auth";
import VariantsEditor, {
  validateRows,
  appendVariants,
} from "../components/VariantsEditor";

const emptyForm = (category = "") => ({
  name: "",
  description: "",
  price: "",
  category,
  quantity: "",
  shipping: false,
  photo: null,
});

const CreateProduct = () => {
  const { auth } = useAuth();
  const [categories, setCategories] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [sizeRows, setSizeRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(emptyForm());

  const hasSizes = sizeRows.length > 0;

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
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: checked });
    } else if (type === "file") {
      const file = e.target.files[0];
      setFormData({ ...formData, photo: file });
      setSelectedImage(file ? URL.createObjectURL(file) : null);
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!formData.category) {
      toast.error("Please select a category before creating a product.");
      return;
    }

    const problem = validateRows(sizeRows);
    if (problem) {
      toast.error(problem);
      return;
    }

    setSaving(true);
    try {
      const token = auth?.token
        ? auth.token.startsWith("Bearer ")
          ? auth.token
          : `Bearer ${auth.token}`
        : "";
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

      if (hasSizes) {
        appendVariants(productFormData, sizeRows);
      }

      const { data } = await axios.post("/api/product", productFormData, {
        headers: {
          Authorization: token,
          "Content-Type": "multipart/form-data",
        },
      });

      if (data.error) {
        toast.error(data.error);
      } else {
        toast.success("Product created successfully");
        setFormData(emptyForm(categories.length > 0 ? categories[0]._id : ""));
        setSelectedImage(null);
        setSizeRows([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Error creating product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <Toaster position="top-right" />
      <div className="card-header bg-primary text-white">Create Products</div>
      <div className="card-body">
        <form onSubmit={handleCreate}>
          <div className="mb-3">
            <label htmlFor="photo" className="form-label small text-muted">
              Main photo (shown on the shop cards)
            </label>
            <input
              id="photo"
              type="file"
              className="form-control"
              name="photo"
              onChange={handleChange}
              accept="image/*"
            />
            {selectedImage && (
              <img
                src={selectedImage}
                alt="Preview"
                style={{ height: "100px" }}
                className="img-thumbnail mt-2"
              />
            )}
          </div>

          <div className="mb-3">
            <input
              type="text"
              className="form-control"
              name="name"
              placeholder="Write a name"
              aria-label="Product name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="mb-3">
            <textarea
              className="form-control"
              name="description"
              placeholder="Write a description"
              aria-label="Description"
              value={formData.description}
              onChange={handleChange}
              rows="3"
              required
            ></textarea>
          </div>

          <div className="mb-3">
            <input
              type="number"
              className="form-control"
              name="price"
              placeholder={
                hasSizes ? "Price comes from the sizes below" : "Enter Price"
              }
              aria-label="Price"
              value={formData.price}
              onChange={handleChange}
              min="2"
              required={!hasSizes}
              disabled={hasSizes}
            />
          </div>

          <div className="mb-3">
            <select
              className="form-select"
              name="category"
              aria-label="Category"
              value={formData.category}
              onChange={handleChange}
              required
            >
              <option value="">Choose Category</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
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
              Choose Shipping (Required)
            </label>
          </div>

          <div className="mb-3">
            <input
              type="number"
              className="form-control"
              name="quantity"
              placeholder={
                hasSizes ? "Stock comes from the sizes below" : "Enter Quantity"
              }
              aria-label="Quantity"
              value={formData.quantity}
              onChange={handleChange}
              min="1"
              required={!hasSizes}
              disabled={hasSizes}
            />
          </div>

          {/* Sizes: 100ml, 50ml, 30ml ... each with its own price, stock and photo */}
          <div className="mb-3">
            <VariantsEditor rows={sizeRows} onChange={setSizeRows} />
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Submit"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateProduct;

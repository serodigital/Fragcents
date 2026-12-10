import Product from "../models/product.js";
import dotenv from "dotenv";
import slugify from "slugify";
import fs from "fs";
import mongoose from "mongoose";

dotenv.config();

const MAX_VARIANTS = 6;
const MAX_IMAGE_BYTES = 1_000_000;

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id);
};

// ---------------------------------------------------------------
// Size options (variants)
// ---------------------------------------------------------------

// Reads the "variants" field sent by the admin form (a JSON string)
const parseVariants = (raw) => {
  if (raw === undefined || raw === null || raw === "") return { variants: [] };

  let list;
  try {
    list = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return { error: "The sizes could not be read" };
  }

  if (!Array.isArray(list)) return { error: "The sizes could not be read" };
  if (list.length > MAX_VARIANTS)
    return { error: `A product can have up to ${MAX_VARIANTS} sizes` };

  const seen = new Set();
  const variants = [];

  for (let i = 0; i < list.length; i++) {
    const v = list[i] || {};
    const label = String(v.label || "").trim();
    const price = Number(v.price);
    const quantity = Number(v.quantity);

    if (!label)
      return { error: `Size ${i + 1}: enter a label, for example 100ml` };
    if (label.length > 20)
      return { error: `${label}: the label is too long (20 characters max)` };
    if (!Number.isFinite(price) || price < 2)
      return { error: `${label}: the price must be at least R2` };
    if (!Number.isInteger(quantity) || quantity < 0)
      return { error: `${label}: the stock must be 0 or more` };

    const key = label.toLowerCase();
    if (seen.has(key)) return { error: `The size "${label}" is listed twice` };
    seen.add(key);

    variants.push({ _id: v._id, label, price, quantity, index: i });
  }

  return { variants };
};

// Replaces the product's sizes. Existing sizes keep their photo unless a new
// photo is uploaded. Returns an error message, or null when everything is fine.
const applyVariants = (product, parsedVariants, files = {}) => {
  const existing = new Map(
    (product.variants || []).map((v) => [String(v._id), v]),
  );
  const next = [];

  for (const v of parsedVariants) {
    const old = v._id ? existing.get(String(v._id)) : null;
    const file = files[`variantImage_${v.index}`];

    if (file && file.size > MAX_IMAGE_BYTES)
      return `${v.label}: the image should be less than 1MB`;
    if (file && file.size > 0 && !String(file.type).startsWith("image/"))
      return `${v.label}: the file must be an image`;

    const item = {
      label: v.label,
      price: v.price,
      quantity: v.quantity,
      hasImage: false,
    };

    if (old) {
      item._id = old._id;
      if (old.image?.data) {
        item.image = {
          data: old.image.data,
          contentType: old.image.contentType,
        };
        item.hasImage = true;
      }
    }

    if (file && file.size > 0) {
      item.image = {
        data: fs.readFileSync(file.path),
        contentType: file.type,
      };
      item.hasImage = true;
    }

    next.push(item);
  }

  product.variants = next;
  return null;
};

// With sizes, the main price is the lowest size price and the main
// quantity is the total stock. The shop filters keep working this way.
const syncFromVariants = (product) => {
  if (product.variants.length > 0) {
    product.price = Math.min(...product.variants.map((v) => v.price));
    product.quantity = product.variants.reduce(
      (sum, v) => sum + (v.quantity || 0),
      0,
    );
  }
};

// ---------------------------------------------------------------
// Create
// ---------------------------------------------------------------

export const create = async (req, res) => {
  try {
    const fields = req.fields || {};
    const { variants: variantsRaw, ...rest } = fields;
    const { name, description, price, category, quantity } = rest;
    const rawShipping = rest.shipping;
    const shipping =
      rawShipping === undefined || rawShipping === null || rawShipping === ""
        ? false
        : String(rawShipping).toLowerCase() === "true";
    const photo = req.files?.photo;

    const parsed = parseVariants(variantsRaw);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const hasVariants = parsed.variants.length > 0;

    if (!name?.trim())
      return res.status(400).json({ error: "Name is required" });
    if (!description?.trim())
      return res.status(400).json({ error: "Description is required" });
    if (!hasVariants && !price?.toString().trim())
      return res.status(400).json({ error: "Price is required" });
    if (!category?.toString().trim())
      return res.status(400).json({ error: "Category is required" });
    if (
      !hasVariants &&
      (quantity === undefined || quantity === null || quantity === "")
    )
      return res.status(400).json({ error: "Quantity is required" });
    if (photo && photo.size > MAX_IMAGE_BYTES)
      return res.status(400).json({ error: "Image should be less than 1MB" });

    const existing = await Product.findOne({
      name: name.trim(),
      description: description.trim(),
    });
    if (existing)
      return res.status(400).json({
        error: "Product with this name and description already exists",
      });

    const product = new Product({
      ...rest,
      slug: slugify(name.trim(), { lower: true }),
      name: name.trim(),
      description: description.trim(),
      price: hasVariants ? parsed.variants[0].price : parseFloat(price),
      quantity: hasVariants ? 0 : parseInt(quantity, 10),
      shipping,
    });

    if (photo) {
      product.photo.data = fs.readFileSync(photo.path);
      product.photo.contentType = photo.type;
    }

    if (hasVariants) {
      const problem = applyVariants(product, parsed.variants, req.files);
      if (problem) return res.status(400).json({ error: problem });
      syncFromVariants(product);
    }

    await product.save();

    const responseProduct = await Product.findById(product._id).select(
      "-photo -variants.image",
    );
    res.status(201).json(responseProduct);
  } catch (err) {
    console.error("Create product error:", err);
    res
      .status(500)
      .json({ error: "Error creating product", details: err.message });
  }
};

export const createProduct = async (req, res) => {
  try {
    const { name, description, price, AvailableInBulk, category, quantity } =
      req.body;
    const shippingValue = req.body.shipping;
    const normalizedShipping =
      shippingValue === undefined ||
      shippingValue === null ||
      shippingValue === ""
        ? false
        : String(shippingValue).toLowerCase() === "true";

    if (!name?.trim())
      return res.status(400).json({ error: "Name is required" });
    if (!description?.trim())
      return res.status(400).json({ error: "Description is required" });
    if (typeof price !== "number" || price <= 0)
      return res.status(400).json({ error: "Price must be a positive number" });
    if (AvailableInBulk !== undefined && typeof AvailableInBulk !== "boolean")
      return res.status(400).json({ error: "AvailableInBulk must be boolean" });

    const existing = await Product.findOne({
      name: name.trim(),
      description: description.trim(),
    });
    if (existing)
      return res.status(400).json({
        error: "Product with this name and description already exists",
      });

    const product = await new Product({
      name: name.trim(),
      description: description.trim(),
      price,
      slug: slugify(name.trim(), { lower: true }),
      AvailableInBulk: AvailableInBulk || false,
      category: category || "",
      quantity: quantity || 0,
      shipping: normalizedShipping,
    }).save();

    res.status(201).json(product);
  } catch (err) {
    console.error("Create product (no file) error:", err);
    res
      .status(500)
      .json({ error: "Error creating product", details: err.message });
  }
};

// ---------------------------------------------------------------
// Read
// ---------------------------------------------------------------

export const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find({})
      .select("-photo -variants.image")
      .populate("category")
      .sort({ createdAt: -1 });
    res.json({ products, count: products.length });
  } catch (err) {
    console.error("Get all products error:", err);
    res
      .status(500)
      .json({ error: "Failed to get products", details: err.message });
  }
};

export const read = async (req, res) => {
  try {
    const { slug } = req.params;
    if (!slug?.trim())
      return res.status(400).json({ error: "Product slug required" });

    const product = await Product.findOne({ slug: slug.trim() }).select(
      "-variants.image",
    );
    if (!product) return res.status(404).json({ error: "Product not found" });

    res.json(product);
  } catch (err) {
    console.error("Read product error:", err);
    res
      .status(500)
      .json({ error: "Error fetching product", details: err.message });
  }
};

export const readById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      return res.status(400).json({ error: "Invalid product ID" });

    const product = await Product.findById(id).select("-photo -variants.image");
    if (!product) return res.status(404).json({ error: "Product not found" });

    res.json(product);
  } catch (err) {
    console.error("Read product by ID error:", err);
    res
      .status(500)
      .json({ error: "Error fetching product", details: err.message });
  }
};

export const getProductPhoto = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      return res.status(400).json({ error: "Invalid product ID" });

    const product = await Product.findById(id).select("photo");
    if (!product || !product.photo?.data)
      return res.status(404).json({ error: "Photo not found" });

    res.set("Content-Type", product.photo.contentType);
    res.send(product.photo.data);
  } catch (err) {
    console.error("Get product photo error:", err);
    res
      .status(500)
      .json({ error: "Error fetching photo", details: err.message });
  }
};

// Photo of one size option
export const getVariantImage = async (req, res) => {
  try {
    const { productId, variantId } = req.params;
    if (!isValidObjectId(productId) || !isValidObjectId(variantId))
      return res.status(400).send("Invalid id");

    const product = await Product.findOne({
      _id: productId,
      "variants._id": variantId,
    }).select({ "variants.$": 1 });

    const variant = product?.variants?.[0];
    if (!variant || !variant.image?.data)
      return res.status(404).send("No image found");

    res.set("Content-Type", variant.image.contentType);
    res.set("Cache-Control", "public, max-age=86400");
    return res.send(variant.image.data);
  } catch (err) {
    console.error("Get variant image error:", err);
    return res.status(500).send("Error fetching image");
  }
};

export const listProducts = async (req, res) => {
  try {
    const perPage = 6;
    const page = Math.max(parseInt(req.params.page) || 1, 1);

    const products = await Product.find({})
      .select("-photo -variants.image")
      .populate("category")
      .skip((page - 1) * perPage)
      .limit(perPage)
      .sort({ createdAt: -1 });

    const total = await Product.countDocuments();
    const totalPages = Math.ceil(total / perPage);

    res.json({
      products,
      currentPage: page,
      totalPages,
      total,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    });
  } catch (err) {
    console.error("List products error:", err);
    res
      .status(500)
      .json({ error: "Error fetching products", details: err.message });
  }
};

export const productCount = async (req, res) => {
  try {
    const count = await Product.countDocuments();
    res.json({ count });
  } catch (err) {
    console.error("Product count error:", err);
    res
      .status(500)
      .json({ error: "Error fetching count", details: err.message });
  }
};

// ---------------------------------------------------------------
// Update / delete
// ---------------------------------------------------------------

export const updateProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidObjectId(productId))
      return res.status(400).json({ error: "Invalid product ID" });

    // Products with sizes get their price and stock from the sizes
    const current = await Product.findById(productId).select("variants._id");
    if (!current) return res.status(404).json({ error: "Product not found" });
    const hasVariants = current.variants.length > 0;

    const updateData = {};
    const fields = [
      "name",
      "description",
      "price",
      "AvailableInBulk",
      "category",
      "quantity",
      "shipping",
    ];
    fields.forEach((field) => {
      if ((field === "price" || field === "quantity") && hasVariants) return;
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
        if (field === "name")
          updateData.slug = slugify(req.body.name.trim(), { lower: true });
      }
    });

    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      updateData,
      {
        new: true,
        runValidators: true,
      },
    ).select("-photo -variants.image");

    if (!updatedProduct)
      return res.status(404).json({ error: "Product not found" });

    res.json(updatedProduct);
  } catch (err) {
    console.error("Update product error:", err);
    res
      .status(500)
      .json({ error: "Failed to update product", details: err.message });
  }
};

// Saves the size options of an existing product (multipart form)
export const updateVariants = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidObjectId(productId))
      return res.status(400).json({ error: "Invalid product ID" });

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: "Product not found" });

    const parsed = parseVariants(req.fields?.variants);
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const problem = applyVariants(product, parsed.variants, req.files);
    if (problem) return res.status(400).json({ error: problem });

    // If every size was removed, the product keeps its last price and stock
    syncFromVariants(product);

    await product.save();

    const saved = await Product.findById(productId).select(
      "-photo -variants.image",
    );
    res.json(saved);
  } catch (err) {
    console.error("Update variants error:", err);
    res
      .status(500)
      .json({ error: "Failed to save sizes", details: err.message });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidObjectId(productId))
      return res.status(400).json({ error: "Invalid product ID" });

    const deletedProduct = await Product.findByIdAndDelete(productId).select(
      "-photo -variants.image",
    );
    if (!deletedProduct)
      return res.status(404).json({ error: "Product not found" });

    res.json({ message: "Product deleted", product: deletedProduct });
  } catch (err) {
    console.error("Delete product error:", err);
    res
      .status(500)
      .json({ error: "Failed to delete product", details: err.message });
  }
};

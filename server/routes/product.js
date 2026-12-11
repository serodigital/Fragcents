import express from "express";
import formidable from "express-formidable";
import { requireSignIn, isAdmin } from "../middlewares/auth.js";
import Product from "../models/product.js";
import {
  createProduct,
  getAllProducts,
  updateProduct,
  updateVariants,
  deleteProduct,
  read,
  create,
  listProducts,
  productCount,
  readById,
  getVariantImage,
} from "../controllers/product.js";

const router = express.Router();

// Public route: Get product by ID (frontend)
router.get("/products/:id", readById);

// Admin route: Get product by slug (protected)
router.get("/product/:slug", requireSignIn, isAdmin, read);

// Other routes
router.get("/products", getAllProducts);
router.put("/product/:productId", requireSignIn, isAdmin, updateProduct);
router.put(
  "/product/:productId/variants",
  requireSignIn,
  isAdmin,
  formidable(),
  updateVariants,
);
router.delete("/product/:productId", requireSignIn, isAdmin, deleteProduct);
router.get("/list-products/:page", listProducts);
router.get("/countProduct", productCount);
router.post("/products", requireSignIn, isAdmin, formidable(), create);
router.post("/product", requireSignIn, isAdmin, formidable(), create);

// Photo of one size option
router.get("/product/image/:productId/variant/:variantId", getVariantImage);

// Main product photo (falls back to the first size photo)
router.get("/product/image/:productId", async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId).select(
      "photo",
    );

    if (product && product.photo && product.photo.data) {
      res.set("Content-Type", product.photo.contentType);
      return res.send(product.photo.data);
    }

    const withSizes = await Product.findOne({
      _id: req.params.productId,
      "variants.hasImage": true,
    }).select("variants");

    const sizeWithImage = withSizes?.variants?.find(
      (v) => v.image && v.image.data,
    );

    if (sizeWithImage) {
      res.set("Content-Type", sizeWithImage.image.contentType);
      return res.send(sizeWithImage.image.data);
    }

    return res.status(404).send("No image found");
  } catch (err) {
    console.error("Error fetching image:", err);
    return res.status(500).send("Error fetching image");
  }
});

export default router;

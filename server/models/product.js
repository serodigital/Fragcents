import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema;

// One size option (for example 100ml) with its own price, stock and photo
const variantSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxLength: 20 },
  price: { type: Number, required: true, min: 2 },
  quantity: { type: Number, default: 0, min: 0 },
  hasImage: { type: Boolean, default: false },
  image: {
    data: Buffer,
    contentType: String,
  },
});

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      required: true,
      maxLength: 32,
      unique: true,
    },
    description: {
      type: String,
      required: true,
      maxLength: 2000,
    },
    price: {
      type: Number,
      required: true,
      min: 2,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    category: {
      type: ObjectId,
      ref: "Category",
      required: true,
    },
    supplier: {
      type: ObjectId,
      ref: "Supplier",
      required: false,
    },
    quantity: {
      type: Number,
    },
    sold: {
      type: Number,
      default: 0,
    },
    photo: {
      data: Buffer,
      contentType: String,
    },
    variants: {
      type: [variantSchema],
      default: [],
    },
    shipping: {
      required: false,
      type: Boolean,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Product", productSchema);

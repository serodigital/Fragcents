import mongoose from "mongoose";
import Review from "../models/review.js";
import User from "../models/user.js";

const MAX_COMMENT_LENGTH = 1000;
const MAX_REVIEWS_RETURNED = 50;

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Shows "Sphesihle P." (first name plus the first letter of the last name)
const publicName = (user) => {
  if (!user) return "Customer";
  const first =
    String(user.name || "")
      .trim()
      .split(" ")[0] || "Customer";
  const last = String(user.lastName || "").trim();
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
};

// Public: reviews and rating summary for a product
export const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product id" });
    }

    const reviews = await Review.find({ product: productId })
      .sort({ createdAt: -1 })
      .populate("user", "name lastName")
      .lean();

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0;
    reviews.forEach((r) => {
      if (distribution[r.rating] !== undefined) distribution[r.rating] += 1;
      total += r.rating;
    });

    const count = reviews.length;
    const average = count ? Math.round((total / count) * 10) / 10 : 0;

    res.status(200).json({
      success: true,
      summary: { average, count, distribution },
      reviews: reviews.slice(0, MAX_REVIEWS_RETURNED).map((r) => ({
        _id: r._id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        name: publicName(r.user),
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Error loading reviews" });
  }
};

// Logged in: the current customer's own review of this product (or null)
export const getMyReview = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product id" });
    }

    const review = await Review.findOne({
      product: productId,
      user: req.user._id,
    }).lean();

    res.status(200).json({ success: true, review: review || null });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, message: "Error loading your review" });
  }
};

// Logged in: create the customer's review, or update it if they already have one
export const saveReview = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidId(productId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid product id" });
    }

    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || "").trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Please choose a rating from 1 to 5 stars",
      });
    }

    if (comment.length > MAX_COMMENT_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Reviews can be up to ${MAX_COMMENT_LENGTH} characters`,
      });
    }

    const review = await Review.findOneAndUpdate(
      { product: productId, user: req.user._id },
      { rating, comment },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      },
    );

    res.status(200).json({ success: true, message: "Review saved", review });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, message: "Error saving your review" });
  }
};

// Logged in: delete your own review (admins can delete any review)
export const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid review id" });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found" });
    }

    const requester = await User.findById(req.user._id).select("role");
    const isOwner = String(review.user) === String(req.user._id);
    const isAdmin = requester && [1, 2].includes(requester.role);

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: "Not allowed" });
    }

    await review.deleteOne();
    res.status(200).json({ success: true, message: "Review deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Error deleting review" });
  }
};

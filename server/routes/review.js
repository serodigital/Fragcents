import express from "express";
// Copy this import line from server/routes/auth.js: it is the one that
// brings in the "user must be logged in" middleware.
import { requireSignIn } from "../middlewares/auth.js";
import {
  getProductReviews,
  getMyReview,
  saveReview,
  deleteReview,
} from "../controllers/review.js";

const router = express.Router();

router.get("/products/:productId/reviews", getProductReviews);
router.get("/products/:productId/reviews/mine", requireSignIn, getMyReview);
router.post("/products/:productId/reviews", requireSignIn, saveReview);
router.delete("/reviews/:id", requireSignIn, deleteReview);

export default router;

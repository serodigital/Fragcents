import express from "express";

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

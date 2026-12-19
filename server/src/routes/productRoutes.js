import { Router } from 'express';
import {
  listProducts,
  searchProductsHandler,
  suggestionsHandler,
  getCatalogMeta,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect, authorize } from '../middleware/auth.js';
import { searchLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// IMPORTANT: Specific routes MUST be mounted before '/:id'
router.get('/meta', getCatalogMeta);
router.get('/search', searchLimiter, searchProductsHandler);
router.get('/suggestions', searchLimiter, suggestionsHandler);
router.get('/', listProducts);
router.get('/:id', getProductById);

// Admin-only CRUD routes
router.post('/', protect, authorize('admin'), createProduct);
router.put('/:id', protect, authorize('admin'), updateProduct);
router.delete('/:id', protect, authorize('admin'), deleteProduct);

export default router;

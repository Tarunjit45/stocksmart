const express = require('express');
const { body } = require('express-validator');
const {
  getProducts,
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { CATEGORIES } = require('../models/Product');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateRequest');
const movementRoutes = require('./movementRoutes');

const router = express.Router();

router.use(protect);

const isNonNegativeInt = (val) => typeof val === 'number' && Number.isInteger(val) && val >= 0;

router.get('/', getProducts);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Product name is required'),
    body('sku').isString().notEmpty().withMessage('SKU is required'),
    body('category')
      .isIn(CATEGORIES)
      .withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
    body('sellingPrice')
      .custom(isNonNegativeInt)
      .withMessage('Selling price must be a non-negative integer in paise'),
    body('lowStockThreshold')
      .optional()
      .custom(isNonNegativeInt)
      .withMessage('Low stock threshold must be a non-negative integer'),
    validateRequest,
  ],
  createProduct
);

router.get('/:id', getProductById);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty().withMessage('Product name cannot be empty'),
    body('sku').optional().isString().notEmpty().withMessage('SKU cannot be empty'),
    body('category')
      .optional()
      .isIn(CATEGORIES)
      .withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
    body('sellingPrice')
      .optional()
      .custom(isNonNegativeInt)
      .withMessage('Selling price must be a non-negative integer in paise'),
    body('lowStockThreshold')
      .optional()
      .custom(isNonNegativeInt)
      .withMessage('Low stock threshold must be a non-negative integer'),
    validateRequest,
  ],
  updateProduct
);

router.delete('/:id', deleteProduct);

router.use('/:id/movements', movementRoutes);

module.exports = router;

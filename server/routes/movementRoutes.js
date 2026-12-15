const express = require('express');
const { body } = require('express-validator');
const { getProductMovements, createMovement } = require('../controllers/movementController');
const { MOVEMENT_TYPES } = require('../models/Movement');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateRequest');

const router = express.Router({ mergeParams: true });

router.use(protect);

router.get('/', getProductMovements);

router.post(
  '/',
  [
    body('type')
      .isIn(MOVEMENT_TYPES)
      .withMessage(`Movement type must be one of: ${MOVEMENT_TYPES.join(', ')}`),
    body('quantity')
      .custom((val) => typeof val === 'number' && Number.isInteger(val) && val !== 0)
      .withMessage('Quantity must be a non-zero integer'),
    body('unitCost')
      .if(body('type').equals('in'))
      .custom((val) => typeof val === 'number' && Number.isInteger(val) && val >= 0)
      .withMessage('Unit cost must be a non-negative integer in paise for stock in'),
    body('note').optional().isString().withMessage('Note must be text'),
    validateRequest,
  ],
  createMovement
);

module.exports = router;

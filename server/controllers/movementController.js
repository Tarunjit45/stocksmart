const mongoose = require('mongoose');
const Product = require('../models/Product');
const Movement = require('../models/Movement');
const { MOVEMENT_TYPES } = require('../models/Movement');
const { supportsTransactions } = require('../config/db');
const { roundHalfUp } = require('../utils/money');
const { calculateGstBreakdown } = require('../utils/gst');
const { findOwnedProduct, serializeProduct } = require('./productController');
const { AppError } = require('../middleware/errorMiddleware');

const MAX_TX_RETRIES = 6;

function isTransientTxError(err) {
  if (!err) return false;
  if (typeof err.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError')) {
    return true;
  }
  return err.code === 112 || err.codeName === 'WriteConflict';
}

function validateMovementPayload(body) {
  const { type, quantity, unitCost, note } = body;

  if (!type || !MOVEMENT_TYPES.includes(type)) {
    throw new AppError('Invalid movement type. Must be in, sale, or adjustment.', 400, 'type');
  }

  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity === 0) {
    throw new AppError('Quantity must be a non-zero integer', 400, 'quantity');
  }

  if ((type === 'in' || type === 'sale') && quantity < 0) {
    throw new AppError(`Quantity must be positive for ${type} movements`, 400, 'quantity');
  }

  if (type === 'in') {
    if (
      unitCost === undefined ||
      unitCost === null ||
      typeof unitCost !== 'number' ||
      !Number.isInteger(unitCost) ||
      unitCost < 0
    ) {
      throw new AppError(
        'Unit cost must be provided as a non-negative integer in paise for stock in',
        400,
        'unitCost'
      );
    }
  }

  return {
    type,
    quantity,
    unitCost: type === 'in' ? unitCost : undefined,
    note: note !== undefined && note !== null ? String(note).trim() : undefined,
  };
}

/**
 * Computes new inventory state and movement attributes from pre-update product snapshot.
 */
function computeMovementEffect(product, input) {
  const { type, quantity, unitCost, note } = input;
  const oldQty = product.quantity;
  const oldValue = product.stockValue;

  if (type === 'in') {
    const addedValue = quantity * unitCost;
    return {
      newQty: oldQty + quantity,
      newValue: oldValue + addedValue,
      movementFields: {
        product: product._id,
        type: 'in',
        quantity,
        unitCost,
        note,
        owner: product.owner,
      },
    };
  }

  if (type === 'sale') {
    if (oldQty < quantity) {
      throw new AppError(`Insufficient stock. Available quantity: ${oldQty}`, 400, 'quantity');
    }
    const costRemoved = roundHalfUp(oldValue * quantity, oldQty);
    const newQty = oldQty - quantity;
    const newValue = oldValue - costRemoved;
    const unitPrice = product.sellingPrice;
    const lineTotal = quantity * unitPrice;
    const { taxable, gst } = calculateGstBreakdown(lineTotal, product.category);
    const profit = taxable - costRemoved;

    return {
      newQty,
      newValue,
      movementFields: {
        product: product._id,
        type: 'sale',
        quantity,
        unitPrice,
        taxable,
        gst,
        costRemoved,
        profit,
        note,
        owner: product.owner,
      },
    };
  }

  // type === 'adjustment'
  if (quantity < 0) {
    const absQty = -quantity;
    if (oldQty < absQty) {
      throw new AppError(`Insufficient stock. Available quantity: ${oldQty}`, 400, 'quantity');
    }
    const costRemoved = roundHalfUp(oldValue * absQty, oldQty);
    const avgCost = roundHalfUp(oldValue, oldQty);
    return {
      newQty: oldQty - absQty,
      newValue: oldValue - costRemoved,
      movementFields: {
        product: product._id,
        type: 'adjustment',
        quantity,
        unitCost: avgCost,
        costRemoved,
        note,
        owner: product.owner,
      },
    };
  }

  // Positive adjustment
  if (oldQty === 0) {
    return {
      newQty: quantity,
      newValue: 0,
      movementFields: {
        product: product._id,
        type: 'adjustment',
        quantity,
        unitCost: 0,
        note,
        owner: product.owner,
      },
    };
  }

  const avgCost = roundHalfUp(oldValue, oldQty);
  const addedValue = roundHalfUp(oldValue * quantity, oldQty);
  return {
    newQty: oldQty + quantity,
    newValue: oldValue + addedValue,
    movementFields: {
      product: product._id,
      type: 'adjustment',
      quantity,
      unitCost: avgCost,
      note,
      owner: product.owner,
    },
  };
}

/**
 * Executes movement inside a MongoDB ACID transaction with optimistic CAS + retry on WriteConflict.
 */
async function executeTransactionalMovement(productId, userId, input) {
  let attempt = 0;
  while (attempt < MAX_TX_RETRIES) {
    attempt += 1;
    const session = await mongoose.startSession();
    try {
      let result = null;
      await session.withTransaction(async () => {
        const product = await Product.findById(productId).session(session);
        if (!product) {
          throw new AppError('Product not found', 404);
        }
        if (product.owner.toString() !== userId.toString()) {
          throw new AppError('You are not authorized to access this product', 403);
        }

        const effect = computeMovementEffect(product, input);

        // Conditional atomic update verifying exact pre-update state & non-negative guard
        const updateCondition = {
          _id: product._id,
          owner: userId,
          quantity: product.quantity,
          stockValue: product.stockValue,
        };
        if (input.type === 'sale') {
          updateCondition.quantity = { $eq: product.quantity, $gte: input.quantity };
        } else if (input.type === 'adjustment' && input.quantity < 0) {
          updateCondition.quantity = { $eq: product.quantity, $gte: -input.quantity };
        }

        const updatedProduct = await Product.findOneAndUpdate(
          updateCondition,
          {
            $set: {
              quantity: effect.newQty,
              stockValue: effect.newValue,
            },
          },
          { new: true, session }
        );

        if (!updatedProduct) {
          const conflictErr = new Error('Concurrent inventory modification detected');
          conflictErr.code = 112;
          throw conflictErr;
        }

        const [movement] = await Movement.create([effect.movementFields], { session });
        result = { product: updatedProduct, movement };
      });
      await session.endSession();
      return result;
    } catch (err) {
      await session.endSession();
      if (isTransientTxError(err) && attempt < MAX_TX_RETRIES) {
        continue;
      }
      throw err;
    }
  }
  throw new AppError('Could not complete movement due to concurrent updates, please retry', 409);
}

/**
 * Fallback atomic conditional pipeline update for standalone MongoDB without replica set.
 * Guarantees no oversell or negative inventory even under concurrent Promise.all requests.
 */
async function executeAtomicPipelineMovement(productId, userId, input) {
  // First verify product exists and belongs to owner so 404 / 403 are accurate
  await findOwnedProduct(productId, userId);

  const filter = {
    _id: productId,
    owner: userId,
  };

  if (input.type === 'sale') {
    filter.quantity = { $gte: input.quantity };
  } else if (input.type === 'adjustment' && input.quantity < 0) {
    filter.quantity = { $gte: -input.quantity };
  }

  let pipeline;
  if (input.type === 'in') {
    const addedValue = input.quantity * input.unitCost;
    pipeline = [
      {
        $set: {
          quantity: { $add: ['$quantity', input.quantity] },
          stockValue: { $add: ['$stockValue', addedValue] },
        },
      },
    ];
  } else if (input.type === 'sale') {
    const qty = input.quantity;
    pipeline = [
      {
        $set: {
          _costRemoved: {
            $trunc: [
              {
                $divide: [
                  { $add: [{ $multiply: ['$stockValue', qty, 2] }, '$quantity'] },
                  { $multiply: [2, '$quantity'] },
                ],
              },
            ],
          },
        },
      },
      {
        $set: {
          quantity: { $subtract: ['$quantity', qty] },
          stockValue: { $subtract: ['$stockValue', '$_costRemoved'] },
        },
      },
      { $unset: '_costRemoved' },
    ];
  } else if (input.quantity < 0) {
    const absQty = -input.quantity;
    pipeline = [
      {
        $set: {
          _costRemoved: {
            $trunc: [
              {
                $divide: [
                  { $add: [{ $multiply: ['$stockValue', absQty, 2] }, '$quantity'] },
                  { $multiply: [2, '$quantity'] },
                ],
              },
            ],
          },
        },
      },
      {
        $set: {
          quantity: { $subtract: ['$quantity', absQty] },
          stockValue: { $subtract: ['$stockValue', '$_costRemoved'] },
        },
      },
      { $unset: '_costRemoved' },
    ];
  } else {
    const addQty = input.quantity;
    pipeline = [
      {
        $set: {
          _addedValue: {
            $cond: [
              { $eq: ['$quantity', 0] },
              0,
              {
                $trunc: [
                  {
                    $divide: [
                      { $add: [{ $multiply: ['$stockValue', addQty, 2] }, '$quantity'] },
                      { $multiply: [2, '$quantity'] },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
      {
        $set: {
          quantity: { $add: ['$quantity', addQty] },
          stockValue: { $add: ['$stockValue', '$_addedValue'] },
        },
      },
      { $unset: '_addedValue' },
    ];
  }

  // Return the pre-update document (`new: false`) so movement calculations match the exact snapshot
  const preUpdateProduct = await Product.findOneAndUpdate(filter, pipeline, {
    new: false,
  });

  if (!preUpdateProduct) {
    const latest = await Product.findOne({ _id: productId, owner: userId });
    const avail = latest ? latest.quantity : 0;
    throw new AppError(`Insufficient stock. Available quantity: ${avail}`, 400, 'quantity');
  }

  const effect = computeMovementEffect(preUpdateProduct, input);
  const deltaQty = effect.newQty - preUpdateProduct.quantity;
  const deltaValue = effect.newValue - preUpdateProduct.stockValue;

  let movement;
  try {
    movement = await Movement.create(effect.movementFields);
  } catch (err) {
    // Compensating rollback in standalone mode so Product is not left inconsistent
    await Product.updateOne(
      { _id: productId, owner: userId },
      { $inc: { quantity: -deltaQty, stockValue: -deltaValue } }
    ).catch(() => {});
    throw err;
  }

  const updatedProduct = await Product.findById(productId);

  return { product: updatedProduct, movement };
}

async function getProductMovements(req, res, next) {
  try {
    const product = await findOwnedProduct(req.params.id, req.userId);
    const filter = { product: product._id, owner: req.userId };

    if (req.query.type && req.query.type !== 'all') {
      if (!MOVEMENT_TYPES.includes(req.query.type)) {
        throw new AppError('Invalid movement type filter', 400);
      }
      filter.type = req.query.type;
    }

    const movements = await Movement.find(filter).sort({ createdAt: -1, _id: -1 });

    return res.status(200).json({
      success: true,
      data: movements,
    });
  } catch (err) {
    return next(err);
  }
}

async function createMovement(req, res, next) {
  try {
    const productId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw new AppError('Invalid product ID', 400);
    }

    const input = validateMovementPayload(req.body);

    const result = supportsTransactions()
      ? await executeTransactionalMovement(productId, req.userId, input)
      : await executeAtomicPipelineMovement(productId, req.userId, input);

    return res.status(201).json({
      success: true,
      message: 'Stock movement recorded successfully',
      data: {
        product: serializeProduct(result.product),
        movement: result.movement,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProductMovements,
  createMovement,
};

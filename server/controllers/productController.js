const mongoose = require('mongoose');
const Product = require('../models/Product');
const Movement = require('../models/Movement');
const { CATEGORIES } = require('../models/Product');
const { validateSku } = require('../utils/skuValidator');
const { getAverageCostPaise } = require('../utils/money');
const { supportsTransactions } = require('../config/db');
const { AppError } = require('../middleware/errorMiddleware');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeProduct(doc) {
  const obj = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc };
  return {
    ...obj,
    isLowStock: obj.quantity < obj.lowStockThreshold,
    averageCost: getAverageCostPaise(obj.stockValue, obj.quantity),
  };
}

async function findOwnedProduct(productId, userId) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError('Invalid product ID', 400);
  }
  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }
  if (product.owner.toString() !== userId.toString()) {
    throw new AppError('You are not authorized to access this product', 403);
  }
  return product;
}

async function getProducts(req, res, next) {
  try {
    const { category, lowStock, search } = req.query;
    const filter = { owner: req.userId };

    if (category && category !== 'All') {
      if (!CATEGORIES.includes(category)) {
        throw new AppError('Invalid category filter', 400);
      }
      filter.category = category;
    }

    if (lowStock === 'true') {
      filter.$expr = { $lt: ['$quantity', '$lowStockThreshold'] };
    }

    if (search && String(search).trim() !== '') {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ name: regex }, { sku: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    const data = products.map(serializeProduct);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { name, sku, category, sellingPrice, lowStockThreshold } = req.body;

    const skuResult = validateSku(sku, category);
    if (!skuResult.valid) {
      throw new AppError(skuResult.error, 400, 'sku');
    }

    const threshold = lowStockThreshold === undefined ? 5 : Number(lowStockThreshold);

    const existingSku = await Product.findOne({ owner: req.userId, sku });
    if (existingSku) {
      throw new AppError('A product with this SKU already exists in your inventory', 400, 'sku');
    }

    const product = await Product.create({
      name: String(name).trim(),
      sku,
      category,
      sellingPrice: Number(sellingPrice),
      lowStockThreshold: threshold,
      quantity: 0,
      stockValue: 0,
      owner: req.userId,
    });

    return res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: serializeProduct(product),
    });
  } catch (err) {
    return next(err);
  }
}

async function getProductById(req, res, next) {
  try {
    const product = await findOwnedProduct(req.params.id, req.userId);
    return res.status(200).json({
      success: true,
      data: serializeProduct(product),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const product = await findOwnedProduct(req.params.id, req.userId);
    const { name, sku, category, sellingPrice, lowStockThreshold } = req.body;

    const nextCategory = category !== undefined ? category : product.category;
    const nextSku = sku !== undefined ? sku : product.sku;

    const skuResult = validateSku(nextSku, nextCategory);
    if (!skuResult.valid) {
      throw new AppError(skuResult.error, 400, 'sku');
    }

    if (nextSku !== product.sku) {
      const duplicate = await Product.findOne({
        owner: req.userId,
        sku: nextSku,
        _id: { $ne: product._id },
      });
      if (duplicate) {
        throw new AppError('A product with this SKU already exists in your inventory', 400, 'sku');
      }
    }

    if (name !== undefined) product.name = String(name).trim();
    if (sku !== undefined) product.sku = nextSku;
    if (category !== undefined) product.category = nextCategory;
    if (sellingPrice !== undefined) product.sellingPrice = Number(sellingPrice);
    if (lowStockThreshold !== undefined) product.lowStockThreshold = Number(lowStockThreshold);

    // quantity, stockValue, and owner are intentionally never updated here
    await product.save();

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: serializeProduct(product),
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const product = await findOwnedProduct(req.params.id, req.userId);

    if (supportsTransactions()) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const deleted = await Product.findOneAndDelete(
            { _id: product._id, owner: req.userId },
            { session }
          );
          if (!deleted) {
            throw new AppError('Product not found', 404);
          }
          await Movement.deleteMany({ product: product._id, owner: req.userId }, { session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      // Safe fallback when MongoDB is running without a replica set
      const deleted = await Product.findOneAndDelete({ _id: product._id, owner: req.userId });
      if (!deleted) {
        throw new AppError('Product not found', 404);
      }
      await Movement.deleteMany({ product: product._id, owner: req.userId });
    }

    return res.status(200).json({
      success: true,
      message: 'Product and its movement history deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProducts,
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
  findOwnedProduct,
  serializeProduct,
};

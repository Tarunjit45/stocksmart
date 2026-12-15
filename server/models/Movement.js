const mongoose = require('mongoose');

const MOVEMENT_TYPES = ['in', 'sale', 'adjustment'];

const integerOrUndefined = {
  validator(value) {
    return value === undefined || value === null || Number.isInteger(value);
  },
  message: 'Monetary values must be integer paise',
};

const movementSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: MOVEMENT_TYPES,
        message: 'Movement type must be in, sale, or adjustment',
      },
    },
    quantity: {
      type: Number,
      required: true,
      validate: {
        validator(value) {
          return Number.isInteger(value) && value !== 0;
        },
        message: 'Movement quantity must be a non-zero integer',
      },
    },
    unitCost: {
      type: Number,
      validate: integerOrUndefined,
    },
    unitPrice: {
      type: Number,
      validate: integerOrUndefined,
    },
    taxable: {
      type: Number,
      validate: integerOrUndefined,
    },
    gst: {
      type: Number,
      validate: integerOrUndefined,
    },
    costRemoved: {
      type: Number,
      validate: integerOrUndefined,
    },
    profit: {
      type: Number,
      validate: integerOrUndefined,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

movementSchema.index({ product: 1, createdAt: -1 });
movementSchema.index({ owner: 1, type: 1, createdAt: -1 });

movementSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

const Movement = mongoose.model('Movement', movementSchema);

module.exports = Movement;
module.exports.MOVEMENT_TYPES = MOVEMENT_TYPES;

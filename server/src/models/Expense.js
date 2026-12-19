const mongoose = require('mongoose');

const expenseSplitSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    splitType: {
      type: String,
      enum: ['equal', 'exact'],
      required: true,
    },
    splits: {
      type: [expenseSplitSchema],
      validate: {
        validator(splits) {
          return (
            splits.length > 0 &&
            splits.every((split) => Number.isSafeInteger(split.amountPaise)) &&
            splits.reduce((total, split) => total + split.amountPaise, 0) ===
              this.amountPaise
          );
        },
        message: 'Expense split amounts must add up to the expense total.',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, createdAt: -1 });

module.exports =
  mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

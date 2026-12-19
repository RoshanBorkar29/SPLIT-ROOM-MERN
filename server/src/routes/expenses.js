const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Expense = require('../models/Expense');
const Group = require('../models/Group');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router({ mergeParams: true });
const paiseSchema = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);
const positivePaiseSchema = paiseSchema.min(1);
const memberIdSchema = z
  .string()
  .refine(mongoose.isValidObjectId)
  .transform((id) => id.toLowerCase());
const expenseDataSchema = z.discriminatedUnion('splitType', [
  z.object({
    description: z.string().trim().min(1).max(200),
    amountPaise: positivePaiseSchema,
    paidBy: memberIdSchema,
    splitType: z.literal('equal'),
  }),
  z.object({
    description: z.string().trim().min(1).max(200),
    amountPaise: positivePaiseSchema,
    paidBy: memberIdSchema,
    splitType: z.literal('exact'),
    splits: z
      .array(
        z.object({
          memberId: memberIdSchema,
          amountPaise: paiseSchema,
        })
      )
      .min(1),
  }),
]);
const groupParamsSchema = z.object({
  groupId: memberIdSchema,
});
const expenseParamsSchema = groupParamsSchema.extend({
  expenseId: memberIdSchema,
});

router.use(requireAuth);

function isGroupMember(group, userId) {
  return group && group.members.some((memberId) => memberId.equals(userId));
}

function makeEqualSplits(members, amountPaise) {
  const share = Math.floor(amountPaise / members.length);
  const remainder = amountPaise % members.length;

  return members.map((member, index) => ({
    member: member,
    amountPaise: share + (index < remainder ? 1 : 0),
  }));
}

function makeExpenseSplits(group, data) {
  const memberIds = new Set(group.members.map((memberId) => memberId.toString()));
  if (!memberIds.has(data.paidBy)) {
    return { error: 'The payer must be a member of this group.' };
  }

  if (data.splitType === 'equal') {
    return { splits: makeEqualSplits(group.members, data.amountPaise) };
  }

  const seenMembers = new Set();
  let totalPaise = 0;
  for (const split of data.splits) {
    if (!memberIds.has(split.memberId)) {
      return { error: 'Every split member must belong to this group.' };
    }
    if (seenMembers.has(split.memberId)) {
      return { error: 'A member can only appear once in the expense split.' };
    }
    seenMembers.add(split.memberId);
    totalPaise += split.amountPaise;
    if (!Number.isSafeInteger(totalPaise)) {
      return { error: 'The split total exceeds the supported paise range.' };
    }
  }

  if (totalPaise !== data.amountPaise) {
    return { error: 'Expense split amounts must add up to the expense total.' };
  }

  return {
    splits: data.splits.map((split) => ({
      member: split.memberId,
      amountPaise: split.amountPaise,
    })),
  };
}

async function populateExpense(expense) {
  await expense.populate([
    { path: 'paidBy', select: 'name email' },
    { path: 'createdBy', select: 'name email' },
    { path: 'splits.member', select: 'name email' },
  ]);
  return expense;
}

router.get('/', validate(z.object({
  body: z.object({}).optional(),
  params: groupParamsSchema,
  query: z.object({}),
})), async (req, res, next) => {
  try {
    const group = await Group.findById(req.validated.params.groupId);
    if (!isGroupMember(group, req.userId)) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const expenses = await Expense.find({ group: group._id })
      .sort({ createdAt: -1 })
      .populate('paidBy createdBy splits.member', 'name email');
    return res.json({ expenses });
  } catch (error) {
    return next(error);
  }
});

router.post('/', validate(z.object({
  body: expenseDataSchema,
  params: groupParamsSchema,
  query: z.object({}),
})), async (req, res, next) => {
  try {
    const group = await Group.findById(req.validated.params.groupId);
    if (!isGroupMember(group, req.userId)) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const data = req.validated.body;
    const result = makeExpenseSplits(group, data);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }

    const expense = await Expense.create({
      group: group._id,
      description: data.description,
      amountPaise: data.amountPaise,
      paidBy: data.paidBy,
      splitType: data.splitType,
      splits: result.splits,
      createdBy: req.userId,
    });
    await populateExpense(expense);
    return res.status(201).json({ expense });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:expenseId', validate(z.object({
  body: expenseDataSchema,
  params: expenseParamsSchema,
  query: z.object({}),
})), async (req, res, next) => {
  try {
    const { groupId, expenseId } = req.validated.params;
    const group = await Group.findById(groupId);
    if (!isGroupMember(group, req.userId)) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const expense = await Expense.findOne({ _id: expenseId, group: group._id });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    const data = req.validated.body;
    const result = makeExpenseSplits(group, data);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }

    expense.description = data.description;
    expense.amountPaise = data.amountPaise;
    expense.paidBy = data.paidBy;
    expense.splitType = data.splitType;
    expense.splits = result.splits;
    await expense.save();
    await populateExpense(expense);
    return res.json({ expense });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:expenseId', validate(z.object({
  body: z.object({}).optional(),
  params: expenseParamsSchema,
  query: z.object({}),
})), async (req, res, next) => {
  try {
    const { groupId, expenseId } = req.validated.params;
    const group = await Group.findById(groupId);
    if (!isGroupMember(group, req.userId)) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const expense = await Expense.findOneAndDelete({
      _id: expenseId,
      group: group._id,
    });
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found.' });
    }

    return res.json({ message: 'Expense deleted.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

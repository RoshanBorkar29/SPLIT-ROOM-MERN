const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Expense = require('../models/Expense');
const Group = require('../models/Group');
const Settlement = require('../models/Settlement');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { calculateBalances, simplifyDebts } = require('../services/balances');

const router = express.Router({ mergeParams: true });
const memberIdSchema = z
  .string()
  .refine(mongoose.isValidObjectId)
  .transform((id) => id.toLowerCase());
const groupParamsSchema = z.object({
  groupId: memberIdSchema,
});
const createSettlementSchema = z.object({
  body: z.object({
    fromMemberId: memberIdSchema,
    toMemberId: memberIdSchema,
    amountPaise: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  }),
  params: groupParamsSchema,
  query: z.object({}),
});
const listSettlementsSchema = z.object({
  body: z.object({}).optional(),
  params: groupParamsSchema,
  query: z.object({}),
});

router.use(requireAuth);

router.get('/', validate(listSettlementsSchema), async (req, res, next) => {
  try {
    const group = await Group.findOne({
      _id: req.validated.params.groupId,
      members: req.userId,
    });
    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const settlements = await Settlement.find({ group: group._id })
      .sort({ createdAt: -1 })
      .populate('fromMember toMember createdBy', 'name email');
    return res.json({ settlements });
  } catch (error) {
    return next(error);
  }
});

router.post('/', validate(createSettlementSchema), async (req, res, next) => {
  try {
    const group = await Group.findOne({
      _id: req.validated.params.groupId,
      members: req.userId,
    }).populate('members', 'name email');
    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const { fromMemberId, toMemberId, amountPaise } = req.validated.body;
    if (fromMemberId !== req.userId.toLowerCase()) {
      return res.status(403).json({ message: 'You can only record a payment you made.' });
    }
    if (fromMemberId === toMemberId) {
      return res.status(400).json({ message: 'A member cannot settle with themselves.' });
    }

    const memberIds = new Set(group.members.map((member) => member._id.toString()));
    if (!memberIds.has(fromMemberId) || !memberIds.has(toMemberId)) {
      return res.status(400).json({ message: 'Both members must belong to this group.' });
    }

    const [expenses, existingSettlements] = await Promise.all([
      Expense.find({ group: group._id }),
      Settlement.find({ group: group._id }),
    ]);
    const members = group.members.map((member) => ({
      id: member._id.toString(),
      name: member.name,
      email: member.email,
    }));
    const balances = calculateBalances(members, expenses, existingSettlements);
    const debt = simplifyDebts(balances).find(
      (transfer) =>
        transfer.fromMemberId === fromMemberId &&
        transfer.toMemberId === toMemberId
    );

    if (!debt) {
      return res.status(409).json({ message: 'There is no outstanding debt between these members.' });
    }
    if (amountPaise > debt.amountPaise) {
      return res.status(400).json({ message: 'Payment exceeds the outstanding amount.' });
    }

    const settlement = await Settlement.create({
      group: group._id,
      fromMember: fromMemberId,
      toMember: toMemberId,
      amountPaise,
      createdBy: req.userId,
    });
    await settlement.populate('fromMember toMember createdBy', 'name email');
    return res.status(201).json({ settlement });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

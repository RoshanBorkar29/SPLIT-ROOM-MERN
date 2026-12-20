const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Expense = require('../models/Expense');
const Group = require('../models/Group');
const Settlement = require('../models/Settlement');
const User = require('../models/User');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { calculateBalances, simplifyDebts } = require('../services/balances');

const router = express.Router();
const emptyRequest = { params: z.object({}), query: z.object({}) };
const createGroupSchema = z.object({
  ...emptyRequest,
  body: z.object({
    name: z.string().trim().min(1).max(100),
    category: z.enum(['Home', 'Trip', 'Dinner', 'Event', 'Other']).optional(),
  }),
});
const groupIdSchema = z.object({
  ...emptyRequest,
  params: z.object({ groupId: z.string().refine(mongoose.isValidObjectId) }),
  body: z.object({}).optional(),
});
const addMemberSchema = z.object({
  params: z.object({ groupId: z.string().refine(mongoose.isValidObjectId) }),
  query: z.object({}),
  body: z.object({ email: z.string().trim().email().max(254) }),
});
const joinGroupSchema = z.object({
  params: z.object({}),
  query: z.object({}),
  body: z.object({
    inviteCode: z
      .string()
      .trim()
      .regex(/^[A-Fa-f0-9]{10}$/)
      .transform((inviteCode) => inviteCode.toUpperCase()),
  }),
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const groups = await Group.find({ members: req.userId })
      .sort({ updatedAt: -1 })
      .populate('members', 'name email');
    return res.json({ groups });
  } catch (error) {
    return next(error);
  }
});

router.post('/', validate(createGroupSchema), async (req, res, next) => {
  try {
    const group = await Group.create({
      name: req.validated.body.name,
      category: req.validated.body.category,
      createdBy: req.userId,
      members: [req.userId],
    });
    await group.populate('members', 'name email');
    return res.status(201).json({ group });
  } catch (error) {
    return next(error);
  }
});

router.post('/join', validate(joinGroupSchema), async (req, res, next) => {
  try {
    const group = await Group.findOne({
      inviteCode: req.validated.body.inviteCode,
    });
    if (!group) {
      return res.status(404).json({ message: 'No group exists for that invite code.' });
    }

    if (group.members.some((memberId) => memberId.equals(req.userId))) {
      return res.status(409).json({ message: 'You are already a group member.' });
    }

    group.members.push(req.userId);
    await group.save();
    await group.populate('members', 'name email');
    return res.status(200).json({ group });
  } catch (error) {
    return next(error);
  }
});

router.get('/:groupId', validate(groupIdSchema), async (req, res, next) => {
  try {
    const group = await Group.findOne({
      _id: req.validated.params.groupId,
      members: req.userId,
    }).populate('members', 'name email');

    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }
    return res.json({ group });
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/:groupId/members',
  validate(addMemberSchema),
  async (req, res, next) => {
    try {
      const group = await Group.findOne({
        _id: req.validated.params.groupId,
        members: req.userId,
      });
      if (!group) {
        return res.status(404).json({ message: 'Group not found.' });
      }

      const member = await User.findOne({
        email: req.validated.body.email.toLowerCase(),
      });
      if (!member) {
        return res.status(404).json({ message: 'No account exists for that email.' });
      }
      if (group.members.some((id) => id.equals(member._id))) {
        return res.status(409).json({ message: 'That user is already a group member.' });
      }

      group.members.push(member._id);
      await group.save();
      await group.populate('members', 'name email');
      return res.status(201).json({ group, member });
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/:groupId/balances', validate(groupIdSchema), async (req, res, next) => {
  try {
    const group = await Group.findOne({
      _id: req.validated.params.groupId,
      members: req.userId,
    }).populate('members', 'name email');
    if (!group) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const [expenses, settlements] = await Promise.all([
      Expense.find({ group: group._id }),
      Settlement.find({ group: group._id }),
    ]);
    const members = group.members.map((member) => ({
      id: member._id.toString(),
      name: member.name,
      email: member.email,
    }));
    const balances = calculateBalances(members, expenses, settlements);
    return res.json({ balances, transfers: simplifyDebts(balances) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;

const mongoose = require('mongoose');
const Expense = require('../src/models/Expense');
const Group = require('../src/models/Group');
const Settlement = require('../src/models/Settlement');
const User = require('../src/models/User');

describe('SplitRoom models', () => {
  const memberId = new mongoose.Types.ObjectId();
  const groupId = new mongoose.Types.ObjectId();

  test('normalizes user email and requires a password', async () => {
    const user = new User({
      name: 'Taylor',
      email: ' TAYLOR@example.com ',
      password: 'a-secure-password',
    });

    expect(user.email).toBe('taylor@example.com');
    await expect(user.validate()).resolves.toBeUndefined();
  });

  test('requires a group creator and supports member references', async () => {
    const group = new Group({
      name: 'Weekend trip',
      createdBy: memberId,
      members: [memberId],
    });

    await expect(group.validate()).resolves.toBeUndefined();
  });

  test('accepts expense splits in integer paise when their sum matches', async () => {
    const expense = new Expense({
      group: groupId,
      description: 'Lunch',
      amountPaise: 10001,
      paidBy: memberId,
      splitType: 'equal',
      splits: [
        { member: memberId, amountPaise: 5001 },
        { member: new mongoose.Types.ObjectId(), amountPaise: 5000 },
      ],
      createdBy: memberId,
    });

    await expect(expense.validate()).resolves.toBeUndefined();
  });

  test('rejects fractional paise and expense splits that do not add up', async () => {
    const expense = new Expense({
      group: groupId,
      description: 'Dinner',
      amountPaise: 10000,
      paidBy: memberId,
      splitType: 'exact',
      splits: [{ member: memberId, amountPaise: 9999.5 }],
      createdBy: memberId,
    });

    await expect(expense.validate()).rejects.toMatchObject({
      errors: expect.objectContaining({
        splits: expect.any(Object),
        'splits.0.amountPaise': expect.any(Object),
      }),
    });
  });

  test('rejects fractional settlement paise', async () => {
    const settlement = new Settlement({
      group: groupId,
      fromMember: memberId,
      toMember: new mongoose.Types.ObjectId(),
      amountPaise: 10.5,
      createdBy: memberId,
    });

    await expect(settlement.validate()).rejects.toMatchObject({
      errors: expect.objectContaining({ amountPaise: expect.any(Object) }),
    });
  });
});

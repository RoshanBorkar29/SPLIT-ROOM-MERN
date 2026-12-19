import { apiClient } from './client.js'
import { toPaise } from '../utils/currency.js'

function normalizeExpense(expense) {
  return {
    ...expense,
    id: expense._id,
    amount: expense.amountPaise / 100,
    payerId: expense.paidBy._id,
    splitMethod: expense.splitType === 'equal' ? 'equal' : 'custom',
    splits: expense.splits.map((split) => ({
      memberId: split.member._id,
      amount: split.amountPaise / 100,
    })),
  }
}

function toApiExpense(expense) {
  const body = {
    description: expense.description,
    amountPaise: toPaise(expense.amount),
    paidBy: expense.payerId,
    splitType: expense.splitMethod === 'equal' ? 'equal' : 'exact',
  }

  if (expense.splitMethod !== 'equal') {
    body.splits = expense.splits.map((split) => ({
      memberId: split.memberId,
      amountPaise: toPaise(split.amount),
    }))
  }

  return body
}

export async function listExpenses(groupId) {
  const { data } = await apiClient.get(`/groups/${groupId}/expenses`)
  return data.expenses.map(normalizeExpense)
}

export async function createExpense(groupId, expense) {
  const { data } = await apiClient.post(
    `/groups/${groupId}/expenses`,
    toApiExpense(expense),
  )
  return normalizeExpense(data.expense)
}

export async function updateExpense(groupId, expenseId, expense) {
  const { data } = await apiClient.patch(
    `/groups/${groupId}/expenses/${expenseId}`,
    toApiExpense(expense),
  )
  return normalizeExpense(data.expense)
}

export async function deleteExpense(groupId, expenseId) {
  await apiClient.delete(`/groups/${groupId}/expenses/${expenseId}`)
}

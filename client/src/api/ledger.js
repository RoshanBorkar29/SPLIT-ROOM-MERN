import { apiClient } from './client.js'
import { toPaise } from '../utils/currency.js'

function normalizeBalances(data) {
  return {
    balances: data.balances.map((member) => ({
      ...member,
      balanceCents: member.balancePaise,
      balance: member.balancePaise / 100,
    })),
    transfers: data.transfers.map((transfer) => ({
      ...transfer,
      amount: transfer.amountPaise / 100,
    })),
  }
}

function normalizeSettlement(settlement) {
  return {
    ...settlement,
    id: settlement._id,
    fromMemberId: settlement.fromMember._id,
    toMemberId: settlement.toMember._id,
    amount: settlement.amountPaise / 100,
  }
}

export async function getGroupBalances(groupId) {
  const { data } = await apiClient.get(`/groups/${groupId}/balances`)
  return normalizeBalances(data)
}

export async function listSettlements(groupId) {
  const { data } = await apiClient.get(`/groups/${groupId}/settlements`)
  return data.settlements.map(normalizeSettlement)
}

export async function recordSettlement(groupId, payment) {
  const { data } = await apiClient.post(`/groups/${groupId}/settlements`, {
    fromMemberId: payment.fromMemberId,
    toMemberId: payment.toMemberId,
    amountPaise: toPaise(payment.amount),
  })
  return normalizeSettlement(data.settlement)
}

function calculateBalances(members, expenses, settlements) {
  const balances = new Map(members.map((member) => [member.id, 0]));

  function applyAmount(memberId, amountPaise) {
    if (!balances.has(memberId)) {
      throw new Error('Ledger entry references a member outside the group.');
    }
    const nextBalance = balances.get(memberId) + amountPaise;
    if (!Number.isSafeInteger(nextBalance)) {
      throw new RangeError('Calculated balance exceeds the supported paise range.');
    }
    balances.set(memberId, nextBalance);
  }

  for (const expense of expenses) {
    const payerId = expense.paidBy.toString();
    applyAmount(payerId, expense.amountPaise);

    for (const split of expense.splits) {
      const memberId = split.member.toString();
      applyAmount(memberId, -split.amountPaise);
    }
  }

  for (const settlement of settlements) {
    const fromId = settlement.fromMember.toString();
    const toId = settlement.toMember.toString();
    applyAmount(fromId, settlement.amountPaise);
    applyAmount(toId, -settlement.amountPaise);
  }

  return members.map((member) => ({
    memberId: member.id,
    name: member.name,
    email: member.email,
    balancePaise: balances.get(member.id) || 0,
  }));
}

function simplifyDebts(balances) {
  const debtors = balances
    .filter((member) => member.balancePaise < 0)
    .map((member) => ({ ...member, remainingPaise: -member.balancePaise }));
  const creditors = balances
    .filter((member) => member.balancePaise > 0)
    .map((member) => ({ ...member, remainingPaise: member.balancePaise }));
  const transfers = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountPaise = Math.min(debtor.remainingPaise, creditor.remainingPaise);

    transfers.push({
      fromMemberId: debtor.memberId,
      fromName: debtor.name,
      toMemberId: creditor.memberId,
      toName: creditor.name,
      amountPaise,
    });

    debtor.remainingPaise -= amountPaise;
    creditor.remainingPaise -= amountPaise;
    if (debtor.remainingPaise === 0) debtorIndex += 1;
    if (creditor.remainingPaise === 0) creditorIndex += 1;
  }

  return transfers;
}

module.exports = { calculateBalances, simplifyDebts };

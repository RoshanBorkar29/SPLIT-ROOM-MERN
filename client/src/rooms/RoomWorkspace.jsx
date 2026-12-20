import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { addGroupMember, getGroup } from '../api/groups.js'
import {
  createExpense,
  deleteExpense as deleteExpenseRequest,
  listExpenses,
  updateExpense,
} from '../api/expenses.js'
import { getGroupBalances, listSettlements, recordSettlement } from '../api/ledger.js'
import { getApiErrorMessage } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { formatMoney, toCents } from '../utils/currency.js'

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(date))
}

function memberName(room, memberId) {
  return room.members.find((member) => member.id === memberId)?.name || 'A member'
}

function initialForm(room, user, expense = null) {
  return {
    description: expense?.description || '',
    amount: expense ? String(expense.amount) : '',
    payerId: expense?.payerId || user.id,
    splitMethod: expense?.splitMethod || 'equal',
    customAmounts: Object.fromEntries(
      room.members.map((member) => [
        member.id,
        expense?.splits.find((split) => split.memberId === member.id)?.amount ?? '',
      ]),
    ),
  }
}

function ExpenseForm({ room, user, expense, onCancel, onSave, saving }) {
  const [form, setForm] = useState(() => initialForm(room, user, expense))
  const [error, setError] = useState('')

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an expense amount greater than zero.')
      return
    }

    let splits
    if (form.splitMethod === 'custom') {
      splits = room.members.map((member) => ({
        memberId: member.id,
        amount: Number(form.customAmounts[member.id] || 0),
      }))
      const splitTotal = splits.reduce((total, split) => total + toCents(split.amount), 0)

      if (splitTotal !== toCents(amount)) {
        setError('Custom shares must add up to the full expense amount.')
        return
      }

      splits = splits.map((split) => ({
        ...split,
        amount: toCents(split.amount) / 100,
      }))
    }

    onSave({
      description: form.description.trim(),
      amount: toCents(amount) / 100,
      payerId: form.payerId,
      splitMethod: form.splitMethod,
      ...(splits ? { splits } : {}),
    })
  }

  return (
    <form className="expense-form" onSubmit={handleSubmit}>
      <div className="expense-form-heading">
        <div>
          <span className="eyebrow">{expense ? 'UPDATE THE DETAILS' : 'ADD TO THE ROOM'}</span>
          <h2>{expense ? 'Edit expense' : 'Add an expense'}</h2>
        </div>
        <button className="icon-button" onClick={onCancel} type="button" aria-label="Close expense form">
          ×
        </button>
      </div>

      <label className="form-field" htmlFor="expense-description">
        <span>Description</span>
        <input
          autoFocus
          id="expense-description"
          onChange={(event) => updateField('description', event.target.value)}
          placeholder="e.g. Dinner"
          required
          value={form.description}
        />
      </label>
      <div className="expense-form-row">
        <label className="form-field" htmlFor="expense-amount">
          <span>Total amount (₹)</span>
          <input
            id="expense-amount"
            min="0.01"
            onChange={(event) => updateField('amount', event.target.value)}
            placeholder="0.00"
            required
            step="0.01"
            type="number"
            value={form.amount}
          />
        </label>
        <label className="form-field" htmlFor="expense-payer">
          <span>Paid by</span>
          <select
            id="expense-payer"
            onChange={(event) => updateField('payerId', event.target.value)}
            value={form.payerId}
          >
            {room.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="split-choice">
        <legend>Split method</legend>
        <label>
          <input
            checked={form.splitMethod === 'equal'}
            name="split-method"
            onChange={() => updateField('splitMethod', 'equal')}
            type="radio"
          />
          <span>Split equally</span>
        </label>
        <label>
          <input
            checked={form.splitMethod === 'custom'}
            name="split-method"
            onChange={() => updateField('splitMethod', 'custom')}
            type="radio"
          />
          <span>Custom amounts</span>
        </label>
      </fieldset>

      {form.splitMethod === 'custom' && (
        <div className="custom-splits">
          {room.members.map((member) => (
            <label className="form-field" htmlFor={`split-${member.id}`} key={member.id}>
              <span>{member.name}’s share</span>
              <input
                id={`split-${member.id}`}
                min="0"
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    customAmounts: {
                      ...current.customAmounts,
                      [member.id]: event.target.value,
                    },
                  }))
                }
                placeholder="0.00"
                step="0.01"
                type="number"
                value={form.customAmounts[member.id]}
              />
            </label>
          ))}
          <p>Custom shares need to total {formatMoney(Number(form.amount) || 0)}.</p>
        </div>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="expense-form-actions">
        <button className="button button-quiet" onClick={onCancel} type="button">Cancel</button>
        <button className="button button-primary" disabled={saving} type="submit">
          {saving ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}
        </button>
      </div>
    </form>
  )
}

function SettlementForm({ debt, onCancel, onSave, saving }) {
  const [amount, setAmount] = useState(debt.amount.toFixed(2))
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const paymentCents = toCents(amount)

    if (paymentCents <= 0 || paymentCents > toCents(debt.amount)) {
      setError('Enter an amount greater than zero and no more than the amount owed.')
      return
    }

    onSave(paymentCents / 100)
  }

  return (
    <form className="settlement-form" onSubmit={handleSubmit}>
      <div>
        <span className="eyebrow">RECORD A PAYMENT</span>
        <h3>{debt.fromName} pays {debt.toName}</h3>
        <p>Recording this payment updates the shared group balance.</p>
      </div>
      <label className="form-field" htmlFor="settlement-amount">
        <span>Amount (up to {formatMoney(debt.amount)})</span>
        <input
          autoFocus
          id="settlement-amount"
          max={debt.amount}
          min="0.01"
          onChange={(event) => setAmount(event.target.value)}
          required
          step="0.01"
          type="number"
          value={amount}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="expense-form-actions">
        <button className="button button-quiet" onClick={onCancel} type="button">Cancel</button>
        <button className="button button-primary" disabled={saving} type="submit">
          {saving ? 'Saving…' : 'Save payment'}
        </button>
      </div>
    </form>
  )
}

function BalanceSummary({
  room,
  balances,
  transfers,
  settlements,
  currentUserId,
  onRecordPayment,
}) {
  return (
    <section className="balance-section" aria-labelledby="balance-heading">
      <div className="section-heading">
        <div>
          <span className="eyebrow">A CLEAR PICTURE</span>
          <h2 id="balance-heading">Balances</h2>
        </div>
        <span className="section-count">Calculated from expenses and payments</span>
      </div>

      <div className="balance-grid">
        {balances.map((member) => (
          <article className="balance-card" key={member.memberId}>
            <span className="balance-member">{member.name}</span>
            <strong
              className={
                member.balanceCents > 0
                  ? 'balance-value balance-positive'
                  : member.balanceCents < 0
                    ? 'balance-value balance-negative'
                    : 'balance-value'
              }
            >
              {member.balanceCents > 0 ? '+' : ''}
              {formatMoney(member.balance)}
            </strong>
            <span className="balance-caption">
              {member.balanceCents > 0
                ? 'gets back'
                : member.balanceCents < 0
                  ? 'owes'
                  : 'settled up'}
            </span>
          </article>
        ))}
      </div>

      <div className="debts-panel">
        <h3>Who owes whom</h3>
        {transfers.length ? (
          <div className="debt-list">
            {transfers.map((debt) => (
              <article
                className="debt-row"
                key={`${debt.fromMemberId}-${debt.toMemberId}`}
              >
                <p>
                  <strong>{debt.fromName}</strong> owes{' '}
                  <strong>{debt.toName}</strong>
                </p>
                <strong className="debt-amount">{formatMoney(debt.amount)}</strong>
                {debt.fromMemberId === currentUserId ? (
                  <button
                    className="button button-quiet"
                    onClick={() => onRecordPayment(debt)}
                    type="button"
                  >
                    Record payment
                  </button>
                ) : (
                  <span className="section-count">Waiting for {debt.fromName}</span>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="settled-message">Everyone is settled up. Nice work!</p>
        )}
      </div>

      {settlements.length > 0 && (
        <div className="settlement-history">
          <h3>Recent payments</h3>
          {settlements.map((settlement) => (
            <p key={settlement.id}>
              <span>
                {memberName(room, settlement.fromMemberId)} paid{' '}
                {memberName(room, settlement.toMemberId)}
              </span>
              <strong>{formatMoney(settlement.amount)}</strong>
            </p>
          ))}
        </div>
      )}
    </section>
  )
}

export function RoomWorkspace() {
  const { roomId } = useParams()
  return <RoomWorkspaceContent key={roomId} roomId={roomId} />
}

function RoomWorkspaceContent({ roomId }) {
  const { user } = useAuth()
  const [room, setRoom] = useState(null)
  const [loading, setLoading] = useState(true)
  const [savingExpense, setSavingExpense] = useState(false)
  const [savingSettlement, setSavingSettlement] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [addingMember, setAddingMember] = useState(false)
  const [error, setError] = useState('')
  const [expenses, setExpenses] = useState([])
  const [balances, setBalances] = useState([])
  const [transfers, setTransfers] = useState([])
  const [settlements, setSettlements] = useState([])
  const [formExpense, setFormExpense] = useState(undefined)
  const [selectedDebt, setSelectedDebt] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      getGroup(roomId),
      listExpenses(roomId),
      getGroupBalances(roomId),
      listSettlements(roomId),
    ])
      .then(([loadedRoom, loadedExpenses, ledger, loadedSettlements]) => {
        if (!active) return
        setRoom(loadedRoom)
        setExpenses(loadedExpenses)
        setBalances(ledger.balances)
        setTransfers(ledger.transfers)
        setSettlements(loadedSettlements)
      })
      .catch((requestError) => {
        if (active) setLoadError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [roomId])

  async function refreshLedger() {
    const [ledger, loadedSettlements] = await Promise.all([
      getGroupBalances(roomId),
      listSettlements(roomId),
    ])
    setBalances(ledger.balances)
    setTransfers(ledger.transfers)
    setSettlements(loadedSettlements)
  }

  async function handleAddMember(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setAddingMember(true)
    try {
      const updatedRoom = await addGroupMember(room.id, memberEmail.trim())
      setRoom(updatedRoom)
      setMemberEmail('')
      await refreshLedger()
      setNotice('Member added to the room.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setAddingMember(false)
    }
  }

  if (loading) {
    return <p className="page-loading" role="status">Loading room…</p>
  }

  if (!room) {
    return (
      <section className="rooms-empty workspace-not-found">
        <h1>Room not found</h1>
        <p>{loadError || 'This room is unavailable or you are not a member.'}</p>
        <Link className="text-link" to="/rooms">Back to your rooms</Link>
      </section>
    )
  }

  async function saveExpense(changes) {
    setError('')
    setSavingExpense(true)
    try {
      const savedExpense = formExpense
        ? await updateExpense(room.id, formExpense.id, changes)
        : await createExpense(room.id, changes)
      setExpenses((current) =>
        formExpense
          ? current.map((expense) => (expense.id === savedExpense.id ? savedExpense : expense))
          : [savedExpense, ...current],
      )
      await refreshLedger()
      setNotice(formExpense ? 'Expense updated.' : 'Expense added.')
      setFormExpense(undefined)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSavingExpense(false)
    }
  }

  async function deleteExpense(expense) {
    if (!window.confirm(`Delete “${expense.description}”?`)) {
      return
    }

    setError('')
    try {
      await deleteExpenseRequest(room.id, expense.id)
      setExpenses((current) => current.filter((item) => item.id !== expense.id))
      await refreshLedger()
      setNotice('Expense deleted.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    }
  }

  async function saveSettlement(amount) {
    setError('')
    setSavingSettlement(true)
    try {
      await recordSettlement(room.id, {
        fromMemberId: selectedDebt.fromMemberId,
        toMemberId: selectedDebt.toMemberId,
        amount,
      })
      await refreshLedger()
      setSelectedDebt(null)
      setNotice('Payment recorded. Room balances have been updated.')
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSavingSettlement(false)
    }
  }

  const total = expenses.reduce((sum, expense) => sum + expense.amount, 0)

  return (
    <div className="workspace">
      <Link className="back-link" to="/rooms">← All rooms</Link>
      <section className="workspace-heading">
        <div>
          <span className="eyebrow">{room.category.toUpperCase()} ROOM</span>
          <h1>{room.name}</h1>
          <p>{room.members.length} members · Invite code <strong>{room.inviteCode}</strong></p>
        </div>
        <div className="workspace-total">
          <span>Shared expenses</span>
          <strong>{formatMoney(total)}</strong>
        </div>
      </section>

      <section className="workspace-members" aria-label="Room members">
        {room.members.map((member) => (
          <span className="workspace-member" key={member.id}>
            <span className="member-avatar">{member.name.slice(0, 1).toUpperCase()}</span>
            {member.name}
          </span>
        ))}
        <form className="workspace-member-add" onSubmit={handleAddMember}>
          <label className="form-field" htmlFor="member-email">
            <span>Add member by email</span>
            <input
              autoComplete="email"
              id="member-email"
              onChange={(event) => setMemberEmail(event.target.value)}
              placeholder="friend@example.com"
              required
              type="email"
              value={memberEmail}
            />
          </label>
          <button className="button button-secondary" disabled={addingMember} type="submit">
            {addingMember ? 'Adding…' : 'Add member'}
          </button>
        </form>
      </section>

      {error && <p className="dashboard-message dashboard-error" role="alert">{error}</p>}
      {notice && <p className="dashboard-message" role="status">{notice}</p>}
      {selectedDebt && (
        <SettlementForm
          debt={selectedDebt}
          onCancel={() => setSelectedDebt(null)}
          onSave={saveSettlement}
          saving={savingSettlement}
        />
      )}
      <BalanceSummary
        balances={balances}
        currentUserId={user.id}
        onRecordPayment={(debt) => {
          setNotice('')
          setSelectedDebt(debt)
        }}
        room={room}
        settlements={settlements}
        transfers={transfers}
      />

      <section className="expense-section" aria-labelledby="expense-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">KEEP IT ALL TOGETHER</span>
            <h2 id="expense-heading">Expenses</h2>
          </div>
          <button
            className="button button-primary"
            onClick={() => {
              setNotice('')
              setFormExpense(null)
            }}
            type="button"
          >
            <span aria-hidden="true">+</span> Add expense
          </button>
        </div>

        {formExpense !== undefined && (
          <ExpenseForm
            expense={formExpense}
            onCancel={() => setFormExpense(undefined)}
            onSave={saveExpense}
            room={room}
            saving={savingExpense}
            user={user}
          />
        )}

        <div className="expense-list">
          {expenses.length ? expenses.map((expense) => (
            <article className="expense-card" key={expense.id}>
              <div className="expense-symbol" aria-hidden="true">₹</div>
              <div className="expense-details">
                <h3>{expense.description}</h3>
                <p>
                  Paid by <strong>{memberName(room, expense.payerId)}</strong>
                  <span aria-hidden="true"> · </span>
                  {formatDate(expense.createdAt)}
                </p>
                <div className="expense-splits">
                  {expense.splits.map((split) => (
                    <span key={split.memberId}>
                      {memberName(room, split.memberId)} {formatMoney(split.amount)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="expense-amount">
                <strong>{formatMoney(expense.amount)}</strong>
                <span>{expense.splitMethod === 'equal' ? 'Equal split' : 'Custom split'}</span>
              </div>
              <div className="expense-actions">
                <button
                  className="icon-button"
                  onClick={() => {
                    setNotice('')
                    setFormExpense(expense)
                  }}
                  type="button"
                  aria-label={`Edit ${expense.description}`}
                >
                  Edit
                </button>
                <button
                  className="icon-button icon-button-danger"
                  onClick={() => deleteExpense(expense)}
                  type="button"
                  aria-label={`Delete ${expense.description}`}
                >
                  Delete
                </button>
              </div>
            </article>
          )) : (
            <div className="rooms-empty">
              <h3>No expenses in this room</h3>
              <p>Add the first shared expense to get started.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

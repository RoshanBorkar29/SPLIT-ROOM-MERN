export function toCents(amount) {
  return toPaise(amount)
}

export function toPaise(amount) {
  return Math.round(Number(amount) * 100)
}

export function formatMoney(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(amount)
}

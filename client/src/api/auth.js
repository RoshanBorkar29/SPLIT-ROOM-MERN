import { apiClient } from './client.js'

export async function registerAccount(details) {
  const { data } = await apiClient.post('/auth/register', details)
  return data
}

export async function loginAccount(details) {
  const { data } = await apiClient.post('/auth/login', details)
  return data
}

export async function getCurrentAccount() {
  const { data } = await apiClient.get('/auth/me')
  return data.user
}

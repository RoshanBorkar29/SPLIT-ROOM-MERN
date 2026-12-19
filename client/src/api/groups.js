import { apiClient } from './client.js'

function normalizeGroup(group) {
  return {
    ...group,
    id: group._id,
    category: group.category || 'Other',
    members: group.members.map((member) => ({
      ...member,
      id: member._id || member.id,
    })),
  }
}

export async function listGroups() {
  const { data } = await apiClient.get('/groups')
  return data.groups.map(normalizeGroup)
}

export async function createGroup(details) {
  const { data } = await apiClient.post('/groups', details)
  return normalizeGroup(data.group)
}

export async function joinGroup(inviteCode) {
  const { data } = await apiClient.post('/groups/join', { inviteCode })
  return normalizeGroup(data.group)
}

export async function getGroup(groupId) {
  const { data } = await apiClient.get(`/groups/${groupId}`)
  return normalizeGroup(data.group)
}

export async function addGroupMember(groupId, email) {
  const { data } = await apiClient.post(`/groups/${groupId}/members`, { email })
  return normalizeGroup(data.group)
}

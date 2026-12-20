import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../api/client.js'
import { createGroup, joinGroup, listGroups } from '../api/groups.js'
import { useAuth } from '../auth/useAuth.js'
import { CategoryAvatar } from '../components/CategoryAvatar.jsx'

const categories = ['Trip', 'Dinner', 'Home', 'Event']

function initials(name) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function RoomsPage() {
  const { user } = useAuth()
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [roomName, setRoomName] = useState('')
  const [category, setCategory] = useState('Home')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    listGroups()
      .then(setRooms)
      .catch((requestError) => setError(getApiErrorMessage(requestError)))
      .finally(() => setLoading(false))
  }, [])

  async function handleCreate(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)

    try {
      const room = await createGroup({ name: roomName, category })
      setRooms((currentRooms) => [room, ...currentRooms])
      setRoomName('')
      setNotice(`${room.name} is ready. Share code ${room.inviteCode} to invite others.`)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleJoin(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)

    try {
      const room = await joinGroup(inviteCode.trim())
      setRooms((currentRooms) => [...currentRooms, room])
      setInviteCode('')
      setNotice(`You joined ${room.name}.`)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="dashboard">
      <section className="dashboard-heading">
        <div>
          <span className="eyebrow">YOUR SHARED SPACE</span>
          <h1>Good to see you, {user.name.split(' ')[0]}.</h1>
          <p>Bring your people together and keep shared costs easy.</p>
        </div>
        <div className="room-count">
          <span>{rooms.length}</span>
          <span>{rooms.length === 1 ? 'room' : 'rooms'}</span>
        </div>
      </section>

      <section className="room-actions" aria-label="Room actions">
        <form className="action-card" onSubmit={handleCreate}>
          <span className="action-icon" aria-hidden="true">+</span>
          <div>
            <h2>Create a room</h2>
            <p>Start a shared space for a home, trip, or event.</p>
          </div>
          <label className="form-field" htmlFor="room-name">
            <span>Room name</span>
            <input
              id="room-name"
              onChange={(event) => setRoomName(event.target.value)}
              placeholder="e.g. Summer house"
              required
              value={roomName}
            />
          </label>
          <label className="form-field" htmlFor="room-category">
            <span>Type</span>
            <select
              id="room-category"
              onChange={(event) => setCategory(event.target.value)}
              value={category}
            >
              {categories.map((roomCategory) => (
                <option key={roomCategory} value={roomCategory}>
                  {roomCategory}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-primary button-wide" disabled={submitting} type="submit">
            {submitting ? 'Saving…' : 'Create room'}
          </button>
        </form>

        <form className="action-card" onSubmit={handleJoin}>
          <span className="action-icon action-icon-soft" aria-hidden="true">↗</span>
          <div>
            <h2>Join a room</h2>
            <p>Have an invite code? Enter it to join your group.</p>
          </div>
          <label className="form-field" htmlFor="invite-code">
            <span>Invite code</span>
            <input
              autoCapitalize="characters"
              id="invite-code"
              onChange={(event) => setInviteCode(event.target.value)}
              placeholder="e.g. A1B2C3D4E5"
              required
              value={inviteCode}
            />
          </label>
          <button
            className={`button ${inviteCode.trim() ? 'button-primary' : 'button-secondary'} button-wide`}
            disabled={submitting}
            type="submit"
          >
            {submitting ? 'Joining…' : 'Join room'}
          </button>
        </form>
      </section>

      {(error || notice) && (
        <p className={error ? 'dashboard-message dashboard-error' : 'dashboard-message'} role="status">
          {error || notice}
        </p>
      )}

      <section className="rooms-section" aria-labelledby="rooms-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ALL TOGETHER</span>
            <h2 id="rooms-heading">Your rooms</h2>
          </div>
          <span className="section-count">{rooms.length} active</span>
        </div>
        {loading ? (
          <p className="page-loading" role="status">Loading your rooms…</p>
        ) : rooms.length ? (
          <div className="rooms-grid">
            {rooms.map((room) => (
              <article className="room-card" key={room.id}>
                <div className={`room-card-art room-art-${room.category.toLowerCase()}`}>
                  <span>{room.category}</span>
                  <span className="room-card-avatar">
                    <CategoryAvatar category={room.category} size={64} />
                  </span>
                </div>
                <div className="room-card-content">
                  <div className="room-title-row">
                    <h3>{room.name}</h3>
                    <span className="room-members-count">
                      {room.members.length} {room.members.length === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <div className="room-card-footer">
                    <div className="avatar-stack" aria-label={`${room.members.length} room members`}>
                      {room.members.slice(0, 4).map((member) => (
                        <span className="member-avatar" key={member.id} title={member.name}>
                          {initials(member.name)}
                        </span>
                      ))}
                    </div>
                    <span className="room-code">Code <strong>{room.inviteCode}</strong></span>
                  </div>
                  <Link className="workspace-hint room-open-link" to={`/rooms/${room.id}`}>
                    Open room <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rooms-empty">
            <h3>No rooms yet</h3>
            <p>Create a room or join one with an invite code to get started.</p>
          </div>
        )}
      </section>
    </div>
  )
}

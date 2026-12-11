import { useContext, useState } from 'react'
import './ManageDelivery.css'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext'

const ManageDelivery = () => {
  const { url, token, myVendor } = useContext(StoreContext)
  const [email, setEmail] = useState('')
  const [foundUser, setFoundUser] = useState(null)
  const [assigned, setAssigned] = useState([])
  const [loading, setLoading] = useState(false)

  const searchUser = async () => {
    if (!email) return alert('Enter email')
    try {
      setLoading(true)
  const resp = await axios.post(url + '/api/vendor/find-user', { email }, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) setFoundUser(resp.data.data)
      else { setFoundUser(null); alert(resp.data.message || 'Not found') }
    } catch (e) { console.error(e); alert('Error') } finally { setLoading(false) }
  }

  const refreshAssigned = async () => {
    try {
  const resp = await axios.post(url + '/api/vendor/assigned', {}, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) setAssigned(resp.data.data || [])
    } catch (e) { console.error(e) }
  }

  const assign = async (userId) => {
    if (!myVendor || !myVendor._id) return alert('No vendor found for this account')
    try {
  const resp = await axios.post(url + '/api/vendor/assign-delivery', { vendorId: myVendor._id, deliveryUserId: userId }, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) { alert('Assigned'); refreshAssigned() }
      else alert(resp.data.message || 'Failed')
    } catch (e) { console.error(e); alert('Error') }
  }

  const unassign = async (userId) => {
    if (!myVendor || !myVendor._id) return alert('No vendor found for this account')
    try {
  const resp = await axios.post(url + '/api/vendor/unassign-delivery', { vendorId: myVendor._id, deliveryUserId: userId }, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) { alert('Unassigned'); refreshAssigned() }
      else alert(resp.data.message || 'Failed')
    } catch (e) { console.error(e); alert('Error') }
  }

  return (
    <div className='manage-delivery'>
      <h2>Manage Delivery Users</h2>
      <div className='manage-top'>
        <input placeholder='Search user by email' value={email} onChange={e=>setEmail(e.target.value)} />
        <button onClick={searchUser} disabled={loading}>{loading? 'Searching...' : 'Find'}</button>
        <button onClick={refreshAssigned}>Refresh assigned</button>
      </div>
      {foundUser && (
        <div className='found-user'>
          <p><b>{foundUser.name}</b> ({foundUser.email}) - <i>{foundUser.role}</i></p>
          <div style={{display:'flex',gap:8}}>
            <button onClick={()=>assign(foundUser._id)}>Assign as delivery</button>
          </div>
        </div>
      )}

      <div style={{marginTop:16}}>
        <h3>Assigned delivery users</h3>
        <div className='assigned-list'>
          {assigned.map(u => (
            <div key={u._id} className='assigned-item'>
              <p>{u.name} ({u.email})</p>
              <button onClick={()=>unassign(u._id)}>Unassign</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ManageDelivery

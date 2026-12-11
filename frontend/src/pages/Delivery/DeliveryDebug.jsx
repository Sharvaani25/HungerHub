import { useCallback, useContext, useEffect, useState } from 'react'
import './DeliveryDebug.css'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext'

const DeliveryDebug = () => {
  const { url, token, role } = useContext(StoreContext)
  const [vendors, setVendors] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)

  const fetchAll = useCallback(async () => {
    if (role !== 'delivery') return
    try {
      setLoading(true)
  const vResp = await axios.post(url + '/api/delivery/assigned', {}, { headers: { Authorization: `Bearer ${token}` } })
  const assigned = (vResp.data && vResp.data.data) || []
  setVendors(assigned)

  const oResp = await axios.post(url + '/api/delivery/orders', { onlyPickup: true }, { headers: { Authorization: `Bearer ${token}` } })
  const ords = (oResp.data && oResp.data.data) || []
  setOrders(ords)
    } catch (e) {
      console.error('Delivery debug fetch failed', e)
      setVendors([])
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [role, url, token])

  useEffect(() => { if (token) fetchAll() }, [token, role, fetchAll])

  return (
    <div className='delivery-debug'>
      <h2>Delivery Debug</h2>
      <button onClick={fetchAll} disabled={loading}>{loading ? 'Loading...' : 'Refresh'}</button>

      <section>
        <h3>Assigned Vendors ({vendors.length})</h3>
        {vendors.length === 0 ? <p>No assigned vendors</p> : (
          <ul className='debug-list'>
            {vendors.map(v => (
              <li key={v._id}><strong>{v.name}</strong> — ownerId: {v.ownerId} — id: {v._id}</li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Matched Orders ({orders.length})</h3>
        {orders.length === 0 ? <p>No delivery orders</p> : (
          <div className='debug-orders'>
            {orders.map(o => (
              <div key={o._id} className='debug-order'>
                <div><b>Order #{o._id}</b> — status: {o.status} — claimedBy: {o.claimedBy}</div>
                <div>Buyer: {o.buyer ? `${o.buyer.name} (${o.buyer.email})` : '—'}</div>
                <div>Items:</div>
                <ul>
                  {(o.items || []).map((it,idx) => (
                    <li key={idx}>{it.name} x {it.quantity} — vendor: {it.vendorName || String(it.vendorId)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default DeliveryDebug

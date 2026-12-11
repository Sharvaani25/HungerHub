import { useCallback, useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext'
import { toast } from 'react-toastify'
import './Vendor.css'

const VendorOrders = () => {
  const { url, token, role } = useContext(StoreContext)
  const { lastOrderUpdate } = useContext(StoreContext)
  const [orders, setOrders] = useState([])
  const [loadingIds, setLoadingIds] = useState({})

  useEffect(()=>{
    if (role !== 'vendor') return
    let mounted = true
    const fetchOrders = async () => {
      try {
  const resp = await axios.post(url + '/api/order/vendororders', {}, { headers: { Authorization: `Bearer ${token}` } })
        if (!mounted) return
        if (resp.data.success) {
          const newOrders = resp.data.data || []
          // detect status changes vs local orders to notify vendor
          setOrders(prev => {
            try {
              const mapPrev = {};
              (prev || []).forEach(o=>{ mapPrev[o._id] = o })
              newOrders.forEach(no => {
                const old = mapPrev[no._id]
                if (old && old.status !== no.status) {
                  // show toast for status change
                  toast.info(`Order #${no._id} status changed: ${no.status}`)
                }
              })
            } catch(e){ console.error('notify error', e) }
            return newOrders
          })
        }
      } catch (err) {
        console.error(err)
      }
    }
    // initial fetch
    fetchOrders()
    // poll every 5s to reflect delivery updates
    const iid = setInterval(()=>{ fetchOrders() }, 5000)
    return ()=>{ mounted = false; clearInterval(iid) }
  },[url, token, role])

  // respond to real-time updates
  useEffect(()=>{
    if (!lastOrderUpdate) return
    try {
      const { orderId, status } = lastOrderUpdate
      // quick heuristic: refresh the list when order updates
      // more advanced: check if order belongs to this vendor before refresh
      manualRefresh()
      toast.info(`Order #${orderId} updated: ${status}`)
    } catch(e){ console.error('order update handler', e) }
  }, [lastOrderUpdate, manualRefresh])

  const manualRefresh = useCallback(async () => {
    try {
  const resp = await axios.post(url + '/api/order/vendororders', {}, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) setOrders(resp.data.data || [])
    } catch (e) { console.error(e) }
  }, [url, token])

  const updateStatus = async (orderId, status) => {
    try {
      setLoadingIds(prev => ({ ...prev, [orderId]: true }))
  const resp = await axios.post(url + '/api/order/vendor/update-status', { orderId, status }, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data && resp.data.success) {
        // update local orders array
        setOrders(prev => prev.map(o => o._id === orderId ? resp.data.data : o))
      } else {
        alert(resp.data && resp.data.message ? resp.data.message : 'Failed')
      }
    } catch (e) {
      console.error(e)
      alert('Error updating status')
    } finally {
      setLoadingIds(prev => ({ ...prev, [orderId]: false }))
    }
  }

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Vendor Orders</h2>
        {orders.length === 0 ? <p>No orders yet.</p> : (
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            <div style={{display:'flex',justifyContent:'flex-end',marginBottom:6}}>
              <button className='btn btn-sm btn-outline' onClick={manualRefresh}>Refresh</button>
            </div>
            {orders.map(o => (
              <div key={o._id} style={{border:'1px solid #eee', padding:12, borderRadius:8}}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                  <strong>Order #{o._id}</strong>
                  <div style={{display:'flex', gap:8, alignItems:'center'}}>
                    <div style={{fontSize:13}}>{o.status}</div>
                    <select value={o.status || 'Pending'} onChange={(e) => updateStatus(o._id, e.target.value)} disabled={loadingIds[o._id]}>
                      <option value="Pending">Pending</option>
                      <option value="Accepted by vendor">Accepted by vendor</option>
                      <option value="Preparing">Preparing</option>
                      <option value="Ready for pickup">Ready for pickup</option>
                      <option value="Accepted by delivery">Accepted by delivery</option>
                      <option value="Picked up">Picked up</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                  </div>
                </div>
                <div style={{marginTop:8}}>
                  {(o.items || []).map(it => (
                    <div key={it._id || it.itemId} style={{display:'flex', justifyContent:'space-between'}}>
                      <span>{it.name || it.itemName}</span>
                      <span>Qty: {it.quantity || it.qty || 1}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default VendorOrders

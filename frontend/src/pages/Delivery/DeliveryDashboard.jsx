import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import './DeliveryDashboard.css';
import axios from 'axios';
import { StoreContext } from '../../Context/StoreContext';
import { assets } from '../../assets/assets';
import { toast } from 'react-toastify';

const DeliveryDashboard = () => {
  const { url, token, role, currency, lastOrderUpdate } = useContext(StoreContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [vendors, setVendors] = useState([]);
  const [assignedMap, setAssignedMap] = useState({});
  const [pickupOnly, setPickupOnly] = useState(true);
  const [stats, setStats] = useState({ completedCount: 0, activeCount: 0, earnings: 0, isAvailable: true });
  const [otpInputs, setOtpInputs] = useState({});

  const authHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const fetchStats = useCallback(async () => {
    if (role !== 'delivery' || !token) return;
    try {
      const resp = await axios.get(url + '/api/delivery/stats', { headers: authHeaders });
      if (resp.data?.success) setStats(resp.data.data);
    } catch (error) {
      console.error('Failed to load delivery stats', error);
    }
  }, [role, token, url, authHeaders]);

  const toggleShiftStatus = async () => {
    try {
      const resp = await axios.post(url + '/api/user/availability', { isAvailable: !stats.isAvailable }, { headers: authHeaders });
      if (resp.data?.success) {
        setStats(prev => ({ ...prev, isAvailable: resp.data.isAvailable }));
        toast.info(resp.data.isAvailable ? 'You are now Online' : 'You are now Offline');
      }
    } catch (e) {
      toast.error('Failed to update availability');
    }
  };

  const fetchOrders = useCallback(async () => {
    if (role !== 'delivery') return;
    try {
      setLoading(true);
      const resp = await axios.post(url + '/api/delivery/orders', { onlyPickup: pickupOnly }, { headers: authHeaders });
      setOrders(resp.data.data || []);
    } catch (e) {
      console.error('Failed to load delivery orders', e);
      toast.error('Failed to load delivery orders');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [role, url, authHeaders, pickupOnly]);

  const fetchVendors = useCallback(async () => {
    try {
      const vresp = await axios.get(url + '/api/vendor/list');
      const list = (vresp.data && vresp.data.data) || [];
      setVendors(list);
      const aresp = await axios.post(url + '/api/delivery/assigned', {}, { headers: authHeaders });
      const assigned = (aresp.data && aresp.data.data) || [];
      const map = {};
      assigned.forEach(v => { map[String(v._id)] = true; });
      setAssignedMap(map);
    } catch (e) {
      console.error('Failed to load restaurants for delivery', e);
      setVendors([]);
      setAssignedMap({});
    }
  }, [url, authHeaders]);

  useEffect(() => {
    if (token && role === 'delivery') {
      fetchOrders();
      fetchStats();
    }
  }, [token, role, pickupOnly, fetchOrders, fetchStats]);

  useEffect(() => {
    if (!lastOrderUpdate) return;
    fetchOrders();
    fetchStats();
  }, [lastOrderUpdate, fetchOrders, fetchStats]);

  useEffect(() => {
    if (token && role === 'delivery') fetchVendors();
  }, [token, role, fetchVendors]);

  const claim = async (id) => {
    setOrders(prev => prev.map(o => o._id === id ? { ...o, claimedBy: 'you', status: 'Accepted by delivery' } : o));
    try {
      const resp = await axios.post(url + '/api/order/claim', { orderId: id }, { headers: authHeaders });
      if (resp.data && resp.data.success) {
        toast.success('Order claimed');
        fetchOrders();
        fetchStats();
      } else {
        toast.error(resp.data.message || 'Failed to claim');
        fetchOrders();
      }
    } catch (e) {
      toast.error('Failed to claim');
      fetchOrders();
    }
  };

  const picked = async (id) => {
    setOrders(prev => prev.map(o => o._id === id ? { ...o, status: 'Picked up', pickedAt: new Date().toISOString() } : o));
    try {
      const resp = await axios.post(url + '/api/order/picked', { orderId: id }, { headers: authHeaders });
      if (resp.data && resp.data.success) {
        toast.success('Marked picked');
        fetchOrders();
      } else {
        toast.error(resp.data.message || 'Failed to mark picked');
        fetchOrders();
      }
    } catch (e) {
      toast.error('Failed to mark picked');
      fetchOrders();
    }
  };

  const delivered = async (id) => {
    try {
      const otp = otpInputs[id] || '';
      const resp = await axios.post(url + '/api/order/delivered', { orderId: id, otp }, { headers: authHeaders });
      if (resp.data && resp.data.success) {
        toast.success('Marked delivered');
        fetchOrders();
        fetchStats();
      } else {
        toast.error(resp.data.message || 'Failed to mark delivered');
        fetchOrders();
      }
    } catch (e) {
      toast.error('Failed to mark delivered');
      fetchOrders();
    }
  };

  useEffect(() => {
    if (role !== 'delivery' || !token) return;
    let watchId = null;
    const myClaimed = orders.find(o => o.claimedBy);
    if (!myClaimed) return;

    if ('geolocation' in navigator) {
      let lastSent = 0;
      watchId = navigator.geolocation.watchPosition(async (pos) => {
        const now = Date.now();
        if (now - lastSent < 5000) return;
        lastSent = now;
        try {
          await axios.post(url + '/api/order/location/update', {
            orderId: myClaimed._id,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          }, { headers: authHeaders });
        } catch (error) {
          console.warn('Failed to update delivery location', error);
        }
      }, (error) => {
        console.warn('Delivery location tracking failed', error);
      }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 });
    }

    return () => { if (watchId && 'geolocation' in navigator) navigator.geolocation.clearWatch(watchId); };
  }, [orders, role, token, url, authHeaders]);

  if (role !== 'delivery') {
    return (
      <div className='delivery-dashboard'>
        <h2>Delivery Dashboard</h2>
        <div style={{ padding: 12, background: '#fff6f0', border: '1px solid rgba(255,120,60,0.12)', borderRadius: 8 }}>
          <p style={{ margin: 0 }}>You are not signed in as a delivery user. Current role: <b>{role}</b></p>
        </div>
      </div>
    );
  }

  return (
    <div className='delivery-dashboard'>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h2>Delivery Dashboard</h2>
        <button
          type='button'
          className={`btn btn-sm ${stats.isAvailable ? 'btn-primary' : 'btn-outline'}`}
          onClick={toggleShiftStatus}
        >
          {stats.isAvailable ? '● Online for Deliveries' : '○ Offline'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, margin: '14px 0 20px' }}>
        <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--card-bg)' }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Active Deliveries</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{stats.activeCount}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--card-bg)' }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Completed Trips</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{stats.completedCount}</div>
        </div>
        <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--card-bg)' }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Earnings</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{currency}{stats.earnings}</div>
        </div>
      </div>

      <div className='dashboard-actions'>
        <button type='button' className='btn btn-sm' onClick={fetchOrders} disabled={loading}>
          {loading ? <span className='loading-center'><span className='spinner dark'></span>Loading</span> : 'Refresh'}
        </button>
        <button type='button' className='btn btn-sm' onClick={fetchVendors}>Refresh restaurants</button>
        <div className='pickup-toggle'>
          <label style={{ fontSize: 13, color: '#444', marginRight: 6 }}>Show</label>
          <select value={pickupOnly ? 'pickup' : 'all'} onChange={(e) => setPickupOnly(e.target.value === 'pickup')}>
            <option value='pickup'>Pickup-ready</option>
            <option value='all'>All assigned</option>
          </select>
        </div>
      </div>

      <h3 className='section-title'>Available Restaurants</h3>
      <div className='vendor-grid'>
        {vendors.map(v => (
          <div key={v._id} className='vendor-card'>
            <div className='vendor-card-header'>
              <div className='vendor-name'>{v.name}</div>
              {assignedMap[v._id] ? (
                <button type='button' className='btn btn-sm btn-outline' onClick={async () => {
                  try {
                    await axios.post(url + '/api/delivery/leave', { vendorId: v._id }, { headers: authHeaders });
                    setAssignedMap(prev => { const copy = { ...prev }; delete copy[v._id]; return copy; });
                  } catch (e) { toast.error('Failed to leave'); }
                }}>
                  Leave
                </button>
              ) : (
                <button type='button' className='btn btn-sm btn-primary' onClick={async () => {
                  try {
                    await axios.post(url + '/api/delivery/join', { vendorId: v._id }, { headers: authHeaders });
                    setAssignedMap(prev => ({ ...prev, [v._id]: true }));
                  } catch (e) { toast.error('Failed to join'); }
                }}>
                  Register
                </button>
              )}
            </div>
            <div className='vendor-owner'>{v.cuisine || 'Partner Restaurant'}</div>
          </div>
        ))}
      </div>

      <div className='delivery-list'>
        {orders.map(o => (
          <div key={o._id} className='delivery-item'>
            <div className='delivery-left'>
              <img src={assets.parcel_icon} alt='' />
              <div>
                <p><b>Order #{String(o._id).slice(-6)}</b></p>
                <p>{o.items.map(i => `${i.name} x ${i.quantity}`).join(', ')}</p>
                <p>{currency}{o.amount}</p>
                <p>Status: <b>{o.status}</b></p>
              </div>
            </div>
            <div className='delivery-actions'>
              {!o.claimedBy ? (
                <button type='button' className='btn btn-sm btn-primary' onClick={() => claim(o._id)}>Claim</button>
              ) : (
                <>
                  {o.status !== 'Picked up' && o.status !== 'Delivered' && (
                    <button type='button' className='btn btn-sm btn-outline' onClick={() => picked(o._id)}>Mark picked</button>
                  )}

                  {o.status === 'Picked up' && (
                    <input
                      type='text'
                      placeholder='Customer OTP (optional)'
                      value={otpInputs[o._id] || ''}
                      onChange={(e) => setOtpInputs(prev => ({ ...prev, [o._id]: e.target.value }))}
                      style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid var(--card-border)', width: 150 }}
                    />
                  )}

                  <button
                    type='button'
                    className='btn btn-sm btn-primary'
                    onClick={() => {
                      if (!window.confirm('Mark this order as delivered?')) return;
                      delivered(o._id);
                    }}
                    disabled={o.status !== 'Picked up'}
                    aria-disabled={o.status !== 'Picked up'}
                  >
                    Mark delivered
                  </button>

                  {o.pickedAt && <p className='picked-at'>Picked at: {new Date(o.pickedAt).toLocaleString()}</p>}
                  {o.deliveredAt && <p className='picked-at'>Delivered at: {new Date(o.deliveredAt).toLocaleString()}</p>}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DeliveryDashboard;

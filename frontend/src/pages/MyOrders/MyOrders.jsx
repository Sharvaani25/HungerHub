import { useCallback, useContext, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import './MyOrders.css';
import axios from 'axios';
import { StoreContext } from '../../Context/StoreContext';
import { assets } from '../../assets/assets';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

const ORDER_STEPS = [
  'Food Processing',
  'Accepted by delivery',
  'Picked up',
  'Delivered'
];

function getStepIndex(status) {
  if (!status) return 0;
  if (status === 'Ready for pickup' || status === 'Accepted by vendor') return 0;
  const idx = ORDER_STEPS.indexOf(status);
  return idx >= 0 ? idx : 0;
}

function OrderLiveMap({ orderId, token, url }) {
  const [loc, setLoc] = useState(null);
  const [err, setErr] = useState(null);
  const [LeafletComponents, setLeafletComponents] = useState(null);
  const [noMap, setNoMap] = useState(false);
  const { socket: sharedSocket } = useContext(StoreContext);

  useEffect(() => {
    let mounted = true;
    let pollT = null;

    const startPolling = async () => {
      const fetchLoc = async () => {
        setErr(null);
        try {
          const res = await axios.post(url + '/api/order/location', { orderId }, { headers: { Authorization: `Bearer ${token}` } });
          if (mounted) {
            if (res && res.data && res.data.success) setLoc(res.data.data);
            else setErr('Location not available yet');
          }
        } catch (e) {
          const status = e && e.response && e.response.status;
          setErr(status === 401 || status === 403 ? 'Authentication required to view live location' : 'Failed to fetch live location');
        }
      };
      await fetchLoc();
      pollT = setInterval(fetchLoc, 5000);
    };

    const attachToSocket = (s) => {
      try {
        s.emit('join:order', { orderId });
        const handler = (payload) => {
          if (!mounted) return;
          if (payload && String(payload.orderId) === String(orderId)) {
            setLoc({ lat: payload.lat, lng: payload.lng, updatedAt: payload.updatedAt });
          }
        };
        s.on('order:location', handler);
        return () => {
          s.emit('leave:order', { orderId });
          s.off('order:location', handler);
        };
      } catch (e) {
        return null;
      }
    };

    (async () => {
      try {
        const rl = await import('react-leaflet');
        await import('leaflet/dist/leaflet.css');
        if (mounted) setLeafletComponents(rl);
      } catch (e) {
        if (mounted) setNoMap(true);
      }
    })();

    if (!orderId) return undefined;

    if (sharedSocket && sharedSocket.connected) {
      const cleanup = attachToSocket(sharedSocket);
      return () => { mounted = false; if (cleanup) cleanup(); };
    }

    if (mounted) startPolling();
    return () => { mounted = false; if (pollT) clearInterval(pollT); };
  }, [orderId, token, url, sharedSocket]);

  if (noMap) return <div style={{ padding: 8 }}>Delivery location not available (map package not installed)</div>;
  if (err) return <div style={{ padding: 8, color: '#b33' }}>{err}</div>;
  if (!loc) return <div style={{ padding: 8 }}>Delivery location not available yet</div>;
  const lat = loc.lat != null ? Number(loc.lat) : null;
  const lng = loc.lng != null ? Number(loc.lng) : null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return <div style={{ padding: 8 }}>Delivery location not available yet</div>;
  if (!LeafletComponents) return <div style={{ padding: 8 }}>Loading map...</div>;

  const { MapContainer, TileLayer, Marker } = LeafletComponents;
  return (
    <div style={{ height: 280 }}>
      <div style={{ padding: 8, fontSize: 13, color: '#444' }}>
        {loc.updatedAt ? `Last seen ${new Date(loc.updatedAt).toLocaleString()}` : 'Live location updated recently'}
      </div>
      <MapContainer center={[lat, lng]} zoom={15} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Marker position={[lat, lng]} />
      </MapContainer>
    </div>
  );
}

OrderLiveMap.propTypes = {
  orderId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  token: PropTypes.string.isRequired,
  url: PropTypes.string.isRequired
};

const MyOrders = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showMapOrderId, setShowMapOrderId] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const { url, token, currency, role, loadCartData, lastOrderUpdate } = useContext(StoreContext);
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      if (role === 'delivery') {
        const response = await axios.post(url + "/api/delivery/orders", { onlyPickup: true }, { headers: { Authorization: `Bearer ${token}` } });
        const orders = (response.data && response.data.data) || [];
        const enhanced = orders.map(o => ({
          ...o,
          _vendorNames: Array.from(new Set((o.items || []).map(i => i.vendorName || i.vendorId))).filter(Boolean)
        }));
        setData(enhanced);
      } else {
        const response = await axios.post(url + "/api/order/userorders", {}, { headers: { Authorization: `Bearer ${token}` } });
        setData(response.data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch orders', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [role, url, token]);

  useEffect(() => {
    if (token) fetchOrders();
  }, [token, role, fetchOrders]);

  useEffect(() => {
    if (token && lastOrderUpdate) fetchOrders();
  }, [lastOrderUpdate, token, fetchOrders]);

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Cancel this order?')) return;
    try {
      const resp = await axios.post(url + '/api/order/cancel', { orderId }, { headers: { Authorization: `Bearer ${token}` } });
      if (resp.data && resp.data.success) {
        toast.success('Order cancelled');
        fetchOrders();
      } else {
        toast.error(resp.data.message || 'Could not cancel order');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Cancel failed');
    }
  };

  const handleReorder = async (orderId) => {
    try {
      const resp = await axios.post(url + '/api/order/reorder', { orderId }, { headers: { Authorization: `Bearer ${token}` } });
      if (resp.data && resp.data.success) {
        await loadCartData({ token });
        toast.success('Items added to cart');
        navigate('/cart');
      } else {
        toast.error(resp.data.message || 'Could not reorder');
      }
    } catch (err) {
      toast.error('Reorder failed');
    }
  };

  return (
    <div className='my-orders'>
      <div className='my-orders-header'>
        <h2>My Orders</h2>
        <button type='button' onClick={fetchOrders} className='btn btn-sm btn-outline'>Refresh</button>
      </div>

      <div className="container">
        {loading ? (
          [1, 2, 3].map(n => (
            <div key={n} className='skeleton-row'>
              <div className='skeleton avatar'></div>
              <div style={{ flex: 1 }}>
                <div className='skeleton-line skeleton'></div>
              </div>
            </div>
          ))
        ) : role === 'delivery' ? (
          data.length > 0 ? data.map((order, index) => {
            const vendors = order._vendorNames || Array.from(new Set(order.items.map(i => i.vendorId).filter(Boolean)));
            return (
              <div key={order._id || index} className='my-orders-order'>
                <img src={assets.parcel_icon} alt="" />
                <p>{order.items.map((item, idx) => item.name + " x " + item.quantity + (idx < order.items.length - 1 ? ", " : ""))}</p>
                <p>{currency}{order.amount}</p>
                <p>Vendors: {vendors.join(', ') || 'Unknown'}</p>
                <p><span>&#x25cf;</span> <b>{order.status}</b></p>
                <button type='button' onClick={fetchOrders}>Refresh</button>
              </div>
            );
          }) : (
            <div style={{ padding: 16 }}>
              <p><b>No pickup orders found from your assigned restaurants right now.</b></p>
            </div>
          )
        ) : (
          data.length > 0 ? data.map((order, index) => {
            const stepIdx = getStepIndex(order.status);
            const isCancelled = order.status === 'Cancelled';
            const canCancel = !['Picked up', 'Delivered', 'Cancelled'].includes(order.status);

            return (
              <div key={order._id || index} className='order-card-enhanced'>
                <div className='my-orders-order'>
                  <img src={assets.parcel_icon} alt="" />
                  <div>
                    <p>{order.items.map((item, idx) => `${item.name}${item.variantName ? ` (${item.variantName})` : ''} x ${item.quantity}${idx < order.items.length - 1 ? ', ' : ''}`)}</p>
                    <small className='muted'>
                      {order.date ? new Date(order.date).toLocaleString() : ''}
                      {order.notes ? ` • Note: ${order.notes}` : ''}
                    </small>
                  </div>
                  <p><b>{currency}{order.amount}</b></p>
                  <p>Items: {order.items.length}</p>
                  <div>
                    <p><span>&#x25cf;</span> <b>{order.status}</b></p>
                    {order.deliveryOtp && !['Delivered', 'Cancelled'].includes(order.status) && (
                      <small className='otp-badge'>Delivery OTP: {order.deliveryOtp}</small>
                    )}
                  </div>
                  <div className='order-actions-col'>
                    <button
                      type='button'
                      onClick={() => setShowMapOrderId(s => s === String(order._id) ? null : String(order._id))}
                      className='btn btn-sm'
                    >
                      {showMapOrderId === String(order._id) ? 'Hide map' : 'Track'}
                    </button>
                    <button type='button' onClick={() => setReceiptOrder(order)} className='btn btn-sm btn-outline'>Receipt</button>
                    <button type='button' onClick={() => handleReorder(order._id)} className='btn btn-sm btn-outline'>Reorder</button>
                    {canCancel && (
                      <button type='button' onClick={() => handleCancelOrder(order._id)} className='btn btn-sm btn-danger-outline'>Cancel</button>
                    )}
                  </div>
                </div>

                {!isCancelled && (
                  <div className='order-progress-bar'>
                    {ORDER_STEPS.map((step, i) => (
                      <div key={step} className={`progress-step ${i <= stepIdx ? 'done' : ''}`}>
                        <span className='step-dot' />
                        <span className='step-label'>{step}</span>
                      </div>
                    ))}
                  </div>
                )}

                {showMapOrderId === String(order._id) && (
                  <div style={{ width: '100%', marginTop: 12 }}>
                    <OrderLiveMap orderId={order._id} token={token} url={url} />
                  </div>
                )}
              </div>
            );
          }) : (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)' }}>
              You haven&apos;t placed any orders yet.
            </div>
          )
        )}
      </div>

      {receiptOrder && (
        <div className='receipt-modal-backdrop' onClick={() => setReceiptOrder(null)}>
          <div className='receipt-modal' onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Order Receipt</h3>
              <button type='button' className='btn btn-sm btn-outline' onClick={() => setReceiptOrder(null)}>Close</button>
            </div>
            <p className='muted' style={{ fontSize: 12, marginTop: 4 }}>
              Order #{receiptOrder._id} • {receiptOrder.date ? new Date(receiptOrder.date).toLocaleString() : ''}
            </p>
            <hr style={{ margin: '12px 0' }} />
            <div className='receipt-items'>
              {(receiptOrder.items || []).map((it, idx) => (
                <div key={idx} className='receipt-row'>
                  <span>{it.name}{it.variantName ? ` (${it.variantName})` : ''} × {it.quantity}</span>
                  <span>{currency}{(Number(it.price || 0) + Number(it.variantPriceDelta || 0)) * Number(it.quantity || 1)}</span>
                </div>
              ))}
            </div>
            <hr style={{ margin: '12px 0' }} />
            <div className='receipt-row'><span>Subtotal</span><span>{currency}{receiptOrder.subtotal || receiptOrder.amount}</span></div>
            {receiptOrder.discount > 0 && (
              <div className='receipt-row'><span>Discount ({receiptOrder.promoCode})</span><span>-{currency}{receiptOrder.discount}</span></div>
            )}
            {receiptOrder.tax > 0 && (
              <div className='receipt-row'><span>GST / Tax</span><span>{currency}{receiptOrder.tax}</span></div>
            )}
            <div className='receipt-row'><span>Delivery Fee</span><span>{currency}{receiptOrder.deliveryFee != null ? receiptOrder.deliveryFee : 50}</span></div>
            <div className='receipt-row' style={{ fontWeight: 700, marginTop: 8 }}>
              <span>Total Paid ({receiptOrder.paymentMethod?.toUpperCase() || 'COD'})</span>
              <span>{currency}{receiptOrder.amount}</span>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button type='button' className='btn btn-sm btn-primary' onClick={() => window.print()}>Print Receipt</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyOrders;

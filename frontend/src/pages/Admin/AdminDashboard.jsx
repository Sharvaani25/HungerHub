import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StoreContext } from '../../Context/StoreContext';
import axios from 'axios';
import { toast } from 'react-toastify';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const { url, token, role, currency } = useContext(StoreContext);
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percent',
    discountValue: 10,
    minOrder: 200,
    maxDiscount: 150
  });

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const loadAll = useCallback(async () => {
    if (!token || role !== 'admin') return;
    setLoading(true);
    try {
      const [ovResp, vResp, cResp, uResp] = await Promise.all([
        axios.get(url + '/api/admin/overview', { headers }),
        axios.get(url + '/api/admin/vendors', { headers }),
        axios.get(url + '/api/admin/coupons', { headers }),
        axios.get(url + '/api/admin/users', { headers })
      ]);
      if (ovResp.data?.success) setOverview(ovResp.data.data);
      if (vResp.data?.success) setVendors(vResp.data.data || []);
      if (cResp.data?.success) setCoupons(cResp.data.data || []);
      if (uResp.data?.success) setUsers(uResp.data.data || []);
    } catch (err) {
      console.error('Admin load error', err);
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, [token, role, url, headers]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (role !== 'admin') {
    return (
      <div className='admin-page'>
        <div className='admin-card'>
          <h2>Admin Console</h2>
          <p>Sign in with an administrator account to access platform controls.</p>
        </div>
      </div>
    );
  }

  const toggleVendorApproval = async (vendorId, current) => {
    try {
      const resp = await axios.post(url + '/api/admin/vendor/approve', { vendorId, isApproved: !current }, { headers });
      if (resp.data?.success) {
        setVendors(prev => prev.map(v => v._id === vendorId ? resp.data.data : v));
        toast.success(`Vendor ${!current ? 'approved' : 'suspended'}`);
      }
    } catch (e) {
      toast.error('Failed to update vendor');
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      const resp = await axios.post(url + '/api/order/status', { orderId, status }, { headers });
      if (resp.data?.success) {
        toast.success('Order status updated');
        loadAll();
      }
    } catch (e) {
      toast.error('Failed to update order status');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      const resp = await axios.post(url + '/api/admin/coupon/create', newCoupon, { headers });
      if (resp.data?.success) {
        setCoupons(prev => [resp.data.data, ...prev]);
        setNewCoupon({ code: '', description: '', discountType: 'percent', discountValue: 10, minOrder: 200, maxDiscount: 150 });
        toast.success('Promo code created');
      } else {
        toast.error(resp.data?.message || 'Error');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create coupon');
    }
  };

  const handleDeleteCoupon = async (id) => {
    try {
      const resp = await axios.delete(url + `/api/admin/coupon/${id}`, { headers });
      if (resp.data?.success) {
        setCoupons(prev => prev.filter(c => c._id !== id));
        toast.success('Promo code deleted');
      }
    } catch (e) {
      toast.error('Failed to delete promo code');
    }
  };

  return (
    <div className='admin-page'>
      <div className='admin-header'>
        <h2>Admin Console</h2>
        <div className='admin-tabs'>
          {['overview', 'vendors', 'coupons', 'users'].map((t) => (
            <button
              key={t}
              type='button'
              className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading && !overview ? (
        <div className='admin-card'>Loading platform overview...</div>
      ) : (
        <>
          {tab === 'overview' && overview && (
            <>
              <div className='admin-kpi-grid'>
                <div className='admin-kpi-card'>
                  <span>Users</span>
                  <strong>{overview.usersCount}</strong>
                </div>
                <div className='admin-kpi-card'>
                  <span>Restaurants</span>
                  <strong>{overview.vendorsCount}</strong>
                </div>
                <div className='admin-kpi-card'>
                  <span>Orders</span>
                  <strong>{overview.ordersCount}</strong>
                </div>
                <div className='admin-kpi-card'>
                  <span>Gross Revenue</span>
                  <strong>{currency}{overview.revenue}</strong>
                </div>
              </div>

              <div className='admin-card'>
                <h3>Recent Orders</h3>
                <div className='admin-table-wrap'>
                  <table className='admin-table'>
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Update</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(overview.recentOrders || []).map((o) => (
                        <tr key={o._id}>
                          <td>#{String(o._id).slice(-6)}</td>
                          <td>{(o.items || []).map(i => `${i.name}×${i.quantity}`).join(', ')}</td>
                          <td>{currency}{o.amount}</td>
                          <td>{o.status}</td>
                          <td>
                            <select
                              value={o.status}
                              onChange={(e) => updateOrderStatus(o._id, e.target.value)}
                              aria-label={`Order ${o._id} status`}
                            >
                              {['Food Processing', 'Accepted by vendor', 'Ready for pickup', 'Accepted by delivery', 'Picked up', 'Delivered', 'Cancelled'].map(s => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'vendors' && (
            <div className='admin-card'>
              <h3>Restaurants</h3>
              <div className='admin-table-wrap'>
                <table className='admin-table'>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Cuisine</th>
                      <th>Status</th>
                      <th>Approval</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map(v => (
                      <tr key={v._id}>
                        <td>{v.name}</td>
                        <td>{v.cuisine || 'Multi-Cuisine'}</td>
                        <td>{v.isOpen !== false ? 'Open' : 'Closed'}</td>
                        <td>
                          <button
                            type='button'
                            className={`btn btn-sm ${v.isApproved !== false ? 'btn-outline' : 'btn-primary'}`}
                            onClick={() => toggleVendorApproval(v._id, v.isApproved !== false)}
                          >
                            {v.isApproved !== false ? 'Approved (Suspend)' : 'Suspended (Approve)'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'coupons' && (
            <div className='admin-card'>
              <h3>Promo Codes</h3>
              <form className='coupon-form' onSubmit={handleCreateCoupon}>
                <input
                  placeholder='Code (e.g. FEST25)'
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon(p => ({ ...p, code: e.target.value }))}
                  required
                />
                <select
                  value={newCoupon.discountType}
                  onChange={(e) => setNewCoupon(p => ({ ...p, discountType: e.target.value }))}
                >
                  <option value='percent'>Percent (%)</option>
                  <option value='flat'>Flat ({currency})</option>
                </select>
                <input
                  type='number'
                  placeholder='Value'
                  value={newCoupon.discountValue}
                  onChange={(e) => setNewCoupon(p => ({ ...p, discountValue: Number(e.target.value) }))}
                  required
                />
                <input
                  type='number'
                  placeholder='Min Order'
                  value={newCoupon.minOrder}
                  onChange={(e) => setNewCoupon(p => ({ ...p, minOrder: Number(e.target.value) }))}
                />
                <input
                  placeholder='Description'
                  value={newCoupon.description}
                  onChange={(e) => setNewCoupon(p => ({ ...p, description: e.target.value }))}
                />
                <button type='submit' className='btn btn-sm btn-primary'>Create</button>
              </form>

              <div className='admin-table-wrap' style={{ marginTop: 16 }}>
                <table className='admin-table'>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Discount</th>
                      <th>Min Order</th>
                      <th>Description</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map(c => (
                      <tr key={c._id}>
                        <td><b>{c.code}</b></td>
                        <td>{c.discountType === 'percent' ? `${c.discountValue}%` : `${currency}${c.discountValue}`}</td>
                        <td>{currency}{c.minOrder || 0}</td>
                        <td>{c.description || '—'}</td>
                        <td>
                          <button type='button' className='btn btn-sm btn-outline' onClick={() => handleDeleteCoupon(c._id)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className='admin-card'>
              <h3>Registered Accounts</h3>
              <div className='admin-table-wrap'>
                <table className='admin-table'>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id}>
                        <td>{u.name}</td>
                        <td>{u.email}</td>
                        <td>{u.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminDashboard;

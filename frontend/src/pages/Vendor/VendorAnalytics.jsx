import { useContext, useEffect, useState } from 'react';
import { StoreContext } from '../../Context/StoreContext';
import axios from 'axios';
import './Vendor.css';

const VendorAnalytics = () => {
  const { url, token, role, currency } = useContext(StoreContext);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!token || role !== 'vendor') {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const resp = await axios.get(url + '/api/vendor/analytics', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resp.data?.success) setStats(resp.data.data);
      } catch (e) {
        console.error('Failed to load vendor analytics', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [url, token, role]);

  if (role !== 'vendor') {
    return (
      <div className='vendor-page'>
        <div className='vendor-card'>
          <h2>Vendor Analytics</h2>
          <p>Sign in with a vendor account to view restaurant analytics.</p>
        </div>
      </div>
    );
  }

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Restaurant Analytics</h2>
        {loading ? <p>Loading analytics...</p> : !stats ? <p>No analytics data yet.</p> : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, margin: '16px 0' }}>
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--bg-soft)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Revenue</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{currency}{stats.totalRevenue}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--bg-soft)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Orders</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.totalOrders}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--bg-soft)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Delivered</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.deliveredOrders}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--card-border)', background: 'var(--bg-soft)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Cancelled</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{stats.cancelledOrders}</div>
              </div>
            </div>

            <h3 style={{ marginTop: 18 }}>Top Dishes</h3>
            {(stats.topDishes || []).length === 0 ? (
              <p className='muted'>No dish sales recorded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {stats.topDishes.map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--card-border)', borderRadius: 8 }}>
                    <span><b>{d.name}</b> ({d.quantity} sold)</span>
                    <span>{currency}{d.revenue}</span>
                  </div>
                ))}
              </div>
            )}

            <h3 style={{ marginTop: 22 }}>Recent Daily Revenue</h3>
            {(stats.dailyRevenue || []).length === 0 ? (
              <p className='muted'>No recent revenue data yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {stats.dailyRevenue.map((day) => {
                  const maxRev = Math.max(...stats.dailyRevenue.map(x => x.revenue), 1);
                  const pct = Math.max(8, Math.round((day.revenue / maxRev) * 100));
                  return (
                    <div key={day.date} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ width: 92, fontSize: 12, color: 'var(--muted)' }}>{day.date}</span>
                      <div style={{ flex: 1, background: 'var(--bg-soft)', borderRadius: 999, height: 12, overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--brand-gradient-start), var(--brand-color))' }} />
                      </div>
                      <span style={{ width: 70, textAlign: 'right', fontSize: 13, fontWeight: 600 }}>{currency}{day.revenue}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default VendorAnalytics;

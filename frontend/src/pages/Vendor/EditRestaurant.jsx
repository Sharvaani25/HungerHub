import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { StoreContext } from '../../Context/StoreContext';
import { toast } from 'react-toastify';
import './Vendor.css';
import { useNavigate } from 'react-router-dom';

const EditRestaurant = () => {
  const { url, token, fetchMyVendor } = useContext(StoreContext);
  const [data, setData] = useState({
    name: '',
    phone: '',
    address: '',
    cuisine: 'Multi-Cuisine',
    openingHours: '09:00 - 23:00',
    prepTimeMinutes: 25,
    isOpen: true
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const resp = await axios.get(url + '/api/vendor/me', { headers: { Authorization: `Bearer ${token}` } });
        if (resp.data.success && resp.data.data) {
          const v = resp.data.data;
          const addrText = typeof v.address === 'string'
            ? v.address
            : [v.address?.line1, v.address?.city, v.address?.state, v.address?.postalCode].filter(Boolean).join(', ');
          setData({
            name: v.name || '',
            phone: v.phone || '',
            address: addrText || '',
            cuisine: v.cuisine || 'Multi-Cuisine',
            openingHours: v.openingHours || '09:00 - 23:00',
            prepTimeMinutes: v.prepTimeMinutes || 25,
            isOpen: v.isOpen !== false
          });
        }
      } catch (err) {
        toast.error('Could not load vendor info');
      }
    };
    if (token) load();
  }, [token, url]);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const onSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      setLoading(true);
      const resp = await axios.post(url + '/api/vendor/update', data, { headers: { Authorization: `Bearer ${token}` } });
      if (resp.data.success) {
        await fetchMyVendor();
        toast.success('Restaurant updated');
        navigate('/vendor/products');
      } else {
        toast.error(resp.data.message || 'Error');
      }
    } catch (err) {
      toast.error('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Edit Restaurant</h2>
        <form className='vendor-grid' onSubmit={onSubmit}>
          <div className='vendor-field'>
            <label>Restaurant name</label>
            <input name='name' placeholder='Restaurant name' value={data.name} onChange={onChange} required />
          </div>
          <div className='vendor-field'>
            <label>Phone</label>
            <input name='phone' placeholder='Phone' value={data.phone} onChange={onChange} />
          </div>
          <div className='vendor-field'>
            <label>Cuisine</label>
            <input name='cuisine' placeholder='Cuisine' value={data.cuisine} onChange={onChange} />
          </div>
          <div className='vendor-field'>
            <label>Opening Hours</label>
            <input name='openingHours' placeholder='09:00 - 23:00' value={data.openingHours} onChange={onChange} />
          </div>
          <div className='vendor-field'>
            <label>Average Prep Time (min)</label>
            <input name='prepTimeMinutes' type='number' value={data.prepTimeMinutes} onChange={onChange} />
          </div>
          <div className='vendor-field'>
            <label>Address</label>
            <input name='address' placeholder='Address' value={data.address} onChange={onChange} />
          </div>
          <div className='vendor-field'>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input name='isOpen' type='checkbox' checked={data.isOpen} onChange={onChange} style={{ width: 'auto' }} />
              Accepting orders (Restaurant Open)
            </label>
          </div>
          <div className='vendor-actions'>
            <button type='submit' className='vendor-button' disabled={!data.name || loading}>{loading ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditRestaurant;

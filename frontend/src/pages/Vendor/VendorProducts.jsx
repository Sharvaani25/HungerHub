import { useContext, useEffect, useState } from 'react';
import { StoreContext } from '../../Context/StoreContext';
import './Vendor.css';
import axios from 'axios';
import { assets } from '../../assets/assets';
import { resolveImageSrc } from '../../utils/image';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

const VendorProducts = () => {
  const { all_food_list, fetchFoodList, token, role, url, currency } = useContext(StoreContext);
  const [myProducts, setMyProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (role !== 'vendor') {
          setMyProducts([]);
          setLoading(false);
          return;
        }
        const resp = await axios.get(url + '/api/vendor/me', { headers: { Authorization: `Bearer ${token}` } });
        const vendorData = resp.data && resp.data.data;
        const ownerId = vendorData && vendorData.ownerId;
        const vendorId = vendorData && vendorData._id;

        if (!ownerId && !vendorId) {
          setMyProducts([]);
          setLoading(false);
          return;
        }

        const vendorItems = all_food_list.filter(i => {
          const vid = i.vendorId ? String(i.vendorId) : null;
          return (vid && (vid === String(ownerId) || vid === String(vendorId)));
        });
        setMyProducts(vendorItems);
      } catch (err) {
        console.error(err);
        setMyProducts([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [all_food_list, role, token, url]);

  const toggleAvailability = async (product) => {
    try {
      const resp = await axios.post(
        url + '/api/food/toggle-availability',
        { id: product._id, isAvailable: !(product.isAvailable !== false) },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (resp.data?.success) {
        toast.success(`${product.name} marked ${resp.data.isAvailable ? 'In Stock' : 'Sold Out'}`);
        await fetchFoodList();
      }
    } catch (e) {
      toast.error('Failed to update availability');
    }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return;
    try {
      const resp = await axios.post(
        url + '/api/food/remove',
        { id: product._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (resp.data?.success) {
        toast.success('Product deleted');
        await fetchFoodList();
      } else {
        toast.error(resp.data?.message || 'Delete failed');
      }
    } catch (e) {
      toast.error('Failed to delete product');
    }
  };

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>All Products</h2>
        {loading ? <p>Loading...</p> : (
          myProducts.length === 0 ? <p>No products found for your vendor account.</p> : (
            <div className='vendor-products-grid'>
              {myProducts.map(p => (
                <div key={p._id || p.name} className='vendor-product-card'>
                  <div className='vendor-product-image'>
                    <img
                      src={resolveImageSrc(p.image, url)}
                      alt={p.name}
                      onError={(e) => { e.target.onerror = null; e.target.src = assets.logo; }}
                    />
                  </div>
                  <div className='vendor-product-body'>
                    <h4 className='vendor-product-title'>{p.name}</h4>
                    <p className='vendor-product-desc'>{p.description}</p>
                    <div className='vendor-product-meta'>
                      <span className='vendor-product-price'>{p.price ? `${currency}${p.price}` : '—'}</span>
                      <span className='vendor-product-category'>{p.category}</span>
                    </div>
                    <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type='button' className='btn btn-sm btn-outline' onClick={() => navigate(`/vendor/edit/${p._id}`)}>Edit</button>
                      <button type='button' className='btn btn-sm btn-outline' onClick={() => toggleAvailability(p)}>
                        {p.isAvailable !== false ? 'Mark Sold Out' : 'Mark In Stock'}
                      </button>
                      <button type='button' className='btn btn-sm btn-outline' onClick={() => removeProduct(p)}>Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};

export default VendorProducts;

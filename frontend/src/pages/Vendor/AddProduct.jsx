import { useState, useContext } from 'react';
import axios from 'axios';
import { StoreContext } from '../../Context/StoreContext';
import { toast } from 'react-toastify';
import './Vendor.css';

const AddProduct = () => {
  const { url, token, fetchFoodList, menu_list } = useContext(StoreContext);
  const [data, setData] = useState({
    name: '',
    description: '',
    price: 0,
    category: (menu_list && menu_list.length > 0) ? menu_list[0].menu_name : '',
    dietary: 'veg',
    prepTime: 20
  });
  const [file, setFile] = useState(null);

  const onChange = (e) => setData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const form = new FormData();
      form.append('name', data.name);
      form.append('description', data.description);
      form.append('price', data.price);
      form.append('category', data.category);
      form.append('dietary', data.dietary);
      form.append('prepTime', data.prepTime);
      if (file) form.append('image', file);

      const resp = await axios.post(url + '/api/food/add', form, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      });
      if (resp.data.success) {
        toast.success('Product added');
        setData({ name: '', description: '', price: 0, category: (menu_list && menu_list[0]?.menu_name) || '', dietary: 'veg', prepTime: 20 });
        setFile(null);
        try {
          await fetchFoodList();
        } catch (error) {
          console.error('Product was added but the menu could not be refreshed', error);
          toast.error('Product was added, but the menu could not be refreshed');
        }
      } else {
        toast.error(resp.data.message || 'Error');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Network error');
    }
  };

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Add Product</h2>
        <div className='vendor-grid'>
          <div className='vendor-field'>
            <label>Name</label>
            <input name='name' placeholder='Name' value={data.name} onChange={onChange} required />
          </div>
          <div className='vendor-field'>
            <label>Category</label>
            <select name='category' value={data.category} onChange={onChange}>
              <option value=''>Select category</option>
              {menu_list && menu_list.map((m) => (
                <option key={m.menu_name} value={m.menu_name}>{m.menu_name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className='vendor-field'>
          <label>Description</label>
          <textarea name='description' placeholder='Description' value={data.description} onChange={onChange} />
        </div>

        <div className='vendor-grid'>
          <div className='vendor-field'>
            <label>Dietary Type</label>
            <select name='dietary' value={data.dietary} onChange={onChange}>
              <option value='veg'>Veg</option>
              <option value='non-veg'>Non-Veg</option>
              <option value='vegan'>Vegan</option>
            </select>
          </div>
          <div className='vendor-field'>
            <label>Prep Time (minutes)</label>
            <input name='prepTime' value={data.prepTime} onChange={onChange} type='number' min='5' />
          </div>
        </div>

        <div className='vendor-grid'>
          <div className='vendor-field'>
            <label>Price</label>
            <input name='price' placeholder='Price' value={data.price} onChange={onChange} type='number' />
          </div>
          <div className='vendor-field'>
            <label>Image</label>
            <input type='file' accept='image/*' onChange={(e) => setFile(e.target.files[0])} />
          </div>
        </div>

        <div className='vendor-actions'>
          <button type='button' className='vendor-button' onClick={onSubmit}>Add Product</button>
          <button
            type='button'
            className='vendor-secondary'
            onClick={() => { setData({ name: '', description: '', price: 0, category: '', dietary: 'veg', prepTime: 20 }); setFile(null); }}
          >
            Reset
          </button>
        </div>
        <p className='vendor-note'>Use the form above to add products to your restaurant.</p>
      </div>
    </div>
  );
};

export default AddProduct;

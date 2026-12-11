import { useEffect, useState, useContext } from 'react'
import axios from 'axios'
import { useParams, useNavigate } from 'react-router-dom'
import { StoreContext } from '../../Context/StoreContext'
import './Vendor.css'
import { toast } from 'react-toastify'

const EditProduct = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { url, token, fetchFoodList } = useContext(StoreContext)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ name:'', description:'', price:0, category:'' })
  const [file, setFile] = useState(null)

  useEffect(()=>{
    const load = async () => {
      try {
        const resp = await axios.get(url + '/api/food/item/' + id)
        if (resp.data.success) {
          const f = resp.data.data
          setData({ name:f.name || '', description:f.description||'', price:f.price||0, category:f.category||'' })
        }
      } catch (e) { console.error(e) }
      setLoading(false)
    }
    load()
  },[id, url])

  const onSubmit = async (e) => {
    e.preventDefault()
    try {
      const form = new FormData()
      form.append('id', id)
      form.append('name', data.name)
      form.append('description', data.description)
      form.append('price', data.price)
      form.append('category', data.category)
      if (file) form.append('image', file)

  const resp = await axios.post(url + '/api/food/update', form, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } })
      if (resp.data.success) {
        toast.success('Product updated')
        await fetchFoodList()
        navigate('/vendor/products')
      } else {
        toast.error(resp.data.message || 'Error')
      }
    } catch (err) { console.error(err); toast.error('Network error') }
  }

  if (loading) return <div style={{padding:20}}>Loading...</div>

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Edit Product</h2>
        <div className='vendor-grid'>
          <div className='vendor-field'>
            <label>Name</label>
            <input name='name' value={data.name} onChange={(e)=>setData(prev=>({...prev, name:e.target.value}))} />
          </div>
          <div className='vendor-field'>
            <label>Category</label>
            <input name='category' value={data.category} onChange={(e)=>setData(prev=>({...prev, category:e.target.value}))} />
          </div>
        </div>
        <div className='vendor-field'>
          <label>Description</label>
          <textarea value={data.description} onChange={(e)=>setData(prev=>({...prev, description:e.target.value}))} />
        </div>
        <div className='vendor-grid'>
          <div className='vendor-field'>
            <label>Price</label>
            <input type='number' value={data.price} onChange={(e)=>setData(prev=>({...prev, price:e.target.value}))} />
          </div>
          <div className='vendor-field'>
            <label>Image</label>
            <input type='file' onChange={(e)=>setFile(e.target.files[0])} />
          </div>
        </div>
        <div className='vendor-actions'>
          <button className='vendor-button' onClick={onSubmit}>Save</button>
          <button className='vendor-secondary' onClick={()=>navigate('/vendor/products')}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

export default EditProduct

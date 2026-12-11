import { useState, useContext, useEffect } from 'react'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext'
import { toast } from 'react-toastify'
import './Vendor.css'
import { useNavigate } from 'react-router-dom'

const CreateRestaurant = () => {
  const { url, token } = useContext(StoreContext)
  const [data, setData] = useState({ name: '', phone: '', address: '' })
  const [existing, setExisting] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(()=>{
    const load = async ()=>{
      try {
  const resp = await axios.get(url + '/api/vendor/me', { headers: { Authorization: `Bearer ${token}` } })
        if (resp.data.success) setExisting(resp.data.data)
      } catch (err) {
        console.error(err)
      }
    }
    if (token) load()
  },[token, url])

  const onChange = (e) => setData(prev => ({ ...prev, [e.target.name]: e.target.value }))

  const onSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault()
    try {
      setLoading(true)
      if (!token) {
        toast.error('You must be logged in')
        setLoading(false)
        return
      }
  const resp = await axios.post(url + '/api/vendor/create', data, { headers: { Authorization: `Bearer ${token}` } })
      if (resp.data.success) {
        toast.success('Restaurant created')
        // navigate to vendor products so the vendor can add items
        navigate('/vendor/products')
      } else {
        toast.error(resp.data.message || 'Error')
      }
    } catch (error) {
      console.error(error)
      toast.error(error?.response?.data?.message || 'Network error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='vendor-page'>
      <div className='vendor-card'>
        <h2>Create Restaurant</h2>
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
            <label>Address</label>
            <input name='address' placeholder='Address' value={data.address} onChange={onChange} />
          </div>
        </form>
        {existing ? (
          <>
            <p className='vendor-note'>You already have a restaurant: <strong>{existing.name}</strong></p>
            <div className='vendor-actions'>
              <button className='vendor-button' onClick={()=>navigate('/vendor/products')}>Go to my products</button>
            </div>
          </>
        ) : (
          <>
            <div className='vendor-actions'>
              <button type='submit' className='vendor-button' onClick={onSubmit} disabled={!data.name || loading}>
                {loading ? 'Creating…' : 'Create Restaurant'}
              </button>
            </div>
            <p className='vendor-note'>You can create and manage your restaurant from this page.</p>
          </>
        )}
      </div>
    </div>
  )
}

export default CreateRestaurant

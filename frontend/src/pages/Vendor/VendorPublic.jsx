import { useContext } from 'react'
import { useParams, Link } from 'react-router-dom'
import { StoreContext } from '../../Context/StoreContext'
import ReviewsList from '../../components/Reviews/ReviewsList'
import ReviewForm from '../../components/Reviews/ReviewForm'
import './VendorPublic.css'

const VendorPublic = () => {
  const { id } = useParams()
  const { vendorDetails, all_food_list, url, currency } = useContext(StoreContext)
  const vd = vendorDetails && vendorDetails[String(id)]
  if (!vd) return (
    <div className="product-detail">
      <div className="pd-top"><Link to={'/'}>← Back</Link></div>
      <div className="pd-main">
        <div className="pd-left"><div className="pd-image" /></div>
        <div className="pd-info">
          <h2>Restaurant not found</h2>
          <p>We couldn&apos;t find that restaurant.</p>
        </div>
      </div>
    </div>
  )

  const items = (all_food_list || []).filter(i => String(i.vendorId) === String(id))

  return (
    <div className="product-detail">
      <div className="pd-top"><Link to={'/'}>← Back</Link></div>
      <div className="pd-main">
        <div className="pd-left">
          <h2 style={{marginTop:0}}>{vd.name}</h2>
          <div className="muted">{vd.address && (typeof vd.address === 'string' ? vd.address : `${vd.address.line1 || ''} ${vd.address.city || ''}`)}</div>
          <div style={{marginTop:12}}>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vd.name + ' ' + (vd.address && vd.address.city || ''))}`} target="_blank" rel="noreferrer" className='btn btn-outline'>Open in Maps</a>
          </div>
          <div style={{marginTop:18}}>
            <h4>Reviews</h4>
            <ReviewsList entityType={'vendor'} entityId={String(id)} refreshToken={null} />
            <div style={{marginTop:12}}>
              <ReviewForm entityType={'vendor'} entityId={String(id)} onSubmitted={() => {}} />
            </div>
          </div>
        </div>
        <div className="pd-info">
          <h3>Menu</h3>
          <div className="related-grid">
            {items.map(it => (
              <Link key={it._id || it.name} to={`/product/${encodeURIComponent(it._id || it.name)}`} style={{textDecoration:'none', color:'inherit'}}>
                <div className="related-card">
                  <img src={it.image ? (typeof it.image === 'string' && (it.image.startsWith('http')||it.image.startsWith('/')) ? it.image : (url + '/images/' + it.image)) : ''} alt={it.name} />
                  <div className="rname">{it.name}</div>
                  <div className="rprice">{currency}{it.price}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default VendorPublic

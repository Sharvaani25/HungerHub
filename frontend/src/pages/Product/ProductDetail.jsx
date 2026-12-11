import { useContext, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { StoreContext } from '../../Context/StoreContext';
import './ProductDetail.css';
import ReviewsList from '../../components/Reviews/ReviewsList';
import ReviewForm from '../../components/Reviews/ReviewForm';
import MapEmbed from '../../components/Map/MapEmbed';
import { resolveImageSrc } from '../../utils/image';
import { toast } from 'react-toastify';

const ProductDetail = () => {
  const { id } = useParams();
  const {
    all_food_list,
    vendorDetails,
    url,
    currency,
    addToCart,
    cartItems,
    favorites,
    toggleFavorite,
    setItemVariant
  } = useContext(StoreContext);

  const item = (all_food_list || []).find(i => String(i._id || i.name) === String(id));
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  if (!item) {
    return (
      <div className="product-detail">
        <div className="pd-top"><Link to={'/'}>← Back to Home</Link></div>
        <div className="pd-main">
          <div className="pd-left">
            <div className="pd-image" />
          </div>
          <div className="pd-info">
            <h2>Product not found</h2>
            <p>We couldn&apos;t find that product.</p>
          </div>
        </div>
      </div>
    );
  }

  const itemId = item._id || item.name;
  const variants = Array.isArray(item.variants) ? item.variants : [];
  const activeVariant = variants[selectedVariantIdx] || null;
  const finalPrice = Number(item.price || 0) + (activeVariant ? Number(activeVariant.priceDelta || 0) : 0);

  const vd = vendorDetails && vendorDetails[String(item.vendorId)];
  const vendorName = (vd && vd.name) || item.vendorName || 'Partner Kitchen';
  let addressStr = '';
  if (vd && vd.address) {
    if (typeof vd.address === 'string') addressStr = vd.address;
    else addressStr = [vd.address.line1, vd.address.city, vd.address.state, vd.address.postalCode].filter(Boolean).join(', ');
  }

  let mapsUrl = '';
  if (vd && vd.address && vd.address.lat && vd.address.lon) {
    mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(vd.address.lat + ',' + vd.address.lon)}`;
  } else if (addressStr) {
    mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressStr)}`;
  } else {
    mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vendorName)}`;
  }

  const src = resolveImageSrc(item.image, url);
  const related = (all_food_list || [])
    .filter(i => String(i.vendorId) === String(item.vendorId) && String(i._id || i.name) !== String(id))
    .slice(0, 6);
  const isFav = favorites && favorites.includes(String(itemId));

  return (
    <div className="product-detail">
      <div className="pd-top"><Link to={'/'}>← Back</Link></div>
      <div className="pd-main">
        <div className="pd-left">
          <div className="pd-image">
            {src ? <img src={src} alt={item.name} /> : <div style={{ height: 220 }} />}
          </div>
          {(vd && vd.address) ? (
            <MapEmbed lat={vd.address.lat} lon={vd.address.lon} address={addressStr} height={200} />
          ) : null}
        </div>

        <div className="pd-info">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2>{item.name}</h2>
            <button type='button' className='btn btn-outline btn-sm' onClick={() => toggleFavorite(itemId)}>
              {isFav ? '♥ Saved' : '♡ Save'}
            </button>
          </div>
          <p className="muted" style={{ marginTop: 6 }}>{item.description}</p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
            <span className='meta-chip'>{item.dietary || 'veg'}</span>
            <span className='meta-chip'>{item.prepTime || 20} min prep</span>
            {vd && <span className='meta-chip'>{vd.isOpen !== false ? 'Open now' : 'Currently closed'}</span>}
          </div>

          <div className="price">{currency}{finalPrice}</div>

          {variants.length > 0 && (
            <div style={{ margin: '12px 0' }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Choose option</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {variants.map((v, idx) => (
                  <button
                    key={v.name}
                    type='button'
                    className={`btn btn-sm ${selectedVariantIdx === idx ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      setSelectedVariantIdx(idx);
                      setItemVariant(itemId, v);
                    }}
                  >
                    {v.name}{v.priceDelta > 0 ? ` (+${currency}${v.priceDelta})` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '14px 0' }}>
            <button
              type='button'
              className='btn btn-primary'
              disabled={item.isAvailable === false}
              onClick={() => {
                addToCart(itemId, activeVariant);
                toast.success(`${item.name} added to cart`);
              }}
            >
              {item.isAvailable === false ? 'Currently Unavailable' : `Add to Cart${cartItems[itemId] ? ` (${cartItems[itemId]} in cart)` : ''}`}
            </button>
          </div>

          <div className="vendor-card">
            <h4>Restaurant</h4>
            <div className="vendor-name">{vendorName}</div>
            {addressStr ? <div className="muted" style={{ marginTop: 6 }}>{addressStr}</div> : null}
            <div className="vendor-actions">
              <a href={mapsUrl} target="_blank" rel="noreferrer" className='btn btn-outline'>Get directions</a>
              <Link to={`/vendor/${item.vendorId || ''}`} className='btn btn-primary'>View restaurant</Link>
            </div>
          </div>

          {related && related.length > 0 ? (
            <div className="related-section">
              <h4>More from this restaurant</h4>
              <div className="related-grid">
                {related.map(r => (
                  <Link key={r._id || r.name} to={`/product/${encodeURIComponent(r._id || r.name)}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div className="related-card">
                      <img src={resolveImageSrc(r.image, url)} alt={r.name} />
                      <div className="rname">{r.name}</div>
                      <div className="rprice">{currency}{r.price}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="reviews-section">
            <h4>Reviews</h4>
            <div className="reviews-grid">
              <div>
                <ReviewsList entityType={'food'} entityId={String(item._id || item.name)} refreshToken={null} />
              </div>
              <div>
                <ReviewForm entityType={'food'} entityId={String(item._id || item.name)} onSubmitted={() => {}} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;

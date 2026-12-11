import { useContext, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import './FoodItem.css';
import { assets } from '../../assets/assets';
import { StoreContext } from '../../Context/StoreContext';
import { Link } from 'react-router-dom';
import { resolveImageSrc } from '../../utils/image';

const FoodItem = ({
  image,
  name,
  price,
  desc,
  id,
  averageRating = 0,
  ratingCount = 0,
  vendorId,
  vendorName,
  dietary = 'veg',
  prepTime = 20,
  isAvailable = true,
  variants = []
}) => {
  const {
    cartItems,
    addToCart,
    removeFromCart,
    url,
    currency,
    rateFood,
    vendorMap,
    getVendorName,
    favorites,
    toggleFavorite
  } = useContext(StoreContext);

  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [resolvedVendorName, setResolvedVendorName] = useState(vendorName || null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!resolvedVendorName && vendorId && typeof getVendorName === 'function') {
        try {
          const n = await getVendorName(vendorId);
          if (mounted && n) setResolvedVendorName(n);
        } catch (error) {
          console.error('Failed to resolve vendor name', error);
        }
      }
    })();
    return () => { mounted = false; };
  }, [vendorId, resolvedVendorName, getVendorName]);

  const isFav = favorites && favorites.includes(String(id));
  const src = resolveImageSrc(image, url);
  const unavailable = isAvailable === false;

  const stopLink = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <Link to={`/product/${encodeURIComponent(id)}`} className='food-item-link'>
      <div className={`food-item ${unavailable ? 'food-item-unavailable' : ''}`}>
        <div className='food-item-img-container'>
          <img
            className='food-item-image'
            src={src}
            alt={name || 'food'}
            onError={(e) => { e.target.onerror = null; e.target.src = assets.logo; }}
          />
          <button
            type='button'
            className={`fav-heart-btn ${isFav ? 'active' : ''}`}
            aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
            onClick={(e) => { stopLink(e); toggleFavorite(id); }}
          >
            {isFav ? '♥' : '♡'}
          </button>
          <span className={`diet-badge diet-${dietary || 'veg'}`} title={dietary || 'veg'}>
            <span className='diet-dot' />
          </span>
          {unavailable ? (
            <span className='sold-out-pill'>Sold out</span>
          ) : (
            !cartItems[id] ? (
              <img
                className='add'
                onClick={(e) => { stopLink(e); addToCart(id); }}
                src={assets.add_icon_white}
                alt='Add to cart'
              />
            ) : (
              <div className='food-item-counter' onClick={stopLink}>
                <img src={assets.remove_icon_red} onClick={(e) => { stopLink(e); removeFromCart(id); }} alt='Remove' />
                <p>{cartItems[id]}</p>
                <img src={assets.add_icon_green} onClick={(e) => { stopLink(e); addToCart(id); }} alt='Add' />
              </div>
            )
          )}
        </div>

        <div className='food-item-info'>
          <div className='food-item-name-rating'>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <p>{name}</p>
              {resolvedVendorName ? (
                <small className='vendor-name'>From: {resolvedVendorName}</small>
              ) : (vendorId && vendorMap && vendorMap[vendorId] ? (
                <small className='vendor-name'>From: {vendorMap[vendorId]}</small>
              ) : null)}
            </div>
            <div
              className='rating-inline'
              title={averageRating ? `${Number(averageRating).toFixed(1)} (${ratingCount || 0} reviews)` : 'No rating yet'}
            >
              <img src={assets.rating_starts} alt='rating' />
              {averageRating > 0 ? (
                <>
                  <span className='rating-value'>{Number(averageRating).toFixed(1)}</span>
                  <span className='rating-count'>{ratingCount ? `(${ratingCount})` : ''}</span>
                </>
              ) : (
                <span className='rating-value muted'>—</span>
              )}
            </div>
          </div>

          <p className='food-item-desc'>{desc}</p>

          <div className='food-item-meta-row'>
            <p className='food-item-price'>{currency}{price}</p>
            <div className='food-meta-badges'>
              <span className='meta-chip'>{prepTime || 20} min</span>
              {variants && variants.length > 0 && <span className='meta-chip'>{variants.length} options</span>}
            </div>
          </div>

          <div className='food-item-rate' onClick={stopLink}>
            <div className='rate-stars'>
              {[1, 2, 3, 4, 5].map((s) => {
                const filled = hoverRating ? s <= hoverRating : s <= userRating;
                return (
                  <button
                    key={s}
                    type='button'
                    className={filled ? 'star picked' : 'star'}
                    onMouseEnter={() => setHoverRating(s)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={async (e) => {
                      stopLink(e);
                      setUserRating(s);
                      try {
                        await rateFood(id, s);
                      } catch (error) {
                        console.error('Failed to submit food rating', error);
                        setUserRating(0);
                      }
                    }}
                    aria-label={`Rate ${s} star${s > 1 ? 's' : ''}`}
                  >
                    {filled ? '★' : '☆'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

FoodItem.propTypes = {
  image: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  name: PropTypes.string,
  price: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  desc: PropTypes.string,
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  averageRating: PropTypes.number,
  ratingCount: PropTypes.number,
  vendorId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  vendorName: PropTypes.string,
  dietary: PropTypes.string,
  prepTime: PropTypes.number,
  isAvailable: PropTypes.bool,
  variants: PropTypes.arrayOf(PropTypes.object)
};

export default FoodItem;

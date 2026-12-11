import { useContext, useMemo, useState } from 'react';
import './Cart.css';
import { StoreContext } from '../../Context/StoreContext';
import { useNavigate } from 'react-router-dom';
import { resolveImageSrc } from '../../utils/image';
import { toast } from 'react-toastify';

const Cart = () => {
  const {
    cartItems,
    cartVariants,
    all_food_list,
    addToCart,
    removeFromCart,
    getPricingBreakdown,
    appliedPromo,
    applyPromoCode,
    clearPromoCode,
    url,
    currency
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const [promoInput, setPromoInput] = useState(appliedPromo ? appliedPromo.code : '');
  const [promoLoading, setPromoLoading] = useState(false);

  const itemsInCart = useMemo(() => {
    return (all_food_list || []).filter((item) => {
      const id = item._id || item.name;
      return cartItems[id] > 0;
    });
  }, [all_food_list, cartItems]);

  const distinctVendors = useMemo(() => {
    const ids = new Set(itemsInCart.map(it => it.vendorId).filter(Boolean).map(String));
    return ids.size;
  }, [itemsInCart]);

  const pricing = getPricingBreakdown();

  const handleApplyPromo = async (codeOverride = null) => {
    const code = (codeOverride || promoInput || '').trim();
    if (!code) return toast.info('Enter a promo code');
    try {
      setPromoLoading(true);
      const res = await applyPromoCode(code);
      if (res && res.success) {
        setPromoInput(res.data.code);
        toast.success(`Applied ${res.data.code}: -${currency}${res.data.discount}`);
      } else {
        toast.error((res && res.message) || 'Invalid promo code');
      }
    } catch (e) {
      toast.error('Could not validate promo code');
    } finally {
      setPromoLoading(false);
    }
  };

  if (itemsInCart.length === 0) {
    return (
      <div className='cart'>
        <div className='cart-empty-card'>
          <h2>Your cart is empty</h2>
          <p>Explore restaurants and add some delicious dishes to get started.</p>
          <button type='button' className='btn btn-primary' onClick={() => navigate('/')}>Browse Menu</button>
        </div>
      </div>
    );
  }

  return (
    <div className='cart'>
      {distinctVendors > 1 && (
        <div className='cart-multivendor-banner'>
          Your cart includes items from {distinctVendors} restaurants. Preparation and delivery times may vary.
        </div>
      )}

      <div className="cart-items">
        <div className="cart-items-title">
          <p>Items</p> <p>Title</p> <p>Price</p> <p>Quantity</p> <p>Total</p> <p>Remove</p>
        </div>
        <br />
        <hr />
        {itemsInCart.map((item) => {
          const id = item._id || item.name;
          const variant = cartVariants[id];
          const unitPrice = Number(item.price || 0) + (variant ? Number(variant.priceDelta || 0) : 0);
          return (
            <div key={id}>
              <div className="cart-items-title cart-items-item">
                <img src={resolveImageSrc(item.image, url)} alt={item.name} />
                <div>
                  <p>{item.name}</p>
                  {variant && <small className='cart-variant-label'>{variant.name}</small>}
                </div>
                <p>{currency}{unitPrice}</p>
                <div className='cart-qty-controls'>
                  <button type='button' className='qty-btn' onClick={() => removeFromCart(id)} aria-label='Decrease quantity'>-</button>
                  <span>{cartItems[id]}</span>
                  <button type='button' className='qty-btn' onClick={() => addToCart(id)} aria-label='Increase quantity'>+</button>
                </div>
                <p>{currency}{unitPrice * cartItems[id]}</p>
                <p className='cart-items-remove-icon' onClick={() => removeFromCart(id)}>x</p>
              </div>
              <hr />
            </div>
          );
        })}
      </div>

      <div className="cart-bottom">
        <div className="cart-total">
          <h2>Cart Totals</h2>
          <div>
            <div className="cart-total-details"><p>Subtotal</p><p>{currency}{pricing.subtotal}</p></div>
            {pricing.discount > 0 && (
              <>
                <hr />
                <div className="cart-total-details cart-discount-row">
                  <p>Promo ({appliedPromo?.code})</p>
                  <p>-{currency}{pricing.discount}</p>
                </div>
              </>
            )}
            <hr />
            <div className="cart-total-details"><p>GST / Tax (5%)</p><p>{currency}{pricing.tax}</p></div>
            <hr />
            <div className="cart-total-details"><p>Delivery Fee</p><p>{currency}{pricing.delivery}</p></div>
            <hr />
            <div className="cart-total-details"><b>Total</b><b>{currency}{pricing.total}</b></div>
          </div>
          <button type='button' onClick={() => navigate('/order')}>PROCEED TO CHECKOUT</button>
        </div>

        <div className="cart-promocode">
          <div>
            <p>If you have a promo code, enter it here</p>
            <div className='cart-promocode-input'>
              <input
                type="text"
                id='cart-promo-input'
                name='promoCode'
                placeholder='Promo code (e.g. WELCOME10)'
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
              />
              {appliedPromo ? (
                <button type='button' onClick={() => { clearPromoCode(); setPromoInput(''); }}>Clear</button>
              ) : (
                <button type='button' disabled={promoLoading} onClick={() => handleApplyPromo()}>{promoLoading ? 'Checking...' : 'Submit'}</button>
              )}
            </div>
            <div className='promo-suggestions'>
              <span>Try:</span>
              {['WELCOME10', 'HUNGER50', 'SAVE20'].map((code) => (
                <button
                  key={code}
                  type='button'
                  className='promo-chip'
                  onClick={() => { setPromoInput(code); handleApplyPromo(code); }}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;

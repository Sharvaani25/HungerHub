import { useContext, useEffect, useState } from 'react';
import './PlaceOrder.css';
import { StoreContext } from '../../Context/StoreContext';
import { assets } from '../../assets/assets';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';

const PlaceOrder = () => {
  const [payment, setPayment] = useState("cod");
  const [notes, setNotes] = useState("");
  const [saveForNext, setSaveForNext] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [data, setData] = useState({
    label: "Home",
    firstName: "",
    lastName: "",
    email: "",
    street: "",
    city: "",
    state: "",
    zipcode: "",
    country: "India",
    phone: ""
  });

  const {
    getTotalCartAmount,
    getPricingBreakdown,
    appliedPromo,
    clearPromoCode,
    savedAddresses,
    saveAddress,
    token,
    all_food_list,
    cartItems,
    cartVariants,
    url,
    setCartItems,
    currency
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const pricing = getPricingBreakdown();

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData(prev => ({ ...prev, [name]: value }));
  };

  const applySavedAddress = (addr) => {
    setData({
      label: addr.label || 'Home',
      firstName: addr.firstName || '',
      lastName: addr.lastName || '',
      email: addr.email || '',
      street: addr.street || '',
      city: addr.city || '',
      state: addr.state || '',
      zipcode: addr.zipcode || '',
      country: addr.country || 'India',
      phone: addr.phone || ''
    });
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      const orderItems = [];
      (all_food_list || []).forEach((item) => {
        const id = item._id || item.name;
        if (cartItems[id] > 0) {
          const variant = cartVariants[id] || null;
          orderItems.push({
            ...item,
            quantity: cartItems[id],
            vendorId: item.vendorId || null,
            variantName: variant ? variant.name : null,
            variantPriceDelta: variant ? Number(variant.priceDelta || 0) : 0
          });
        }
      });

      if (saveForNext && token && data.street && data.city && data.phone) {
        saveAddress(data).catch(() => {});
      }

      const orderData = {
        address: data,
        items: orderItems,
        amount: pricing.total,
        promoCode: appliedPromo ? appliedPromo.code : null,
        notes
      };

      if (payment === "stripe") {
        const response = await axios.post(url + "/api/order/place", orderData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data.success && response.data.session_url) {
          clearPromoCode();
          window.location.replace(response.data.session_url);
        } else {
          toast.error((response.data && response.data.message) || "Stripe checkout unavailable");
        }
      } else {
        const response = await axios.post(url + "/api/order/placecod", orderData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.data.success) {
          clearPromoCode();
          setCartItems({});
          toast.success(response.data.message || "Order placed");
          navigate("/myorders");
        } else {
          toast.error((response.data && response.data.message) || "Something went wrong");
        }
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Could not place order";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!token) {
      toast.error("Please sign in to place an order");
      navigate('/cart');
    } else if (getTotalCartAmount() === 0) {
      navigate('/cart');
    }
  }, [token, getTotalCartAmount, navigate]);

  return (
    <form onSubmit={placeOrder} className='place-order'>
      <div className="place-order-left">
        <p className='title'>Delivery Information</p>

        {savedAddresses && savedAddresses.length > 0 && (
          <div className='saved-addresses-bar'>
            <span>Saved addresses:</span>
            <div className='saved-address-chips'>
              {savedAddresses.map((addr) => (
                <button
                  key={addr._id || `${addr.street}-${addr.phone}`}
                  type='button'
                  className='btn btn-sm btn-outline'
                  onClick={() => applySavedAddress(addr)}
                >
                  {addr.label || 'Address'}: {addr.street}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="multi-field">
          <input id='order-firstName' type="text" name='firstName' onChange={onChangeHandler} value={data.firstName} placeholder='First name' required />
          <input id='order-lastName' type="text" name='lastName' onChange={onChangeHandler} value={data.lastName} placeholder='Last name' required />
        </div>
        <input id='order-email' type="email" name='email' onChange={onChangeHandler} value={data.email} placeholder='Email address' required />
        <input id='order-street' type="text" name='street' onChange={onChangeHandler} value={data.street} placeholder='Street address' required />
        <div className="multi-field">
          <input id='order-city' type="text" name='city' onChange={onChangeHandler} value={data.city} placeholder='City' required />
          <input id='order-state' type="text" name='state' onChange={onChangeHandler} value={data.state} placeholder='State' required />
        </div>
        <div className="multi-field">
          <input id='order-zipcode' type="text" name='zipcode' onChange={onChangeHandler} value={data.zipcode} placeholder='Zip code' required />
          <input id='order-country' type="text" name='country' onChange={onChangeHandler} value={data.country} placeholder='Country' required />
        </div>
        <input id='order-phone' type="text" name='phone' onChange={onChangeHandler} value={data.phone} placeholder='Phone' required />
        <textarea
          id='order-notes'
          name='notes'
          rows={2}
          className='order-notes-input'
          placeholder='Delivery or cooking instructions (optional)'
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <label className='save-address-check'>
          <input
            id='order-save-address'
            name='saveForNext'
            type='checkbox'
            checked={saveForNext}
            onChange={(e) => setSaveForNext(e.target.checked)}
          />
          <span>Save this address to my account</span>
        </label>
      </div>

      <div className="place-order-right">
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
        </div>

        <div className="payment">
          <h2>Payment Method</h2>
          <div onClick={() => setPayment("cod")} className="payment-option">
            <img src={payment === "cod" ? assets.checked : assets.un_checked} alt="" />
            <p>COD ( Cash on delivery )</p>
          </div>
          <div onClick={() => setPayment("stripe")} className="payment-option">
            <img src={payment === "stripe" ? assets.checked : assets.un_checked} alt="" />
            <p>Stripe ( Credit / Debit )</p>
          </div>
        </div>
        <button className='place-order-submit' type='submit' disabled={submitting}>
          {submitting ? 'Processing...' : (payment === "cod" ? "Place Order" : "Proceed To Payment")}
        </button>
      </div>
    </form>
  );
};

export default PlaceOrder;

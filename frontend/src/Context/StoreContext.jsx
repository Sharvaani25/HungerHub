import { createContext, useCallback, useEffect, useState } from "react";
import PropTypes from 'prop-types';
import { io } from 'socket.io-client';
import { menu_list, food_list as static_food_list } from "../assets/assets";
import axios from "axios";
import { toast } from 'react-toastify';

export const StoreContext = createContext(null);

const StoreContextProvider = (props) => {
    const [url, setUrl] = useState(import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000');
    const [food_list, setFoodList] = useState([]);
    const [all_food_list, setAllFoodList] = useState([]);
    const [foodsLoading, setFoodsLoading] = useState(true);
    const [vendorMap, setVendorMap] = useState({});
    const [vendorDetails, setVendorDetails] = useState({});
    const [cartItems, setCartItems] = useState({});
    const [cartVariants, setCartVariants] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('cartVariants') || '{}');
        } catch {
            return {};
        }
    });
    const [appliedPromo, setAppliedPromo] = useState(null);
    const [favorites, setFavorites] = useState([]);
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [token, setToken] = useState("");
    const [role, setRole] = useState('user');
    const [myVendor, setMyVendor] = useState(null);
    const [viewMode, setViewMode] = useState(localStorage.getItem('viewMode') || 'auto');
    const [initializing, setInitializing] = useState(true);
    const [authFlash, setAuthFlash] = useState(null);
    const [lastOrderUpdate, setLastOrderUpdate] = useState(null);
    const [authAnim, setAuthAnim] = useState(null);
    const [socket, setSocket] = useState(null);

    const currency = "₹";
    const deliveryCharge = 50;
    const taxRate = 0.05;

    useEffect(() => {
        try {
            localStorage.setItem('cartVariants', JSON.stringify(cartVariants));
        } catch (error) {
            console.warn('Failed to persist cart variants', error);
        }
    }, [cartVariants]);

    const flashAuth = (type, message, duration = 2500) => {
        try {
            setAuthFlash({ type, message });
            setTimeout(() => setAuthFlash(null), duration);
        } catch (e) {
            console.warn('flashAuth failed', e);
        }
    }

    const triggerAuthAnim = (type, duration = 900) => {
        try {
            setAuthAnim({ type, active: true });
            setTimeout(() => setAuthAnim(null), duration);
        } catch (e) { console.warn('triggerAuthAnim failed', e); }
    }

    const setItemVariant = (itemId, variant) => {
        setCartVariants(prev => {
            if (!variant) {
                const next = { ...prev };
                delete next[itemId];
                return next;
            }
            return { ...prev, [itemId]: variant };
        });
    };

    const addToCart = async (itemId, variant = null) => {
        if (variant) {
            setItemVariant(itemId, variant);
        }
        setCartItems((prev) => ({
            ...prev,
            [itemId]: (prev[itemId] || 0) + 1
        }));
        if (token) {
            try {
                await axios.post(url + "/api/cart/add", { itemId }, { headers: { Authorization: `Bearer ${token}` } });
            } catch (e) {
                console.warn('addToCart sync failed', e);
            }
        }
    };

    const removeFromCart = async (itemId) => {
        setCartItems((prev) => {
            const nextQty = Math.max(0, (prev[itemId] || 0) - 1);
            const next = { ...prev, [itemId]: nextQty };
            if (nextQty === 0) delete next[itemId];
            return next;
        });
        if (token) {
            try {
                await axios.post(url + "/api/cart/remove", { itemId }, { headers: { Authorization: `Bearer ${token}` } });
            } catch (e) {
                console.warn('removeFromCart sync failed', e);
            }
        }
    };

    const getTotalCartAmount = () => {
        let totalAmount = 0;
        const catalog = (all_food_list && all_food_list.length > 0) ? all_food_list : food_list;
        for (const itemId in cartItems) {
            if (cartItems[itemId] > 0) {
                const itemInfo = catalog.find((product) => String(product._id || product.name) === String(itemId));
                if (itemInfo) {
                    const variant = cartVariants[itemId];
                    const delta = variant ? Number(variant.priceDelta || 0) : 0;
                    totalAmount += (Number(itemInfo.price || 0) + delta) * cartItems[itemId];
                }
            }
        }
        return totalAmount;
    };

    const getPricingBreakdown = () => {
        const subtotal = getTotalCartAmount();
        let discount = 0;
        if (appliedPromo && subtotal > 0) {
            if (subtotal >= (appliedPromo.minOrder || 0)) {
                discount = Number(appliedPromo.discount || 0);
                if (appliedPromo.discountType === 'percent') {
                    discount = Math.round((subtotal * appliedPromo.discountValue) / 100);
                    if (appliedPromo.maxDiscount != null) discount = Math.min(discount, appliedPromo.maxDiscount);
                } else if (appliedPromo.discountType === 'flat') {
                    discount = Math.min(subtotal, appliedPromo.discountValue);
                }
            }
        }
        const discounted = Math.max(0, subtotal - discount);
        const tax = subtotal > 0 ? Math.round(discounted * taxRate) : 0;
        const delivery = subtotal > 0 ? deliveryCharge : 0;
        const total = discounted + tax + delivery;
        return { subtotal, discount, tax, delivery, total };
    };

    const applyPromoCode = async (code) => {
        const subtotal = getTotalCartAmount();
        const resp = await axios.post(url + "/api/order/coupon/validate", { code, subtotal });
        if (resp.data && resp.data.success) {
            setAppliedPromo(resp.data.data);
            return resp.data;
        }
        return resp.data;
    };

    const clearPromoCode = () => setAppliedPromo(null);

    const fetchFavorites = useCallback(async (tk = token) => {
        const authTk = tk || token || localStorage.getItem('token');
        if (!authTk) return setFavorites([]);
        try {
            const resp = await axios.get(url + '/api/user/favorites', { headers: { Authorization: `Bearer ${authTk}` } });
            if (resp.data && resp.data.success) {
                setFavorites((resp.data.data || []).map(String));
            }
        } catch (e) {
            console.warn('fetchFavorites failed', e);
        }
    }, [token, url]);

    const toggleFavorite = async (foodId) => {
        if (!token) {
            window.dispatchEvent(new Event('auth:require'));
            toast.info('Please sign in to save favorites');
            return;
        }
        const idStr = String(foodId);
        setFavorites(prev => prev.includes(idStr) ? prev.filter(id => id !== idStr) : [...prev, idStr]);
        try {
            const resp = await axios.post(url + '/api/user/favorites/toggle', { foodId: idStr }, { headers: { Authorization: `Bearer ${token}` } });
            if (resp.data && resp.data.success) {
                setFavorites((resp.data.data || []).map(String));
            }
        } catch (e) {
            console.warn('toggleFavorite failed', e);
        }
    };

    const fetchAddresses = useCallback(async (tk = token) => {
        const authTk = tk || token || localStorage.getItem('token');
        if (!authTk) return setSavedAddresses([]);
        try {
            const resp = await axios.get(url + '/api/user/addresses', { headers: { Authorization: `Bearer ${authTk}` } });
            if (resp.data && resp.data.success) {
                setSavedAddresses(resp.data.data || []);
            }
        } catch (e) {
            console.warn('fetchAddresses failed', e);
        }
    }, [token, url]);

    const saveAddress = async (addr) => {
        if (!token) return null;
        const resp = await axios.post(url + '/api/user/addresses', addr, { headers: { Authorization: `Bearer ${token}` } });
        if (resp.data && resp.data.success) {
            setSavedAddresses(resp.data.data || []);
        }
        return resp.data;
    };

    const deleteAddress = async (addressId) => {
        if (!token) return null;
        const resp = await axios.delete(url + `/api/user/addresses/${addressId}`, { headers: { Authorization: `Bearer ${token}` } });
        if (resp.data && resp.data.success) {
            setSavedAddresses(resp.data.data || []);
        }
        return resp.data;
    };

    const fetchFoodList = useCallback(async () => {
        setFoodsLoading(true);
        try {
            const response = await axios.get(url + "/api/food/list");
            const dbFoods = response.data.data || [];
            setFoodList(dbFoods);

            const merged = [...dbFoods];
            static_food_list.forEach(s => {
                const exists = dbFoods.some(d => (d.name && s.name && d.name.toLowerCase() === s.name.toLowerCase()) || (d.image && s.image && d.image === s.image));
                if (!exists) {
                    merged.push(s);
                }
            });

            const tryVendorList = async (backends) => {
                let lastError;
                for (const b of backends) {
                    try {
                        const vResp = await axios.get(b + '/api/vendor/list');
                        if (vResp && vResp.data && vResp.data.success && Array.isArray(vResp.data.data)) {
                            const idMap = {};
                            const ownerMap = {};
                            const detailsMap = {};
                            vResp.data.data.forEach(v => {
                                if (v && v._id) idMap[String(v._id)] = v.name;
                                if (v && v.ownerId) ownerMap[String(v.ownerId)] = v.name;
                                if (v && v._id) detailsMap[String(v._id)] = v;
                                if (v && v.ownerId) detailsMap[String(v.ownerId)] = v;
                            });
                            setVendorMap(idMap);
                            setVendorDetails(detailsMap);
                            if (b !== url) setUrl(b);
                            return { idMap, ownerMap, detailsMap };
                        }
                    } catch (error) {
                        lastError = error;
                    }
                }
                setVendorMap({});
                setVendorDetails({});
                if (lastError) console.warn('Failed to fetch vendor list from configured backends', lastError);
                return { idMap: {}, ownerMap: {}, detailsMap: {} };
            }

            const vendorMapResult = await tryVendorList([url, 'http://localhost:4001', 'http://localhost:4000', 'http://localhost:4100']);
            const idMap = (vendorMapResult && vendorMapResult.idMap) || {};
            const ownerMap = (vendorMapResult && vendorMapResult.ownerMap) || {};

            const enriched = merged.map(it => {
                const vid = it.vendorId ? String(it.vendorId) : null;
                const resolvedName = vid ? (idMap[vid] || ownerMap[vid]) : (it.vendorName || null);
                return { ...it, vendorName: resolvedName };
            });

            if (enriched.length === 0 && static_food_list && static_food_list.length > 0) {
                setAllFoodList(static_food_list);
            } else {
                setAllFoodList(enriched);
            }
        } catch (error) {
            console.error('Failed to fetch food list:', error);
            setFoodList([]);
            setAllFoodList(static_food_list || []);
        } finally {
            setFoodsLoading(false);
        }
    }, [url]);

    const fetchMyVendor = useCallback(async (tk) => {
        try {
            const theToken = tk || token || localStorage.getItem('token');
            if (!theToken) return setMyVendor(null);
            try {
                const profileResp = await axios.get(url + '/api/user/me', { headers: { Authorization: `Bearer ${theToken}` } });
                if (profileResp && profileResp.data && profileResp.data.success && profileResp.data.data) {
                    const serverRole = profileResp.data.data.role;
                    if (serverRole) {
                        setRole(serverRole);
                        try { localStorage.setItem('role', serverRole); } catch (error) { console.warn('Failed to persist user role', error); }
                    }
                    setFavorites((profileResp.data.data.favorites || []).map(String));
                    setSavedAddresses(profileResp.data.data.savedAddresses || []);
                }
            } catch (error) {
                console.warn('Failed to fetch user profile', error);
            }

            const resp = await axios.get(url + '/api/vendor/me', { headers: { Authorization: `Bearer ${theToken}` } });
            if (resp.data && resp.data.success) setMyVendor(resp.data.data);
        } catch (error) {
            console.error('Failed to fetch my vendor:', error);
            setMyVendor(null);
        }
    }, [token, url]);

    const getVendorName = async (vendorId) => {
        if (!vendorId) return null;
        if (vendorMap && vendorMap[vendorId]) return vendorMap[vendorId];
        try {
            const vResp = await axios.get(url + '/api/vendor/list');
            if (vResp && vResp.data && vResp.data.success && Array.isArray(vResp.data.data)) {
                const idMap = {};
                const ownerMap = {};
                vResp.data.data.forEach(v => {
                    if (v && v._id) idMap[String(v._id)] = v.name;
                    if (v && v.ownerId) ownerMap[String(v.ownerId)] = v.name;
                });
                setVendorMap(idMap);
                return idMap[String(vendorId)] || ownerMap[String(vendorId)] || null;
            }
        } catch (error) {
            console.warn('Failed to fetch vendor list', error);
        }
        return null;
    };

    useEffect(() => {
        try { localStorage.setItem('viewMode', viewMode); } catch (error) { console.warn('Failed to persist view mode', error); }
    }, [viewMode]);

    const rateFood = async (id, rating) => {
        if (!token) {
            window.dispatchEvent(new Event('auth:require'));
            toast.info('Sign in to rate dishes');
            return null;
        }
        try {
            const response = await axios.post(url + "/api/food/rate", { id, rating }, { headers: { Authorization: `Bearer ${token}` } });
            await fetchFoodList();
            return response.data;
        } catch (error) {
            console.error('Failed to submit rating', error);
            throw error;
        }
    };

    const loadCartData = useCallback(async (tk) => {
        let theToken = '';
        if (!tk) theToken = token;
        else if (typeof tk === 'string') theToken = tk;
        else if (tk && tk.token) theToken = tk.token;
        else if (tk && tk.Authorization) theToken = tk.Authorization;
        const headers = theToken ? { Authorization: `Bearer ${theToken}` } : {};
        try {
            const response = await axios.post(url + "/api/cart/get", {}, { headers });
            setCartItems(response.data.cartData || {});
        } catch (e) {
            console.warn('loadCartData failed', e);
            setCartItems({});
        }
    }, [token, url]);

    useEffect(() => {
        async function loadData() {
            await fetchFoodList();
            const storedToken = localStorage.getItem('token');
            const allowAutoRestore = import.meta.env.VITE_AUTO_RESTORE_TOKEN === 'false' ? false : true;
            if (storedToken && allowAutoRestore) {
                try {
                    const profileResp = await axios.get(url + '/api/user/me', { headers: { Authorization: `Bearer ${storedToken}` } });
                    if (profileResp && profileResp.data && profileResp.data.success && profileResp.data.data) {
                        const serverRole = profileResp.data.data.role;
                        if (serverRole) {
                            setRole(serverRole);
                            try { localStorage.setItem('role', serverRole); } catch (error) { console.warn('Failed to persist user role', error); }
                        }
                        setFavorites((profileResp.data.data.favorites || []).map(String));
                        setSavedAddresses(profileResp.data.data.savedAddresses || []);
                        setToken(storedToken);
                        await loadCartData({ token: storedToken });
                        await fetchMyVendor(storedToken);
                    } else {
                        try { localStorage.removeItem('token'); localStorage.removeItem('role'); } catch (error) { console.warn('Failed to clear invalid session', error); }
                        setToken('');
                        setRole('user');
                    }
                } catch (e) {
                    const status = e && e.response && e.response.status;
                    if (status === 401 || status === 403) {
                        try { localStorage.removeItem('token'); localStorage.removeItem('role'); } catch (storageError) { console.warn('Failed to clear invalid session', storageError); }
                        setToken('');
                        setRole('user');
                    } else {
                        setToken(storedToken);
                    }
                }
            }
            setInitializing(false);
            try {
                const theToken = localStorage.getItem('token') || '';
                const s = io(url, { auth: { token: theToken } });
                s.on('connect', () => console.log('socket connected', s.id));
                s.on('order:update', (payload) => {
                    setLastOrderUpdate(payload);
                });
                setSocket(s);
            } catch (e) { console.warn('socket connect failed', e); }
        }
        loadData();
        // This is a one-time bootstrap: it restores the persisted session and starts the socket.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (token) {
            fetchMyVendor(token).catch(() => {});
            fetchFavorites(token).catch(() => {});
            fetchAddresses(token).catch(() => {});
        } else {
            setMyVendor(null);
            setFavorites([]);
            setSavedAddresses([]);
        }
    }, [token, fetchMyVendor, fetchFavorites, fetchAddresses]);

    const contextValue = {
        url,
        food_list,
        all_food_list,
        foodsLoading,
        fetchFoodList,
        menu_list,
        vendorDetails,
        vendorMap,
        rateFood,
        cartItems,
        cartVariants,
        setItemVariant,
        addToCart,
        removeFromCart,
        getTotalCartAmount,
        getPricingBreakdown,
        appliedPromo,
        applyPromoCode,
        clearPromoCode,
        favorites,
        toggleFavorite,
        savedAddresses,
        saveAddress,
        deleteAddress,
        fetchAddresses,
        token,
        role,
        viewMode,
        setViewMode,
        setToken,
        setRole,
        loadCartData,
        setCartItems,
        myVendor,
        getVendorName,
        setMyVendor,
        fetchMyVendor,
        lastOrderUpdate,
        socket,
        currency,
        deliveryCharge,
        taxRate,
        initializing,
        authFlash,
        flashAuth,
        authAnim,
        triggerAuthAnim
    };

    return (
        <StoreContext.Provider value={contextValue}>
            {props.children}
        </StoreContext.Provider>
    );
};

StoreContextProvider.propTypes = {
    children: PropTypes.node.isRequired
};

export default StoreContextProvider;

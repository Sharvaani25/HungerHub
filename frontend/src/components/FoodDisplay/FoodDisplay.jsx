import { useContext, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import './FoodDisplay.css';
import FoodItem from '../FoodItem/FoodItem';
import { StoreContext } from '../../Context/StoreContext';

const DIETARY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'veg', label: 'Veg' },
  { key: 'non-veg', label: 'Non-Veg' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'favorites', label: 'Favorites' }
];

const FoodDisplay = ({ category, searchQuery = '', locationQuery = '' }) => {
  const { all_food_list, vendorDetails, foodsLoading, favorites } = useContext(StoreContext);
  const [dietaryFilter, setDietaryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recommended');
  const [localQuery, setLocalQuery] = useState('');

  const effectiveQuery = (searchQuery || localQuery || '').trim().toLowerCase();
  const lq = (locationQuery || '').trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = (all_food_list || []).filter((item) => {
      if (!item) return false;
      const matchesCategory = category === 'All' || item.category === category;
      if (!matchesCategory) return false;

      if (dietaryFilter === 'favorites') {
        const fid = String(item._id || item.name);
        if (!favorites.includes(fid)) return false;
      } else if (dietaryFilter !== 'all') {
        const itemDiet = item.dietary || 'veg';
        if (itemDiet !== dietaryFilter) return false;
      }

      if (effectiveQuery) {
        const nameMatch = item.name && item.name.toLowerCase().includes(effectiveQuery);
        const descMatch = item.description && item.description.toLowerCase().includes(effectiveQuery);
        const vendorMatch = (item.vendorName || item.vendor) && String(item.vendorName || item.vendor).toLowerCase().includes(effectiveQuery);
        if (!nameMatch && !descMatch && !vendorMatch) return false;
      }

      if (lq) {
        const vd = vendorDetails && vendorDetails[String(item.vendorId)];
        if (!vd) return false;
        const addrMatch = vd.address && Object.keys(vd.address).length > 0 && JSON.stringify(vd.address).toLowerCase().includes(lq);
        const vendorNameMatch = (vd.name || '').toLowerCase().includes(lq);
        if (!addrMatch && !vendorNameMatch) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    else if (sortBy === 'price-desc') sorted.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    else if (sortBy === 'rating') sorted.sort((a, b) => Number(b.averageRating || 0) - Number(a.averageRating || 0));
    else if (sortBy === 'fastest') sorted.sort((a, b) => Number(a.prepTime || 20) - Number(b.prepTime || 20));
    return sorted;
  }, [all_food_list, category, dietaryFilter, effectiveQuery, lq, vendorDetails, sortBy, favorites]);

  return (
    <div className='food-display' id='food-display'>
      <div className='food-display-header'>
        <h2>Top dishes near you</h2>
        <div className='food-controls'>
          <input
            type='search'
            id='food-filter-search'
            name='foodFilterSearch'
            className='food-filter-input'
            placeholder='Filter dishes or restaurants...'
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            aria-label='Filter dishes'
          />
          <select
            id='food-sort-select'
            name='foodSort'
            className='food-sort-select'
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label='Sort dishes'
          >
            <option value='recommended'>Recommended</option>
            <option value='rating'>Top Rated</option>
            <option value='price-asc'>Price: Low to High</option>
            <option value='price-desc'>Price: High to Low</option>
            <option value='fastest'>Fastest Prep</option>
          </select>
        </div>
      </div>

      <div className='food-filter-pills' role='tablist' aria-label='Dietary filters'>
        {DIETARY_FILTERS.map((f) => (
          <button
            key={f.key}
            type='button'
            className={`filter-pill ${dietaryFilter === f.key ? 'active' : ''}`}
            onClick={() => setDietaryFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {foodsLoading ? (
        <div className='food-display-list'>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className='food-skeleton-card'>
              <div className='skeleton food-skeleton-img' />
              <div className='food-skeleton-body'>
                <div className='skeleton text' style={{ width: '68%', marginBottom: 10 }} />
                <div className='skeleton line' style={{ width: '92%' }} />
                <div className='skeleton line' style={{ width: '45%', marginTop: 12 }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className='food-display-list'>
          {filteredItems.length > 0 ? filteredItems.map((item) => (
            <FoodItem
              key={item._id || item.name}
              image={item.image}
              name={item.name}
              desc={item.description}
              price={item.price}
              id={item._id || item.name}
              averageRating={item.averageRating}
              ratingCount={item.ratingCount}
              vendorId={item.vendorId}
              vendorName={item.vendorName}
              dietary={item.dietary}
              prepTime={item.prepTime}
              isAvailable={item.isAvailable}
              variants={item.variants}
            />
          )) : (
            <div className='food-empty-state'>
              <p>No dishes match your current filters.</p>
              <button
                type='button'
                className='btn btn-outline btn-sm'
                onClick={() => { setDietaryFilter('all'); setLocalQuery(''); setSortBy('recommended'); }}
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

FoodDisplay.propTypes = {
  category: PropTypes.string.isRequired,
  searchQuery: PropTypes.string,
  locationQuery: PropTypes.string
};

export default FoodDisplay;

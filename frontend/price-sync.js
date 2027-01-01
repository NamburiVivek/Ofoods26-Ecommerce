// price-sync.js — fetches live products, pricing, and store settings
// from the Admin-managed database and syncs them to storefront pages.

const OF_API_BASE = (typeof location !== 'undefined' && location.protocol === 'file:')
  ? 'https://ofoods26-ecommerce.vercel.app'
  : '';

const OF_PRICE_API = OF_API_BASE + '/api/products';
const OF_SETTINGS_API = OF_API_BASE + '/api/settings';

window.OFLivePrices = null;   // {id: {...}}
window.OFLiveProducts = null; // [...]
window.OFLiveSettings = null; // {stores, delivery, announcement}

async function loadLivePrices() {
  try {
    const r = await fetch(OF_PRICE_API);
    const d = await r.json();
    if (d.success) {
      window.OFLivePrices = d.products || {};
      window.OFLiveProducts = d.list || Object.values(window.OFLivePrices);
    }
  } catch (e) {
    console.warn('Live prices unavailable, using fallback prices:', e);
  }
  return window.OFLivePrices;
}

async function loadLiveSettings() {
  try {
    const r = await fetch(OF_SETTINGS_API);
    const d = await r.json();
    if (d.success && d.settings) {
      window.OFLiveSettings = d.settings;
    }
  } catch (e) {
    console.warn('Live settings unavailable, using defaults:', e);
  }
  return window.OFLiveSettings;
}

// For flat product arrays with `.price` (menu, cart, all-items, pickles, spices, papad, snacks)
function applyLivePricesFlat(list, catFilter) {
  if (!window.OFLivePrices) return;
  const activeMap = window.OFLivePrices;
  const hasServerList = Array.isArray(window.OFLiveProducts) && window.OFLiveProducts.length > 0;

  // Update existing items & remove deactivated ones
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    const live = activeMap[p.id];
    if (live) {
      if (typeof live.price === 'number') p.price = live.price;
      if (live.name) p.name = live.name;
      if (live.shortDesc || live.desc) p.desc = live.shortDesc || live.desc;
      if (live.img) p.img = live.img;
      if (live.badge !== undefined) p.badge = live.badge;
      if (live.type !== undefined) p.type = live.type;
      if (live.catLabel) p.catLabel = live.catLabel;
      if (live.category) p.cat = live.category;
      p.inStock = live.inStock !== false;
    } else if (hasServerList) {
      // Product was hidden or deleted by admin
      list.splice(i, 1);
    }
  }

  // Append newly added products matching this page/category
  if (hasServerList && catFilter) {
    const existingIds = new Set(list.map(x => Number(x.id)));
    window.OFLiveProducts.forEach(lp => {
      if (existingIds.has(Number(lp.id))) return;
      const matches = catFilter === 'all' || lp.category === catFilter;
      if (matches) {
        list.push({
          id: lp.id,
          name: lp.name,
          price: lp.price,
          img: lp.img || '',
          emoji: lp.emoji || '🍽️',
          desc: lp.shortDesc || lp.desc || '',
          badge: lp.badge || 'New',
          type: lp.type || '',
          cat: lp.category,
          catLabel: lp.catLabel || lp.category,
          inStock: lp.inStock !== false
        });
      }
    });
  }
}

// For ALL_PRODUCTS-style arrays with `.sizes[]` (product.html, review.html)
function applyLivePricesSized(list) {
  if (!window.OFLivePrices) return;
  const activeMap = window.OFLivePrices;
  const existingIds = new Set();

  list.forEach(p => {
    existingIds.add(Number(p.id));
    const live = activeMap[p.id];
    if (live) {
      if (live.name) p.name = live.name;
      if (live.desc) p.desc = live.desc;
      if (live.img) p.image = live.img;
      if (live.badge !== undefined) p.badge = live.badge;
      if (live.type !== undefined) p.type = live.type;
      if (live.shelf) p.shelf = live.shelf;
      p.inStock = live.inStock !== false;
      if (Array.isArray(live.sizes) && live.sizes.length) {
        p.sizes = live.sizes.map(s => ({ ...s }));
      }
    }
  });

  if (Array.isArray(window.OFLiveProducts)) {
    window.OFLiveProducts.forEach(lp => {
      if (!existingIds.has(Number(lp.id))) {
        list.push({
          id: lp.id,
          name: lp.name,
          emoji: lp.emoji || '🍽️',
          image: lp.img || '',
          desc: lp.desc || '',
          badge: lp.badge || 'New',
          type: lp.type || '',
          cat: lp.pageCategory || 'pickles',
          shelf: lp.shelf || '6 months',
          rating: lp.rating || 4.5,
          sold: lp.sold || 'New',
          inStock: lp.inStock !== false,
          sizes: (lp.sizes && lp.sizes.length) ? lp.sizes.map(s => ({ ...s })) : [{ label: '250g', price: lp.price, mrp: lp.mrp || lp.price }]
        });
      }
    });
  }
}

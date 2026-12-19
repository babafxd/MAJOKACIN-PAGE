/**
 * Almacén global del carrito de compras con persistencia en localStorage
 * y sincronización automática entre páginas y pestañas.
 */

const CART_STORAGE_KEY = 'majokacin_cart_items_v1';

function readCartFromStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const saved = window.localStorage.getItem(CART_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('No se pudo restaurar el carrito desde localStorage:', err);
    return [];
  }
}

function writeCartToStorage(items) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Error al guardar en localStorage:', err);
  }
}

let cartItems = readCartFromStorage();
const listeners = new Set();

function notifyListeners() {
  listeners.forEach(listener => {
    try {
      listener(cartItems);
    } catch (err) {
      console.error('[cartStore] Error en suscriptor:', err);
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === CART_STORAGE_KEY) {
      cartItems = readCartFromStorage();
      notifyListeners();
    }
  });
}

export const cartStore = {
  getItems() {
    return cartItems;
  },

  getTotalCount() {
    return cartItems.reduce((total, item) => total + (item.qty || 0), 0);
  },

  getTotalPrice() {
    return cartItems.reduce((total, item) => total + (Number(item.price) || 0) * (item.qty || 1), 0);
  },

  addItem(itemData, qty = 1) {
    const safeQty = Math.max(1, Number(qty) || 1);
    const safePrice = Number.isFinite(Number(itemData?.price)) ? Number(itemData.price) : 0;
    const safeOriginalPrice =
      itemData?.originalPrice != null &&
      Number.isFinite(Number(itemData.originalPrice)) &&
      Number(itemData.originalPrice) > safePrice
        ? Number(itemData.originalPrice)
        : null;
    const safeCurrencySymbol = itemData?.currencySymbol || 'S/';

    const existingIndex = cartItems.findIndex(
      i => (itemData?.id && i.id === itemData.id) || (!itemData?.id && i.name === itemData?.name)
    );

    if (existingIndex > -1) {
      cartItems[existingIndex].qty += safeQty;
      cartItems[existingIndex].price = safePrice;
      cartItems[existingIndex].originalPrice = safeOriginalPrice;
      cartItems[existingIndex].hasOffer = Boolean(itemData?.hasOffer);
      cartItems[existingIndex].currencySymbol = safeCurrencySymbol;
      if (itemData?.image) cartItems[existingIndex].image = itemData.image;
      if (itemData?.url) cartItems[existingIndex].url = itemData.url;
    } else {
      cartItems.push({
        id: itemData?.id || null,
        sku: itemData?.sku || '',
        name: itemData?.name || 'Producto Majokacin',
        price: safePrice,
        originalPrice: safeOriginalPrice,
        hasOffer: Boolean(itemData?.hasOffer),
        currencySymbol: safeCurrencySymbol,
        image: itemData?.image || '',
        category: itemData?.category || '',
        url: itemData?.url || '',
        qty: safeQty
      });
    }

    writeCartToStorage(cartItems);
    notifyListeners();
  },

  updateQuantity(index, delta) {
    if (!cartItems[index]) return;
    cartItems[index].qty += delta;
    if (cartItems[index].qty <= 0) {
      cartItems.splice(index, 1);
    }
    writeCartToStorage(cartItems);
    notifyListeners();
  },

  removeItem(index) {
    if (!cartItems[index]) return null;
    const [removed] = cartItems.splice(index, 1);
    writeCartToStorage(cartItems);
    notifyListeners();
    return removed;
  },

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
};

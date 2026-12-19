import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { cartApi } from '../api/endpoints.js';
import { useAuth } from './AuthContext.jsx';

const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0 };

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(EMPTY_CART);
      return;
    }
    setLoading(true);
    try {
      const data = await cartApi.get();
      setCart(data.cart || EMPTY_CART);
    } catch {
      setCart(EMPTY_CART);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (productId, quantity = 1) => {
    const data = await cartApi.add(productId, quantity);
    setCart(data.cart);
    return data.cart;
  };

  const updateQuantity = async (productId, quantity) => {
    const data = await cartApi.update(productId, quantity);
    setCart(data.cart);
    return data.cart;
  };

  const removeItem = async (productId) => {
    const data = await cartApi.remove(productId);
    setCart(data.cart);
    return data.cart;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}

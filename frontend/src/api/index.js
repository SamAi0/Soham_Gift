 import axios from 'axios';

let API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? 'https://soham-gift.onrender.com/api' : '');

// Smart IP Resolution for Mobile/Network testing (Only active in Dev environment)
if (import.meta.env.DEV && typeof window !== 'undefined' && API_BASE_URL.includes('localhost') && window.location.hostname !== 'localhost') {
  console.log(`[Smart IP] Switching localhost to ${window.location.hostname}`);
  API_BASE_URL = API_BASE_URL.replace('localhost', window.location.hostname);
}

if (!API_BASE_URL) {
  console.warn('VITE_API_BASE_URL is not defined in environment variables.');
}

export const getImageUrl = (path, useCors = false) => {
  if (!path) return '';

  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }

  let formattedPath = path.startsWith('/') ? path : `/${path}`;
  
  // Robustness fix: Ensure the path starts with /static/ or /media/ if it's an internal product path
  if (!formattedPath.startsWith('/static/') && !formattedPath.startsWith('/media/') && !formattedPath.startsWith('/cors-')) {
    if (formattedPath.includes('products/')) {
      formattedPath = `/static${formattedPath.startsWith('/') ? '' : '/'}${formattedPath}`;
    } else {
      // If it's just a bare filename (like "image.jpg")
      formattedPath = `/static/products${formattedPath}`;
    }
  }

  // If useCors is true, we route through our custom CORS-enabled endpoints
  if (useCors) {
    if (formattedPath.startsWith('/static/')) {
      formattedPath = formattedPath.replace('/static/', '/cors-static/');
    } else if (formattedPath.startsWith('/media/')) {
      formattedPath = formattedPath.replace('/media/', '/cors-media/');
    }
  }

  // Remove potential double slashes (except for protocols)
  const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/$/, '');
  const fullUrl = `${baseUrl}${formattedPath}`.replace(/([^:])\/\//g, '$1/');
  
  return encodeURI(fullUrl);
};


const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

const getCookie = (name) => {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
};

// Request interceptor to attach Django CSRF token on unsafe methods & guest cart session header
api.interceptors.request.use((config) => {
  const bearerToken = localStorage.getItem('access_token');
  if (bearerToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${bearerToken}`;
  }
  const method = (config.method || '').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const csrfToken = getCookie('csrftoken') || sessionStorage.getItem('csrf_token');
    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }
  const cartSessionId = localStorage.getItem('cart_session_id');
  if (cartSessionId) {
    config.headers['X-Cart-Session'] = cartSessionId;
  }
  return config;
});

// Response interceptor to handle global errors
api.interceptors.response.use(
  (response) => {
    const token = response?.data?.csrf_token || response?.headers?.['x-csrftoken'];
    if (token) {
      sessionStorage.setItem('csrf_token', token);
    }
    return response;
  },
  async (error) => {
    if (error.response) {
      const status = error.response.status;
      const originalRequest = error.config;
      const url = originalRequest?.url || '';
      
      if (status === 401) {
        if (
          !originalRequest._retry &&
          !url.includes('auth/token/refresh/') &&
          !url.includes('auth/login/') &&
          !url.includes('auth/logout/')
        ) {
          originalRequest._retry = true;
          try {
            const refreshRes = await axios.post(
              `${API_BASE_URL}/auth/token/refresh/`,
              {},
              { withCredentials: true }
            );
            const newAccess = refreshRes.data?.access;
            if (newAccess) {
              localStorage.setItem('access_token', newAccess);
              originalRequest.headers.Authorization = `Bearer ${newAccess}`;
              return api(originalRequest);
            }
          } catch {
            // Refresh failed; fall through to clear stale token
          }
        }
        localStorage.removeItem('access_token');
        // Don't warn for initial profile check or login attempts
        if (!url.includes('auth/profile/') && !url.includes('auth/logout/') && !url.includes('auth/login/')) {
          console.warn('Unauthorized request detected. Redirecting to login or clearing session.');
        }
      } else if (status === 403) {
        console.error('Forbidden: You do not have permission to perform this action.');
      } else if (status === 429) {
        console.error('Too many requests: Please slow down.');
      } else if (status >= 500) {
        console.error('Server error: Our team has been notified. Please try again later.');
      }
    } else if (error.request) {
      console.error('Network error: Please check your internet connection.');
    } else {
      console.error('Request error:', error.message);
    }
    return Promise.reject(error);
  }
);


// Auth endpoints
export const loginUser = (credentials) => api.post('auth/login/', credentials);
export const logoutUser = () => api.post('auth/logout/');
export const registerUser = (userData) => api.post('auth/register/', userData);
export const sendSignupOtp = (userData) => api.post('auth/signup/send-otp/', userData);
export const verifySignupOtp = (payload) => api.post('auth/signup/verify-otp/', payload);
export const sendPasswordResetOtp = (email) => api.post('auth/password-reset/send-otp/', { email });
export const verifyPasswordResetOtp = (email, otp) => api.post('auth/password-reset/verify-otp/', { email, otp });
export const confirmPasswordReset = (payload) => api.post('auth/password-reset/confirm/', payload);
export const fetchProfile = () => api.get('auth/profile/');

// Product endpoints
export const fetchProducts = (params) => api.get('products/', { params });
export const fetchProductById = (id) => api.get(`products/${id}/`);
export const fetchCategories = () => api.get('categories/');
export const createProduct = (formData) => api.post('products/', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const updateProduct = (id, formData) => api.patch(`products/${id}/`, formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const deleteProduct = (id) => api.delete(`products/${id}/`);

// Review & Wishlist endpoints
export const fetchReviews = (params) => api.get('reviews/', { params });
export const submitReview = (data) => api.post('reviews/', data, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const updateReview = (id, data) => api.patch(`reviews/${id}/`, data, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
export const deleteReview = (id) => api.delete(`reviews/${id}/`);
export const fetchWishlist = () => api.get('wishlist/');
export const addToWishlist = (productId) => api.post('wishlist/', { product: productId });
export const removeFromWishlist = (id) => api.delete(`wishlist/${id}/`);
export const mergeCart = (items) => api.post('orders/merge-cart/', { items });


// Order & Cart endpoints
export const fetchCart = () => api.get('orders/cart/');
export const addToCart = (data) => api.post('orders/cart-items/', data);
export const updateCartItem = (id, data) => api.patch(`orders/cart-items/${id}/`, data);
export const removeCartItem = (id) => api.delete(`orders/cart-items/${id}/`);
export const fetchAttributes = () => api.get('attributes/');

// Search and Recommendation endpoints
export const fetchSuggestions = (query) => api.get('products/suggestions/', { params: { q: query } });
export const fetchRelatedProducts = (id) => api.get(`products/${id}/related/`);
export const fetchFrequentlyBoughtTogether = (id) => api.get(`products/${id}/frequently_bought_together/`);
export const fetchRecentlyViewed = (ids) => api.post('products/recently_viewed/', { ids });

export const fetchAddresses = () => api.get('orders/addresses/');
export const addAddress = (data) => api.post('orders/addresses/', data);
export const createOrder = (data) => api.post('orders/create-order/', data);
export const verifyPayment = (data) => api.post('orders/verify-payment/', data);
export const downloadInvoice = (orderId) => api.get(`orders/all-orders/${orderId}/invoice/`, { responseType: 'blob' });

// Inquiry & Other endpoints
export const fetchTestimonials = () => api.get('testimonials/');
export const fetchSettings = () => api.get('settings/');
export const submitContact = (data) => api.post('contact/', data);
export const submitBulkOrder = (data) => api.post('bulk-order/', data);
export const fetchAdminStats = () => api.get('admin/stats/');

export default api;

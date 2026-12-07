const DEFAULT_LIVE_API_URL = 'https://salon-book-server-opal.vercel.app/api';
const rawEnvUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim();
// Guard against stale environment variables from other projects on Vercel (e.g. studiospace)
const rawBaseUrl =
  !rawEnvUrl || rawEnvUrl.includes('studiospace-server-theta')
    ? DEFAULT_LIVE_API_URL
    : rawEnvUrl;
const cleanBase = rawBaseUrl.replace(/\/+$/, '').replace(/([^:])\/\/+/g, '$1/');
const API_BASE_URL = cleanBase.endsWith('/api') ? cleanBase : `${cleanBase}/api`;

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  
  // Public auth endpoints must not send old/expired Authorization headers
  const isAuthRoute =
    endpoint.startsWith('/auth/login') ||
    endpoint.startsWith('/auth/register') ||
    endpoint.startsWith('/auth/google');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (!isAuthRoute && typeof window !== 'undefined') {
    const token = localStorage.getItem('salonbook_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      // Clear stale or invalid mock tokens from localStorage on 401
      if (response.status === 401 && typeof window !== 'undefined') {
        const token = localStorage.getItem('salonbook_token');
        if (token && (token.startsWith('mock_') || data.message?.toLowerCase().includes('token') || data.message?.toLowerCase().includes('jwt'))) {
          localStorage.removeItem('salonbook_token');
          localStorage.removeItem('salonbook_user');
        }
      }
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (error: any) {
    throw new Error(error.message || 'Network request failed. Please check your connection.');
  }
};

// ImgBB Image Upload Utility
export const uploadImageToImgBB = async (file: File): Promise<string> => {
  const apiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY;

  if (!apiKey) {
    // If no ImgBB API key provided in env, convert to data URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
      reader.readAsDataURL(file);
    });
  }

  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (data.success && data.data?.url) {
    return data.data.url;
  }

  throw new Error(data.error?.message || 'Failed to upload image to ImgBB.');
};

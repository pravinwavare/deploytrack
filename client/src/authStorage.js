let memoryToken = null;

export const getStoredToken = () => {
  try {
    return localStorage.getItem('token') || memoryToken;
  } catch {
    return memoryToken;
  }
};

export const readCachedUser = () => {
  try {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) return null;

    try {
      const user = JSON.parse(storedUser);
      if (user && typeof user === 'object' && !Array.isArray(user)) return user;
    } catch {
      // Remove malformed cached data and let the API verify the token.
    }

    localStorage.removeItem('user');
    return null;
  } catch {
    return null;
  }
};

export const persistAuth = ({ token, user }) => {
  memoryToken = token;
  try {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  } catch {
    try {
      localStorage.removeItem('token');
    } catch {
      // The in-memory token keeps this tab usable when storage is blocked.
    }
    try {
      localStorage.removeItem('user');
    } catch {
      // The in-memory token keeps this tab usable when storage is blocked.
    }
  }
};

export const persistCachedUser = (user) => {
  try {
    localStorage.setItem('user', JSON.stringify(user));
  } catch {
    // The verified user remains available in React state for this tab.
  }
};

export const clearStoredAuth = () => {
  memoryToken = null;
  try {
    localStorage.removeItem('token');
  } catch {
    // Storage may be unavailable.
  }
  try {
    localStorage.removeItem('user');
  } catch {
    // Storage may be unavailable.
  }
};

// useState that is also saved in the browser's localStorage,
// so the value survives a page refresh (we use it for the login token).
import { useCallback, useState } from 'react';

function useLocalStorage(key, initialValue) {
  // Read the saved value only once, when the component first renders
  const [value, setValue] = useState(() => {
    const saved = localStorage.getItem(key);
    return saved !== null ? JSON.parse(saved) : initialValue;
  });

  // Save to localStorage IMMEDIATELY (not later in a useEffect), so that
  // api.js can read the new token in the very next request.
  // useCallback keeps the same function between renders.
  const setStoredValue = useCallback((newValue) => {
    if (newValue === null || newValue === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(newValue));
    }
    setValue(newValue);
  }, [key]);

  return [value, setStoredValue];
}

export default useLocalStorage;

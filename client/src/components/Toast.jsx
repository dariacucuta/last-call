// Small pop-up messages ("toasts") at the bottom of the screen.
//
// <ToastProvider> wraps the whole app. Any component can then write:
//   const showToast = useToast();
//   showToast('Saved!', 'success');      // types: 'info' | 'success' | 'error'
// useContext is how React shares one value with many components.
import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(() => {});

// Each toast needs a unique id (React's "key"). A simple counter is enough.
let lastToastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    lastToastId += 1;
    const id = lastToastId;
    setToasts((current) => [...current, { id, message, type }]);
    // remove it after 4 seconds
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* aria-live: screen readers read new toasts out loud */}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

import { createContext, useContext, useState, useEffect } from 'react';
import { useToast } from './ToastContext';

const COMPARE_KEY = 'roomora_compare_ids';
const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const { showToast } = useToast();
  const [compareIds, setCompareIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]');
      return Array.isArray(saved) ? saved.slice(0, 3) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(compareIds));
  }, [compareIds]);

  const toggleCompare = (listingId) => {
    setCompareIds((prev) => {
      if (prev.includes(listingId)) {
        showToast('Removed from room comparison.', 'info');
        return prev.filter((id) => id !== listingId);
      }
      if (prev.length >= 3) {
        showToast('You can compare up to 3 rooms side by side. Remove one first.', 'error');
        return prev;
      }
      showToast('Added to room comparison.', 'success');
      return [...prev, listingId];
    });
  };

  const removeCompare = (listingId) => {
    setCompareIds((prev) => prev.filter((id) => id !== listingId));
  };

  const clearCompare = () => setCompareIds([]);

  return (
    <CompareContext.Provider value={{ compareIds, toggleCompare, removeCompare, clearCompare }}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}

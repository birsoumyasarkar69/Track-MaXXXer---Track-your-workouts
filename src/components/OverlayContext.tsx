import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface OverlayContextValue {
  hasActiveOverlay: boolean;
  registerOverlay: () => () => void;
}

const OverlayContext = createContext<OverlayContextValue>({
  hasActiveOverlay: false,
  registerOverlay: () => () => {},
});

export function OverlayProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);

  const registerOverlay = useCallback(() => {
    setCount((c) => c + 1);
    return () => {
      setCount((c) => Math.max(0, c - 1));
    };
  }, []);

  return (
    <OverlayContext.Provider value={{ hasActiveOverlay: count > 0, registerOverlay }}>
      {children}
    </OverlayContext.Provider>
  );
}

export function useOverlayBlur(active: boolean) {
  const { registerOverlay } = useContext(OverlayContext);

  useEffect(() => {
    if (!active) return;
    return registerOverlay();
  }, [active, registerOverlay]);
}

export function useHasActiveOverlay() {
  return useContext(OverlayContext).hasActiveOverlay;
}

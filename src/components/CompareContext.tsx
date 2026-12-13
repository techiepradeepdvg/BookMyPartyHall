"use client";

import React, { createContext, useContext, useState } from "react";
import type { HallSummary } from "@/lib/types";

interface CompareContextValue {
  items: HallSummary[];
  toggleCompare: (hall: HallSummary) => void;
  removeCompare: (hallId: string) => void;
  clearCompare: () => void;
  isSelected: (hallId: string) => boolean;
}

const CompareContext = createContext<CompareContextValue>({
  items: [],
  toggleCompare: () => {},
  removeCompare: () => {},
  clearCompare: () => {},
  isSelected: () => false,
});

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<HallSummary[]>([]);

  const toggleCompare = (hall: HallSummary) => {
    setItems((prev) => {
      if (prev.some((i) => i.id === hall.id)) {
        return prev.filter((i) => i.id !== hall.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), hall];
      }
      return [...prev, hall];
    });
  };

  const removeCompare = (hallId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== hallId));
  };

  const clearCompare = () => setItems([]);

  const isSelected = (hallId: string) => items.some((i) => i.id === hallId);

  return (
    <CompareContext.Provider
      value={{ items, toggleCompare, removeCompare, clearCompare, isSelected }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  return useContext(CompareContext);
}

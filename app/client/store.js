import { create } from "zustand";

export const useAuthStore = create((set) => ({
  clientId: null,
  setClientId: (id) => set({ clientId: id }),
}));

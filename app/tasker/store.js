import { create } from "zustand";

export const useAuthStore = create((set) => ({
  taskerId: null,
  setTaskerId: (id) => set({ taskerId: id }),
}));

import { create } from "zustand";

interface UserStore {
  id: string | null;
  fullName: string | null;
  setUser: (id: string, fullName: string) => void;
}

const useUserStore = create<UserStore>((set) => ({
  id: null,
  fullName: null,
  setUser: (id, fullName) => set({ id, fullName }),
}));

export default useUserStore;

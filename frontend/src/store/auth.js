import { create } from "zustand";
import { mountStoreDevtool } from "simple-zustand-devtools";

const useAuthStore = create((set, get) => ({
  allUserData: null,
  loading: false,

  user: () => ({
    user_id: get().allUserData?.user_id || null,
    username: get().allUserData?.username || null,
    email: get().allUserData?.email || null,
    full_name: get().allUserData?.full_name || null,
  }),

  setUser: (user) =>
    set({
      allUserData: user,
      loading: false,
    }),

  setLoading: (loading) => set({ loading }),

  isLoggedIn: () => get().allUserData !== null,

  clearUser: () => set({ allUserData: null, loading: false }),

  // Get user info safely
  getUserInfo: () => {
    const user = get().user();
    return user.user_id ? user : null;
  },
}));

if (import.meta.env.DEV) {
  mountStoreDevtool("Store", useAuthStore);
}

export { useAuthStore };

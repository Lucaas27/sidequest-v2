// A stand-in for expo-secure-store, the phone's keychain, which a test does not have. Every test gets it
// (jest.setup.ts); the sign-in code keeps its session here for real. Only what the app and Better Auth call is here.

export const keychain = {
  items: new Map<string, string>(),
  reset() {
    keychain.items.clear();
  },
};

export const secureStoreModule = {
  getItem: (key: string) => keychain.items.get(key) ?? null,
  setItem: (key: string, value: string) => {
    keychain.items.set(key, value);
  },
  getItemAsync: async (key: string) => keychain.items.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    keychain.items.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    keychain.items.delete(key);
  },
};

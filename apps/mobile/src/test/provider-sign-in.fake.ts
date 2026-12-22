// Stand-ins for the phone's own sign-in windows, which a test does not have: Apple's sheet (expo-apple-authentication)
// and the browser window Google's page opens in (expo-web-browser). Every test gets them (jest.setup.ts); the app's code
// and expo-auth-session run for real against them. The server stand-in accepts the tokens made here.

// What the person does in the window: signs in as this address, closes it, or it breaks.
type Answer = { email: string } | "cancel" | "refuse" | "break";

export const provider = {
  apple: "cancel" as Answer,
  google: "cancel" as Answer,
  // The Google page addresses that were opened, and how many times Apple's sheet was.
  googlePages: [] as URL[],
  appleAsked: 0,
  // When set, a window stays open until this resolves.
  hold: null as Promise<void> | null,
  reset() {
    provider.apple = "cancel";
    provider.google = "cancel";
    provider.googlePages = [];
    provider.appleAsked = 0;
    provider.hold = null;
  },
};

const failure = (code: string) => Object.assign(new Error(code), { code });

export const appleModule = {
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
  signInAsync: async () => {
    provider.appleAsked += 1;
    await provider.hold;
    const answer = provider.apple;
    if (answer === "cancel") throw failure("ERR_REQUEST_CANCELED");
    if (typeof answer === "string") throw failure("ERR_REQUEST_FAILED");
    return { user: "apple-user", email: null, fullName: null, identityToken: `apple:${answer.email}` };
  },
};

export const webBrowserModule = {
  openAuthSessionAsync: async (address: string, back: string) => {
    const page = new URL(address);
    provider.googlePages.push(page);
    await provider.hold;
    const answer = provider.google;
    if (answer === "cancel") return { type: "cancel" };
    if (answer === "break") throw failure("ERR_WEB_BROWSER");
    const state = page.searchParams.get("state") ?? "";
    // Google hands back a code; only the app that made the challenge can swap it for a token (sign-in-server.fake.ts).
    const code = `${page.searchParams.get("code_challenge")} ${typeof answer === "string" ? "" : answer.email}`;
    const reply: Record<string, string> = answer === "refuse" ? { state, error: "access_denied" } : { state, code };
    return { type: "success", url: `${back}?${new URLSearchParams(reply)}` };
  },
  dismissAuthSession: () => {},
  maybeCompleteAuthSession: () => ({ type: "failed", message: "" }),
};

// Not a real hash: it only lets the server stand-in check that a code is swapped by the app that asked for it.
export const fakeHash = (text: string) => `hash-of-${text}`;

export const cryptoModule = {
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  CryptoEncoding: { BASE64: "base64", HEX: "hex" },
  getRandomValues: (into: Uint8Array) => into.map(() => Math.floor(Math.random() * 256)),
  digestStringAsync: async (_algorithm: string, text: string) => fakeHash(text),
};

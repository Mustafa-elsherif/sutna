import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.github.mustafaelsherif.sutna",
  appName: "صوتنا",
  // The page is inside the app. Only what people write is asked for over the network.
  webDir: "www",
  backgroundColor: "#f5f3f7",
  android: {
    // Nothing in the page may be loaded or sent without encryption.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  ios: { contentInset: "never", webContentsDebuggingEnabled: false },
};
export default config;

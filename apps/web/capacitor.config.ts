// Capacitor Android APK Configuration for NEXORA POS
// Replace `https://pos.yourdomain.com` with your live deployed server URL before building the APK.
// Because `server.url` points to your live cloud server, every Android APK user stays synced
// with your Super Admin panel (/admin) for live monitoring, auto-lock on expiry, and auto-unlock on payment.

const config = {
  appId: "com.nexorapos.app",
  appName: "NEXORA POS",
  webDir: "out",
  server: {
    url: process.env.NEXT_PUBLIC_APP_URL || "https://pos.yourdomain.com",
    cleartext: true,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;

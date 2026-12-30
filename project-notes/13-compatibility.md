# Compatibility
Tested in Chromium only (the engine of Chrome, Edge, Samsung Internet and the Android app), emulated. **Not tested on a real phone, nor in Safari or Firefox:** those browsers were not available in the build workspace.

| Width | Layout | Sideways overflow | Small targets |
|---|---|---|---|
| 320, 390, 600, 768, 1024, 1440, 1920 px, 15 screens each | checked | none | none under 30 px |

| Feature | Fallback when missing |
|---|---|
| Worker canvas (Safari before 16.4) | Page canvas |
| Light and tap to focus (iPhone Safari) | The buttons hide; the phone focuses by itself |
| File compression (older browsers) | Uncompressed sync |
| Install prompt (iPhone) | Written steps |

The admin console is designed for a laptop and also fits a phone. It opens offline but needs the internet to sign in.

TsekMate and TsekMate Admin install as two apps. Both were installed side by side in Chromium on Linux. They share one web origin, so clearing the site's data in the browser clears both.

Before release, try one budget Android and one iPhone: open the camera, scan ten sheets, install, reopen with no internet.

# Packaging: real installers from the web app

AI Story Studio is a web app first. The installable web app (PWA) works on iPhone, Android, Windows, Mac and Linux with no
extra steps, and is what most people should use. This folder is for people who want a downloadable installer file.

| Platform | Format | How |
| --- | --- | --- |
| Windows | `.exe` installer + portable `.exe` | GitHub Actions workflow (below) |
| macOS | `.dmg` (Intel + Apple silicon) | same workflow |
| Linux | `.AppImage` | same workflow |
| Android | `.apk` / `.aab` | [`android/README.md`](android/README.md) (PWABuilder) |
| iPhone / iPad | — | Needs an Apple Developer account and a Mac; use Add to Home Screen meanwhile |

All of them are thin windows around **your deployed site**. The AI and ElevenLabs keys stay on your server, so no
secret is ever inside an installer. The apps need an internet connection for the AI and the voices.

## Desktop installers (Windows / Mac / Linux)

1. Deploy the site (see the main README) and copy its `https://` address.
2. On GitHub open this repository → **Actions → Build desktop apps → Run workflow**.
3. Paste the site address. Tick **release** if you want the files published as a GitHub Release that anyone can download.
4. After about 5–10 minutes the run page lists **Artifacts** (Windows, macOS, Linux). Download, unzip, install.

The builds are **unsigned**, so the first launch shows a warning:

- Windows SmartScreen: **More info → Run anyway**.
- macOS: right-click the app → **Open** (or System Settings → Privacy & Security → **Open Anyway**).
- Linux: `chmod +x AI-Story-Studio-*.AppImage`, then run it.

Removing those warnings needs a paid code-signing certificate (Windows) and an Apple Developer ID (macOS).

### Build on your own computer instead

```bash
cd packaging/electron
npm install
node scripts/write-config.js https://your-site.example
npx electron-builder --win      # or --mac / --linux (build each on its own OS, or use the workflow)
```

Try it without building: `AI_STORY_STUDIO_URL=https://your-site.example npm start`.

### What the desktop app does

- Opens only your site. Links to other sites open in your normal browser.
- Refuses camera, microphone and location requests; the app does not use them.
- Shows a friendly page if you are offline, with a **Try again** button.
- Tells the website it is the installed app, so the "Get the app" banner stays hidden.

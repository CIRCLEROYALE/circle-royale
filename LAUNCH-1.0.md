# CIRCLE ROYALE — Version 1.0 launch

Our first game. This zip is everything: game (`public/game.html`),
server (`server.js`), Admin HQ (`public/admin.html`), tests, docs.

## Publish Version 1.0 (Marke', exact steps)

The connected GitHub account here is read-only for this repo, so this
push is manual — same repo, do NOT make a new repo (that breaks the
live link):

1. Download `circle-royale-real.zip` and **extract** it (right-click →
   Extract All). Never upload the zip itself.
2. Open github.com/CIRCLEROYALE/circle-royale (signed in as
   CIRCLEROYALE).
3. **Add file → Upload files**.
4. Drag in **everything inside the extracted folder except `data`**
   (there is no `data` in this zip). Include the `public` folder —
   if GitHub misses nested files, open the repo `public` folder and
   upload `game.html` + `admin.html` there too.
5. **Commit changes**.
6. Open Render → circle-royale → wait until the deploy says **Live**.
7. Open https://circle-royale.onrender.com and press **Ctrl+F5**.
8. Verify: title/lobby stamp says **Version 1.0**, and
   https://circle-royale.onrender.com/health shows `"version":"1.0"`.
   Only then is Version 1.0 published.
9. Sign in on the live game with your existing username + PIN (don't
   recreate), and keep Admin HQ open as Owner so autosave protects
   accounts if Render restarts.

## Honest limits

- Until step 8 verifies, the live link still serves the old build.
- Render free tier sleeps (~50s wake) and accounts reset on
  restart/redeploy; HQ autosave + downloaded backups are the
  persistence plan. No paid storage.
- Real-device verdicts still Marke's: FPS, controller/phone feel,
  two-device voice.
- No shop, no payments, no trailer/Unreal in this launch.

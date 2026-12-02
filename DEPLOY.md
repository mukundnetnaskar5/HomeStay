# Deploying Aangan to Vercel (then APK via PWABuilder)

## 0. One-time prep (local)
Secrets are already git-ignored (`.env.local`, `Info.txt`), so they will not be pushed.

Commit your work:

```bash
git add -A
git commit -m "Homestay platform: phases 1-3"
```

## 1. Create a GitHub repo and push
1. Go to https://github.com/new → create an **empty** repo (no README), e.g. `aangan`.
2. Connect and push (replace the URL with yours):

```bash
git remote add origin https://github.com/<you>/aangan.git
git branch -M main
git push -u origin main
```

## 2. Import into Vercel
1. Go to https://vercel.com → sign in with GitHub.
2. **Add New → Project** → import the `aangan` repo.
3. Framework is auto-detected as **Next.js** (leave build/output settings default).

## 3. Set Environment Variables (BEFORE first deploy)
In the import screen's **Environment Variables** section, add these (values from your local `.env.local`). Set them for **Production, Preview, and Development**:

| Name | Needed | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | inlined at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | safe for browser (RLS on) |
| `SUPABASE_SECRET_KEY` | yes | server only — required or build fails |
| `GROQ_API_KEY` | yes (for AI/voice) | server only |
| `GROQ_MODEL` | optional | defaults to `openai/gpt-oss-20b` |

Do **not** add `SUPABASE_DB_PASSWORD` or the `SEED_*` vars — those are only for local scripts.

> If you deploy before setting these, the build fails with "Invalid environment variables." Just add them and redeploy.

## 4. Deploy
Click **Deploy**. You'll get `https://<project>.vercel.app`.

Vercel uses Node 22, so the Node-20 WebSocket polyfill isn't needed there (it stays dorment).

## 5. Verify
- Open `https://<project>.vercel.app/health` → all env vars "configured".
- Open `/login` → sign in with your seeded owner (`owner@gratitudestays.local`). It uses the same Supabase project, so your data and login already exist.

## 6. Make the APK (PWABuilder)
1. Go to https://www.pwabuilder.com → paste your Vercel URL → **Start**.
2. It reads the manifest (`/manifest.webmanifest`) + service worker. Fix any flagged items (it can generate PNG icons from our SVG).
3. **Package for stores → Android** → download the **test `.apk`** (and the `.aab` for Play Store).
4. Copy the APK to your Android phone, enable "Install unknown apps" for your file manager, tap to install.

### Hide the browser bar (optional, for a native feel)
The APK is a Trusted Web Activity. To remove the top URL bar, Android checks a Digital Asset Links file. PWABuilder gives you an `assetlinks.json` with your app's signing fingerprint — host it at
`https://<project>.vercel.app/.well-known/assetlinks.json`.
(Ask and I'll add a route that serves it.)

## Redeploys
Every `git push` to `main` auto-deploys. The APK keeps working because it loads the live URL (and caches offline via the service worker).

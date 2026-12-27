# TripMate AI

Trip planner: Firebase Authentication, Cloud Firestore, Gemini (through server.js), OpenStreetMap maps, prices in INR.
You only need a web browser and free accounts at Google, GitHub and Render.

## Files
- public/ : the website (index.html, style.css, app.js, firebase-config.js)
- server.js : serves the website and calls Gemini. Your key stays here
- firestore.rules : database security
- package.json, .env.example, .gitignore

## 1. Firebase (console.firebase.google.com)
1. **Create a project**. Analytics is not needed.
2. Add a **Web app** (the </> icon). Copy the `firebaseConfig` values it shows.
3. **Authentication** > Get started > Sign-in method > enable **Email/Password**.
4. **Firestore Database** > Create database > choose **Production mode** and a location near you (Mumbai is `asia-south1`). Keep the database ID `(default)`.
5. Firestore > **Rules** tab: delete everything, paste all of `firestore.rules`, press **Publish**.
6. In Project settings, note the **Project ID**.

You do not create collections or indexes by hand. The app creates them:

    users/{userId}                name, homeCity, budget, updatedAt
    users/{userId}/trips/{tripId} destination, days, travellers, budget, plan, createdAt

Each person can reach only their own data. Explore destinations are a list in app.js.

## 2. Gemini key
Go to aistudio.google.com > **Get API key** > create one. Keep it private: never put it in any file you upload.
Free usage has limits, which AI Studio shows.

## 3. Upload to GitHub
1. Unzip this archive on your computer.
2. On github.com: **New repository** > Private > Create.
3. **uploading an existing file** > drag in everything inside the `tripmate-ai` folder, including the `public` folder > Commit.
4. Files starting with a dot may be hidden on your computer. If `.gitignore` or `.env.example` is missing, use **Add file > Create new file** and paste the contents.
5. Open `public/firebase-config.js`, press the pencil icon, paste your values from step 1.2, and commit.

## 4. Deploy on Render (render.com)
1. Sign in with GitHub > **New > Web Service** > pick your repository.
2. Language: Node. Build command: `npm install`. Start command: `npm start`. Instance: Free.
3. Add environment variables: `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, and `GEMINI_MODEL` = `gemini-3.8-flash`.
4. Deploy, then open the `...onrender.com` address.
5. Firebase > Authentication > Settings > Authorized domains > add that domain (without https://).

The free instance sleeps when idle, so the first visit can be slow. To update, edit a file on GitHub and Render redeploys.

## Optional: run in the browser before deploying
On your GitHub repository: **Code > Codespaces > Create codespace**. In its terminal:

    cp .env.example .env
    # open .env, fill in GEMINI_API_KEY and FIREBASE_PROJECT_ID, save
    npm install
    npm start

Open the forwarded port 3000. Needs Node 22.9 or newer (check with `node -v`; run `nvm install 22` if older).
The website needs server.js, so opening index.html directly will not work.

## Test checklist
Register, save your profile, create a plan, save it, open My Trips, show it on the map, save a budget, log out.

## Problems
- `auth/invalid-api-key`: firebase-config.js values are wrong.
- `auth/operation-not-allowed`: enable Email/Password.
- `permission-denied`: publish firestore.rules.
- "Please log in again" when planning: FIREBASE_PROJECT_ID differs from firebase-config.js.
- "Could not create the plan": read the Render **Logs**. 400/403 means a bad key, 404 a retired model (change GEMINI_MODEL), 429 quota used up.

## Before sharing widely
Anyone can register and each person gets 10 plans per hour (resets when the server restarts). Watch your Gemini usage.

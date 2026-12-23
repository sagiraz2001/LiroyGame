# לירוי ראן: מרוץ החומוס והדגים 🎣

משחק ריצה אינסופי (Endless Runner) מהיר, צבעוני ומצחיק בהשראת Temple Run / Subway Surfers, בנוי Mobile-First ל-iPhone (iOS Safari), Android (Chrome / Samsung Internet) ודפדפני מחשב, עם תמיכת PWA מלאה וממשק עברי RTL.

- **אתר חי (Cloudflare Workers):** https://liroygame.razzsagi2001.workers.dev

## מה חדש בגרסה 2
- **Google Auth, פרופילים וטבלת חברים (`src/services/firebase.ts`, `src/components/FriendsModal.tsx`):**
  - התחברות עם Google (Firebase Auth) וסנכרון ענן ב-Firestore של `highScore`, `bestDistance`, `coinsBalance`, `ownedItems`, `equipped`, ו-`username` ייחודי.
  - Fallback מלא למצב אורח (`localStorage`) כשאין משתני סביבה מוגדרים, כך שהמשחק לעולם לא נשבר.
  - מסך **חברים ושיאים** עם קוד חבר (`LR-XXXX`), חיפוש/הוספת חברים לפי `@username` והשוואה צד-לצד כולל סמלי הציוד הלבוש.
- **אנימציית דמות מפרקית (`src/game/animation.ts`):**
  - פירוק אוטומטי ל-3 שכבות (רגליים, פלג גוף עליון + חכה, ראש) עם מצבי `idle`, `run`, `jump`, `fall`, `slide`, `hit`, `turbo`, חוט דיג ומצוף דינמיים, תנועת מזח ואפקט זום בטורבו.
- **פיזיקת קפיצה חדה וגבוהה:**
  - כבידה א-סימטרית (עלייה חדה, ירידה חזקה יותר), Coyote Time (`85ms`), Input Buffering (`130ms`), נחיתה מהירה (Fast-Fall) בהחלקה למטה באוויר, ומרווחי פגיעה סלחניים.
- **רמת קושי הדרגתית:**
  - התחלה רגועה ואיטית למשך 10–15 השניות הראשונות והסלמה חלקה ב-3 שלבים תוך שמירה קפדנית על נתיב פתוח אחד לפחות בכל שורה.
- **כלכלת מטבעות והחנות של לירוי (`src/game/shopCatalog.ts`, `src/components/ShopModal.tsx`):**
  - מטבעות מסתובבים בתלת-ממד על המסלול, בונוס מטבעות על תפיסת דג באוויר וכל `100 מ׳`.
  - 17 פריטי לבוש ושובלים לרכישה והלבשה מידית עם תצוגה מקדימה חיה של לירוי!

## הגדרת Firebase (Google Auth + Firestore)
העתיקו את `.env.example` ל-`.env.local` (או הגדירו את אותם משתנים ב-Cloudflare Workers / Builds):
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```
מומלץ להגדיר ב-Firebase Console:
- Authentication → Sign-in method → **Google** (וגם להוסיף את `liroygame.razzsagi2001.workers.dev` ל-Authorized domains).
- Firestore Database עם Collections: `users/{uid}` ו-`usernames/{handle}`.

## הרצה מקומית ובנייה
```bash
npm install
npm run dev      # כולל server: { host: true } לבדיקה ב-Wi-Fi מ-iPhone/Android
npx tsc --noEmit && npm run build
```

## שליטה במשחק
- **מובייל (מגע):** החלקה שמאלה/ימינה למעבר נתיב, למעלה לקפיצה, למטה להחלקה (ובאוויר — Fast-Fall).
- **מחשב (מקלדת):** חצים / `WASD`, רווח לקפיצה, `P`/`Esc` להשהיה, `M` להשתקה.

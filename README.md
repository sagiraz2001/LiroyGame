# לירוי ראן: מרוץ החומוס והדגים 🎣

משחק ריצה אינסופי (Endless Runner) מהיר, צבעוני ומצחיק בהשראת Temple Run / Subway Surfers, בנוי Mobile-First ל-iPhone (iOS Safari), Android (Chrome / Samsung Internet) ודפדפני מחשב, עם תמיכת PWA מלאה וממשק עברי RTL.

- **אתר חי (Cloudflare Workers):** https://liroygame.razzsagi2001.workers.dev

## פיצ׳רים עיקריים
- **Firebase Auth, Firestore & Analytics (`src/firebase.ts`, `src/services/profileService.ts`):**
  - מחובר לפרויקט `leroygame-6fde0` כברירת מחדל (עם תמיכה מלאה ב-overrides דרך משתני סביבה `VITE_FIREBASE_*`).
  - Google Sign-In עם Fallback מלא למצב אורח (`localStorage`) כך שהמשחק תמיד עובד גם אופליין.
  - שמירת `username` ייחודי ב-`usernames/{usernameLower}` (`{ uid, username }`) ופרופיל מלא ב-`users/{uid}` (`username`, `usernameLower`, `highScore`, `bestDistance`, `coinsBalance`, `ownedItems`, `equippedItems`, `friends`, `updatedAt`).
  - מסך **חברים ושיאים** עם חיפוש/הוספה והסרה של חברים לפי `@username` או קוד חבר (`LR-XXXX`) והשוואה צד-לצד כולל סמלי הציוד הלבוש.
- **אנימציית דמות מפרקית (`src/game/animation.ts`):**
  - פירוק אוטומטי ל-3 שכבות (רגליים, פלג גוף עליון + חכה, ראש) עם מצבי `idle`, `run`, `jump`, `fall`, `slide`, `hit`, `turbo`, חוט דיג ומצוף דינמיים, תנועת מזח, גלים וזום דינמי בטורבו.
- **פיזיקת קפיצה חדה וגבוהה:**
  - כבידה א-סימטרית (עלייה חדה, ירידה חזקה יותר), Coyote Time (`85ms`), Input Buffering (`130ms`), נחיתה מהירה (Fast-Fall) בהחלקה למטה באוויר, ומרווחי פגיעה סלחניים.
- **רמת קושי הדרגתית:**
  - התחלה רגועה ואיטית למשך 10–15 השניות הראשונות והסלמה חלקה ב-3 שלבים תוך שמירה קפדנית על נתיב פתוח אחד לפחות בכל שורה.
- **כלכלת מטבעות והחנות של לירוי (`src/game/shopCatalog.ts`, `src/components/ShopModal.tsx`):**
  - 20 פריטים ב-6 קטגוריות: כובעים, משקפיים, אפודים, חכות, שובלים ו**חגיגות** (קונפטי, זיקוקים ומסיבת חומוס!), עם תצוגה מקדימה חיה של לירוי והלבשה מידית.

## הגדרת Firebase (Overrides אופציונליים)
`src/firebase.ts` כבר כולל את הגדרות ה-Web App של `leroygame-6fde0`. כדי לדרוס אותן מקומית או ב-Cloudflare Workers, העתיקו את `.env.example` ל-`.env.local`:
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```
> **חשוב ב-Firebase Console:** הפעילו **Google** תחת Authentication → Sign-in method והוסיפו את `liroygame.razzsagi2001.workers.dev` תחת **Authorized domains**.

## הרצה מקומית ובנייה
```bash
npm install
npm run dev      # כולל server: { host: true } לבדיקה ב-Wi-Fi מ-iPhone/Android
npx tsc --noEmit && npm run build
```

## שליטה במשחק
- **מובייל (מגע):** החלקה שמאלה/ימינה למעבר נתיב, למעלה לקפיצה, למטה להחלקה (ובאוויר — Fast-Fall).
- **מחשב (מקלדת):** חצים / `WASD`, רווח לקפיצה, `P`/`Esc` להשהיה, `M` להשתקה.

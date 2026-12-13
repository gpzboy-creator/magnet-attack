# מפת פירוק — `IsoArenaCanvas.tsx`

> מצב נכון ל-17.11.2026 (גודל עדכני: `docs/size-budget.json` — 20.11: 5,427 שורות, 74 משתני `let` של מצב). המטרה: להשאיר בו רק "מנצח" (~1,500 שורות) שקורא למודולים.
> מספרי השורות משתנים אחרי כל שינוי — חפשו לפי שם הפונקציה/ההערה, לא לפי המספר.
> עדכנו את עמודת "סטטוס" אחרי כל פירוק.

## איך הקובץ בנוי היום

| שורות (בערך) | מה יש שם | סוג |
|---|---|---|
| 1–213 | imports | — |
| 214–460 | טיפוסים (`WeddingGuestActor`, `BanquetTableData`) וקבועי מיקום (עמדה, לוח, אשכולות ריקוד, בועות דיבור) | נתונים |
| 465–600 | הקומפוננטה, `useEffect` לסנכרון props | React |
| 600–700 | קלט: מקלדת, עכבר, מגע (`onKeyDown`…`onTouchEnd`) | קלט |
| 700–1010 | אפקטים: `spawnParticles`, `spawnPaperScraps`, `fireFlashShot`, תמונות/מגנטים מעופפים, טיימרים | אפקטים |
| 1141–1610 | זרימת עמדת המגנטים: `purchaseUpgrade`, `transferCardToComputer`, `developAtWorkstation`, `cutAtWorkstation`, `stickMagnetsOnBoard`, `executeStationProduction`, `callGuestsToBoard`, `playerTakesMagnet` | לוגיקה |
| 1611–1837 | `spawnWave` — יצירת אורחים | לוגיקה |
| 1838–2035 | שלב קבלת פנים: `startArrivalPhase`, `startDancingPhase`, `updateArrivingGuest`, `updateArrivalPhase` | לוגיקה |
| 2036–2184 | זוג VIP: `updateVipCouple`, `spawnVipCouple`, `isCoupleAtChuppah` | לוגיקה |
| 2185–2265 | `resetRun` | לוגיקה |
| 2266–2816 | עזרי ציור: `findFrame`, `drawIsoBox`, **`drawWeddingGuestSprite` (~480 שורות)** | ציור |
| **2817–4447** | **`tick` — עדכון** (ראו פירוט) | לוגיקה |
| **4447–6566** | **`tick` — ציור** (ראו פירוט) | ציור |

### `tick` — חלק העדכון (2817–4447)

| שורות | מה |
|---|---|
| 2824–2890 | squash & stretch, טיימרים |
| 2891–3163 | תנועת שחקן, דאש, קרבה לעמדה/לוח, מקש E, כיסא וחותך |
| 3163–3334 | אירועי VIP: ספירה לאחור, החמצה |
| 3334–3581 | **צילום**: הבזק, לכידה, ניקוד פריים |
| 3581–3673 | אורחים לוקחים מגנטים מהלוח |
| 3673–4154 | **AI אורחים**: גייסים, ריקוד, ישיבה, משיכה לשולחנות |
| 4154–4373 | חתן וכלה: רחבה ↔ שולחנות ↔ בר ↔ חופה |
| 4373–4447 | עדכון תמונות/מגנטים מעופפים וחלקיקים |

### `tick` — חלק הציור (4447–6566)

| שורות | מה |
|---|---|
| 4447–4500 | רצפה, אזור חיצוני, בריכת החופה, עלי ורדים |
| 4512–4555 | ~~לאונג' ובר האי עם הברמנים~~ ✅ `render/hallLounge.ts` + `render/hallBar.ts` |
| 4555–4675 | **סט הדיג'יי** (במה, LED, דמות, קונסולה), **מפיות**, סאב-וופר |
| 4675–4757 | שולחנות אירוע ושולחנות דקורטיביים |
| 4757–4840 | חופה (עמוד קדמי), רב והורים |
| 4840–5234 | **עמדת המגנטים בתלת-ממד** + כיסא מסתובב |
| 5234–5467 | לוח המגנטים על חצובה |
| 5467–5515 | חיצי הדרכה על הרצפה |
| 5521–5777 | **ציור הצלם** (עומד/יושב/מצלם) |
| 5777–6031 | **תור ציור האורחים** + בועות דיבור |
| 6031–6074 | קרני הבזק, מיון עומק |
| 6074–6164 | שכבות על: רמזי אספקה, טבעות פוזה, תוויות ניקוד |
| 6164–6245 | זרקורים, טבעת VIP |
| 6245–6430 | פולארויד, מגנטים מעופפים, קונפטי, בועות, מחוון משיכה, וינייטה |
| 6430–6464 | כרטיס שלב + פס התקדמות קבלת פנים |
| 6464–סוף | סנכרון HUD |

## סדר הפירוק — כל אזור רק כשמגיע תורו במפת הדרכים

| # | אזור | שורות היום | קובץ יעד | מתי (משימה במפת הדרכים) | סטטוס |
|---|---|---|---|---|---|
| 1 | סט הדיג'יי + מפיות + סאב | 4555–4675 + עדכון | `src/render/djSet.ts`, `src/render/djNapkins.ts` | רמות דיג'יי / מפיות-בונוס | ✅ 23.11: הושלם — הבמה, קיר ה-LED, דמות הדיג'יי והקונסולה ב-`src/render/djSet.ts` (4,924 → 4,866, `stateLets` 59 → 57), והמפיות ב-`src/render/djNapkins.ts` |
| 2 | חופה + זוג VIP + רב/הורים | 2036–2184, 4154–4373, 4757–4840 | `src/game/vipCouple.ts`, `src/render/chuppah.ts` | טקס חופה (שלב ג') | 🟡 19.11: הטקס עצמו נכתב מראש במודול חדש `src/game/ceremonyPhase.ts` (מופעל מ-`arrivalPhase.ts`); הקוד של הזוג בריקודים (`updateVipCouple`, נשיקה בחופה) עדיין בקובץ הראשי |
| 3 | **אורחים** (הכי גדול) | 1611–1837, 2338–2816, 3673–4154, 5777–6031 | `src/game/guestSpawn.ts`, `src/game/guestAi.ts`, `src/render/guests.ts` | אורחים חדשים מ-PixelLab | ⬜ |
| 4 | עמדת מגנטים + לוח | 1141–1610, 4840–5467 | `src/game/workstationFlow.ts`, `src/render/workstationDesk.ts`, `src/render/magnetBoard.ts` | איזון | 🟡 23.11: לוגיקת העמדה ב-`workstationFlow.ts`/`workstationZones.ts`/`printQueue.ts`, שולחן העמדה ב-`render/workstationDesk.ts`, ולוח המגנטים ב-`render/magnetBoard.ts` (4,866 → 4,645); שאר ציור העמדה עדיין בקובץ הראשי |
| 5 | צילום + הבזק + ניקוד | 3334–3581, 6031–6074, 6135–6164 | `src/game/shooting.ts` | דירוג תמונה S/A/B | ⬜ |
| 6 | קבלת פנים (שלב) | 1838–2035, 6103–6135, 6430–6464 | `src/game/arrivalPhase.ts`, `src/render/phaseOverlay.ts` | כשנוגעים בשלבים | ✅ 18.11: לוגיקה ב-`src/game/arrivalPhase.ts`, ציור (טבעות פוזה, כרטיס שלב, פס קבלת פנים) ב-`src/render/arrivalOverlay.ts` |
| 7 | שחקן + מצלמה + קלט | 600–700, 2891–3163, 5521–5777 | `src/game/canvasInput.ts`, `src/components/canvasInputListeners.ts`, `src/game/playerMovement.ts`, `src/render/player.ts` | מצב אורך / PWA | 🟡 23.11: הקלט הופרד ללוגיקה טהורה ב-`src/game/canvasInput.ts` ומאזיני דפדפן ב-`src/components/canvasInputListeners.ts`; חלק מתנועת השחקן ב-`src/game/playerMovement.ts` (13.12: גם `PLAYER_BODY_RADIUS`, 4,314 → 4,313); ציור הצלם עדיין בקובץ הראשי |
| 8 | אפקטים | 700–1010, 4373–4447, 6164–6430 | `src/render/effects.ts` | כשנוגעים באפקטים | 🟡 12.12: מאגר החלקיקים (`spawnParticles`, `spawnPaperScraps`, המונה) ב-`src/game/particlePool.ts` (4,390 → 4,314, `let` 50 → 49); העדכון והציור של החלקיקים עדיין בקובץ הראשי |
| 9 | טיפוסים וקבועים | 214–460 | `src/game/actors.ts`, `src/game/hallLayout.ts` | עם הפירוק הראשון שצריך אותם | ⬜ |

**19.11 — בר האולם (שלב 3):** אזור "לאונג' ובר האי עם הברמנים" (ציור 2A-1/2A-2 + קופסת ההתנגשות + ביקורי אורחים בבר) פורק ✅: הבר הישן עבר ל-`src/render/hallIslandBar.ts` (commit פירוק), ואז הוחלף בבר PixelLab חדש — `src/game/hallBar.ts` (+בדיקות) ו-`src/render/hallBar.ts`; ביקורי האורחים ב-`src/game/hallBarVisits.ts`; הלאונג' (עץ, ספה, שולחנות גבוהים) ב-`src/render/hallLounge.ts`. נמחקו מ-`hallPixelArt.ts` הבר המרובע, מגדל הבקבוקים ותחנות הברמנים הישנות.

**קבצים גדולים נוספים** (לא דחוף): `spriteExtractor.ts` 1,570 · `rules.ts` ~1,390 · `hallPixelArt.ts` 1,256 · `venueOutside.ts` 1,169.

**ניקוי קוד מת (17.11):** נמחקו כלי ה-Sprite Atlas (1,655 שורות), החופה/מסלול/במת הדיג'יי הפרוצדורליים הישנים (`venuePixelArt.ts` 458→52), פונקציות שרק בדיקות השתמשו בהן, ו-8 חבילות npm. בדיקה חוזרת: `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` צריך להיות נקי.

**18.11 — לבבות, הבטחה וכוכבים (`src/game/guestMood.ts`, `src/render/guestHearts.ts`):** בהסכמת שחר בוצע בגרסה "רזה": הלוגיקה בקובץ משלה, ובאזורים 4 (הדבקה על הלוח) ו-5 (לכידה בצילום) נוספו רק שורות קריאה, בלי פירוק מלא. כשמגיעים לפירוק אזורים 4–5 — לחפש `mood.` בקובץ הראשי. הוסר מהקובץ הראשי: מכסת המגנטים לשיר ו-4 השירים (ערב = סט ריקודים אחד), ניקוד לפי פריים, וחישוב השמחה הישן.

**18.11 — חדר חתן וכלה:** באזור 2 (זוג VIP) נוספו רק שורות קריאה ל-`src/game/coupleSuite.ts` (בקבלת הפנים הזוג בחדר הכלה, בתחילת הריקודים הליכה לאולם). כשמגיעים לפירוק אזור 2 — לחפש `coupleEntrance` / `idleCoupleInSuite`.

## כיוון הארכיטקטורה (שחר, 20.11)

הפירוק עונה על השאלה **מה** מוציאים מהקובץ הראשי. הסעיף הזה עונה **לאן**: כל מה שמפורק נכנס למבנה הבא, כך שבסוף הקובץ הראשי נשאר מנהל קצר.

| # | שיפור | היום | המטרה | מה זה נותן |
|---|---|---|---|---|
| 1 | **לוח מצב אחד** (`GameState`) | ~91 משתני `let` פזורים בתוך הקומפוננטה | אובייקט אחד מחולק לפי נושאים: ערב, צלם, אורחים, עמדה, אספקה | שמירה/המשך משחק, מצבי בדיקה מוכנים ("20 תמונות במצלמה"), דיבאג |
| 2 | **הלולאה כרשימת שלבים** | `tick` אחד של ~3,200 שורות, עדכון וציור מעורבבים | `tick` קצר שקורא לרשימה קבועה: תנועה → אורחים → בר ומלצרים → עמדה → ציור; כל שלב = קובץ, `update(state, dt)` | פיצ'ר חדש = שלב חדש; כל שיחה קוראת רק את השלב שלה (חוסך מכסה) |
| 3 | **להמשיך לפרק** | 5,403 שורות (21.11) | ~1,500 | כבר אוטומטי (ראצ'ט); 1+2 מאיצים |
| 4 | **בדיקת עשן בדפדפן ב-CI** | 116 בדיקות חוקים, אף אחת לא מריצה את המשחק | Playwright בפריסה: עולה, הצלם זז, אין שגיאות קונסול | תופס שבירה לפני שהיא מגיעה לאתר |

**מה כבר עבר ללוח המצב (20.11):** השלד קיים — `src/game/gameState.ts` (`GameState` עם 5 נושאים: `evening`, `photographer`, `guests`, `station`, `supplies` + `createGameState()`) ו-`src/game/systems.ts` (`SYSTEMS` + `runSystems`, בדיקה ב-`systems.test.ts` שבודקת גם את הסדר).

**משבצות (`slot`):** כל שלב רץ בדיוק בנקודה ב-`tick` שבה הקוד שלו רץ לפני ההעברה (העבר, אל תשנה). `tick` קורא `runSystems(state, simDt, slot)` פעם אחת לכל משבצת; `SYSTEMS` נשארת רשימה אחת מסודרת. היום: `beforeMoodTick` (אחרי תנועת הצלם, לפני דדליין המגנטים — שניהם כותבים לבועת הדיבור של אורח, והבועה של הדדליין צריכה לנצח כמו קודם), `beforeShooting` (אחרי דדליין המגנטים, לפני כיוון וצילום — הצילום סופר מלצרים) ו-`beforeGuestUpdate` (אחרי בקר ריקוד/ישיבה/גיוס, לפני לולאת האורחים). המשבצות מתאחדות כשהקוד שביניהן יעבור גם הוא. **שלב חדש: לבדוק איפה הקוד שלו רץ היום ביחס לשאר — לא להניח שהוא צמוד לשלב אחר.**

| נושא | מה בלוח המצב | שלבים ברשימה (לפי הסדר) | מה עדיין בקובץ הראשי |
|---|---|---|---|
| `guests` | `barVisitTimer`, `waiters` (מלצרי המשקאות); `actors` = **גשר זמני** (מצביע על `guests` של הקומפוננטה, מוגדר לפני המשבצת הראשונה) | 1. `drinkWaiters` (`drinkWaiters.ts`, משבצת `beforeShooting`; ציור ב-`render/drinkWaiters.ts`) · 2. `barVisits` (`hallBarVisits.ts`, משבצת `beforeGuestUpdate`) | רשימת האורחים עצמה (~80 שימושים); תוצאות ההתנגשות במגש (צליל, רעידה, חלקיקים, דחיפה — הבדיקה עצמה `trayBump` במודול) כי הצלם עוד לא בלוח; `updateGuestAtBar` בתוך לולאת האורחים (תלוי ב-`dancePhase` של אותו פריים — יעבור עם "AI אורחים") |
| `evening` | `phase`, `phaseIntroTimer`, `phaseTime`, `danceTimeLeft` (שלב הערב וסט הריקודים); `vipEvent`, `vipEventSeq`, `nextVipCooldown` (אירועי VIP) | 0. `vipEvents` (`vipEvents.ts`, משבצת `beforeMoodTick`: ספירה לאחור, "😞 פספסת!", אירוע חדש בריקודים) | ניקוד צילום של אירוע VIP (בתוך לולאת הצילום, תלוי ב-`player`/`score`); התחלה/עצירה במעבר שלב; ציור טבעת ה-VIP (→ `render/`) |
| `photographer`, `station`, `supplies` | ריק (הערה בכל נושא: מה צפוי להיכנס) | — | הכל |

**20.11 — מלצרי המשקאות ✅:** `DrinkWaiter`, יצירה, הלולאה ו-`trayBump` ב-`src/game/drinkWaiters.ts` (+בדיקות), הציור ב-`src/render/drinkWaiters.ts` (שם תיכנס ההנפשה מ-PixelLab — המצבים `mode`/`carrying`/`trayItem` כבר במודול). הקובץ הראשי 5,594 → 5,427.

**21.11 — אירועי VIP ✅:** 3 משתני `let` עברו לנושא `evening`, הספירה לאחור והחמצה ב-`src/game/vipEvents.ts` (+בדיקות) כשלב ראשון ברשימה, במשבצת חדשה `beforeMoodTick`. הקובץ הראשי 5,427 → 5,403, `stateLets` 74 → 71.

**21.11 — שלב הערב ✅:** `eventPhase`, `phaseIntroTimer`, `phaseTime` עברו לנושא `evening` (הגשר `state.evening.phase` נמחק). הקובץ הראשי 5,403 → 5,399, `stateLets` 71 → 68.

**21.11 — מנוע שלבים ✅:** ההתחלה של כל שלב, עדכון קבלת הפנים, הספירה לאחור של הריקודים והקפיצה של `?phase=` עברו ל-`src/game/eveningFlow.ts` (+בדיקות). `trackTimeRemaining` עבר ללוח המצב (היום `evening.phaseTimeLeft`). הסדר נקבע עכשיו ב-`src/game/weddingProgram.ts`: רשימה אחת עם כל 7 השלבים המתוכננים, והמשחק מדלג על מה שעוד לא נבנה. `arrivalPhase.ts` כבר לא מחליט מה בא אחרי קבלת הפנים או אחרי החופה. הוא מודיע `onReceptionOver` / `onCeremonyDone`, והמנוע קורא ל-`startCeremony` או ל-`callIn`. שלב באולם מתחיל רק אחרי שכולם התיישבו (`hallReady`). הקובץ הראשי 5,399 → 5,373, `stateLets` 68 → 67. החתונה ההפוכה ירדה מהתוכנית ונשמרה ביומן כרעיון.

**21.11 — המון באולם ✅:** בקר הישיבה/ריקוד/גיוס עבר ל-`src/game/crowdControl.ts` (+בדיקות). `crowdJoy` ו-`crowdMoveCooldown` עברו לנושא `guests`. הקובץ הראשי 5,373 → 5,268, `stateLets` 67 → 65.

**21.11 — החתן והכלה באולם ✅:** `updateVipCouple`, נקודות הסיבוב והחופה ו-`isCoupleAtChuppah` עברו ל-`src/game/coupleHall.ts` (`createCoupleHall`). שני משתני ה-`let` של הסיבוב עברו לתוך הבקר. באותו commit נוספה שורה אחת שאינה העברה: בשלב ישיבה הזוג עומד במקום שנקבע (`coupleHallSpot`). הקובץ הראשי 5,268 → 5,154, `stateLets` 65 → 63.

**21.11 — סלואו, הפסקת אוכל וריקודים 2 ✅:** שלבי אולם עם שעון (`phaseTimeLeft`). המנוע מושיב את כולם בשלב ישיבה (`seatEveryone`) ומעלה את כולם לרחבה בתחילת סט (`everyoneUp`). בשלב ישיבה הבקר לא מזיז אורחים (`stepCrowd(..., hold)`).

**22.11 — רכבי האורחים בחניה ✅:** הציור עבר ל-`src/render/parkedCars.ts` (כולל תו הנכה על השמשה הקדמית). הקובץ הראשי 5,154 → 5,131.

**1.12 — פריים מגיליון 9 של הצלם ✅:** ציור פריים מגיליון PixelLab (צילום, ומעכשיו גם מנוחה) עבר ל-`src/render/photographerSheetFrame.ts`; `let shootSheet` הוחלף ב-`photographerSheets` (shoot + idle). הקובץ הראשי 4,393 → 4,390, `stateLets` 51 → 50.

**1.12 — תגובות למנהל ולמלצרים ✅:** החלת התוצאה של `stepEventManager` (קנסות, ניתוק, תקלה במדפסת, מעשי קונדס), ההתנגשות של הצלם במלצרים (הפלת מגש, דחיפה, כעס) והחיבור מחדש של החשמל עברו ל-`src/game/managerReactions.ts` (+בדיקות), עם `ReactionHost` קטן לניקוד, אספקה, צליל וחלקיקים שעוד בקובץ הראשי. העבר-אל-תשנה, לפני משימת האיזון 1.2. הקובץ הראשי 4,443 → 4,436.

**22.11 — נקודת ההתחלה של הערב ✅:** `src/game/eveningStart.ts` (+בדיקה). דירוג תמונת הפוזה בקיר הפרחים עבר ל-`arrival.onPoseShot` (`arrivalPhase.ts`). שלב הזוגיות נכתב במודולים משלו (`coupleShoot.ts`, `render/coupleShoot.ts`), ובקובץ הראשי נשארו רק קריאות. הקובץ הראשי לא גדל: 5,079.

**22.11 — קלט הקנבס (`canvasInput.ts`) + מולטי-טאץ' + הגנת R + `localStorage` ✅:** קלט מקלדת/עכבר/מגע פורק מ-`IsoArenaCanvas.tsx` ל-`src/game/canvasInput.ts` (הקובץ הראשי 5,068 → 4,983, `stateLets` 63 → 59). תוקן באג מולטי-טאץ' (מעקב לפי `touch.identifier` ב-`changedTouches` כדי שהאגודל השמאלי על הג'ויסטיק לא יחסום צילום בימין), מקש `R` מאתחל עכשיו רק מהשהיה/סיום ולא באמצע משחק (`shouldRestartOnKeyR`), ונוספה שמירה ל-`localStorage` ב-`src/game/storage.ts` (`bestScore`, `bestStars`, `muted`, `photographerScale`, `mobileControlsOverride`) עם בדיקות ב-`canvasInput.test.ts` ו-`storage.test.ts`.

**22.11 — ביצועי ציור ו-React + כפתור הבטחה + ניקוי קוד מת ✅:** הווינייטה פורקה ל-`src/render/vignette.ts` עם קאש של הגרדיאנט לפי גודל מסך (הקובץ הראשי 4,983 → 4,972); `IsoArenaCanvas` נעטף ב-`React.memo` עם callbacks יציבים ו-`hudSnapshotEquals` (`src/game/hudSync.ts` + בדיקה) כדי לחסוך רינדורי React מיותרים ב-12.5Hz; כפתור "🤝 זה למגנט!" עבר מ-`KeyboardEvent` מזויף ל-`virtualInputRef.triggerPromise`; ונמחקו קבועי `ARRIVAL.goldBonus/okBonus/missPenalty` שכבר לא בשימוש (`eventPhases.ts`, `GAME_RULES.md`).

**הבא בתור (מומלץ):** לפי REFACTOR_MAP — אזור הבא בתור. במשחק: צעד 4, שלב הזוגיות (קודם סקיצה של הפינות).

**איך מתקדמים:** משימה ייעודית אחת בונה את השלד — `src/game/gameState.ts` (טיפוס + יצירה) ו-`src/game/systems.ts` (רשימת השלבים) — ומעבירה אליו נושא ראשון. אחרי זה, כל פירוק "העבר, אל תשנה" מעביר את המשתנים של האזור ללוח המצב ואת הקוד שלו לשלב ברשימה, במקום להשאיר אותם בקומפוננטה. דוגמה למצב הרצוי בקטן: ביקורי הבר (`hallBarVisits.ts`) — 2 שורות בלולאה, כל השאר במודול.

## שלב ב' — ממנהל-על לקומפוננטה רזה (הערת ארכיטקטורה, 25.11 — לא ליישום כרגע)

**ההערה (חיצונית, 25.11):** `IsoArenaCanvas.tsx` מערבב לולאת אנימציה, קלט, סימולציה, התנגשויות, AI אורחים, אירועים, טעינת נכסים וציור. קשה לבדוק בלי דפדפן, לשנות בבטחה, לעשות review, ולעבוד עליו במקביל. ההמלצות: הקומפוננטה = מחזור חיים בלבד; סימולציה ב-`stepEvening`; הפרדת בניית הסצנה מציור הפריים; מצלמה/פלאש/חלקיקים/מיון עומק כמערכות ציור; כל המצב במקום אחד; להמשיך לפרק את `App.tsx` ואת הקובץ הראשי. הסיכום: "יסודות מודולריים טובים, ארכיטקטורה באמצע ריפקטור".

**התשובה שלנו:** ההערה נכונה ומתיישבת עם "כיוון הארכיטקטורה" למעלה (לוח מצב + רשימת שלבים). שני דברים חדשים בה: **(א) הפרדה מלאה בין סימולציה לציור** — היום עדכון וציור באותו `tick` (שורות ~1992–4415); **(ב) סימולציה שרצה בלי דפדפן** — ערב שלם בבדיקת node. המצב היום: 4,443 שורות, 54 `let`, 3 שלבים ב-`SYSTEMS`, אין בדיקת עשן ב-CI.

**היעד:**
```
IsoArenaCanvas.tsx (~300 שורות)  — קנבס, resize/DPR, טעינת נכסים, מאזיני קלט, requestAnimationFrame
  └─ frame(now):
       input  = readInput(...)                    src/game/canvasInput.ts (קיים)
       stepEvening(state, dt, input)              src/game/stepEvening.ts  — טהור, בלי DOM/ctx
           └─ runSystems(state, dt)               src/game/systems.ts — רשימה אחת, בלי משבצות
       scene  = buildScene(state, assets)         src/render/scene.ts — כל מודול ציור תורם drawables
       renderFrame(ctx, scene, view)              src/render/frame.ts — מצלמה, מיון עומק, פלאש, חלקיקים, וינייטה
```

**לאן הולך כל אחד מ-54 משתני ה-`let` (מיפוי 25.11):**

| קבוצה | משתנים | יעד |
|---|---|---|
| מחזור חיים — **נשאר בקומפוננטה** | `viewW`, `viewH`, `dpr`, `lastTime`, `rafId`, `hudEmitTimer` | — |
| נכסים | `seatedSheet(+Disposed)`, `cuttingSheet`, `shootSheet`, `castSheet`, `carSprites`, `chuppahImg` | `src/render/assets.ts` (טוען אחד, אובייקט `GameAssets`) |
| צלם | `cameraRaise`, `shutterFlashLeft`, `sinceLastShot`, `playerLastSafe`, `lastAimWX/Y`, `upgradeLevels`, `carried`, `carLoadTimer`, `trunkOpen` | `state.photographer` |
| אספקה | `supplies` | `state.supplies` |
| ניקוד וסוף ערב | `score`, `bestScore`, `combo`, `comboTimer`, `wave`, `reputation`, `moodBook`, `eveningSummary`, `endBeatTimer`, `pendingOutcome`, מוני המגנטים (`totalMagnetsAllWaves`, `availableMagnetsOnBoard`, `pendingBoardSticks`, `magnetsTakenByGuests`, `lastStationExecMs`) | `state.score` (נושא חדש) + `state.station` |
| אורחים | `guests`, `vipCouple`, `nextGuestId`, `guestMagnetTimer`, `arrivalPlayerPlaced` | `state.guests` (סוגר את "הגשר הזמני" `actors`) |
| תצוגה ואפקטים | `camX`, `camY`, `cameraTrauma`, `hitstopRemaining`, `titlePanTime`, `particleCursor`, `projectileCursor`, `discoBeatPhase`, `chuppahCelebrateTimer` | `state.fx` (נושא חדש) — הסימולציה כותבת "רעד/פלאש/חלקיק", הציור קורא |

**תוכנית — 7 צעדים, כל אחד משימה נפרדת, "העבר, אל תשנה", בלי PixelLab:**

| # | צעד | גמור כש… | גודל |
|---|---|---|---|
| 0 | **רשת ביטחון:** בדיקת עשן Playwright ב-CI (המשחק עולה, הצלם זז, שלב מתחלף ב-`?evening=8`, אין שגיאות קונסול) + צילומי "לפני" קבועים ל-3 מקומות (`?spawn=`) להשוואה בכל צעד | הפריסה נעצרת אם העשן נכשל | קטן–בינוני |
| 1 | **נכסים:** `src/render/assets.ts` — טעינת כל הספרייטים במקום אחד, `GameAssets` | 7 משתנים יצאו, `stateLets` ≤47 | קטן |
| 2 | **כל המצב בלוח:** צלם → אספקה → ניקוד → אורחים → אפקטים (תת-צעד לכל קבוצה, commit לכל אחד) | `stateLets` = 6 (רק מחזור חיים); אין גשר `actors` | בינוני ×5 |
| 3 | **הפרדת עדכון/ציור:** `tick` = `stepEvening(...)` ואחריו `drawFrame(...)`; ציור לא כותב למצב (אפקטים רק דרך `state.fx`) | אין שורת ציור בחלק העדכון; בדיקה שמריצה `stepEvening` ב-node | בינוני–גדול |
| 4 | **סצנה + מערכות ציור:** `buildScene` (כל מודול ב-`src/render` מחזיר drawables), `renderFrame` עם מצלמה, מיון עומק, פלאש, חלקיקים, וינייטה בקבצים משלהם | הקובץ הראשי ≤ ~600 שורות | גדול (2–3 משימות) |
| 5 | **ערב שלם בלי דפדפן:** בדיקת node שמריצה `stepEvening` על ערב מלא עם קלט מתוסרט (`?evening=8` בזמן) | עוברים כל 7 השלבים, מסך כוכבים, אין NaN, אורחים בתוך הגבולות | בינוני |
| 6 | **`App.tsx` (546):** `useGameSession`, `useSavedData`, `useMobileControls`, רכיב מודלים | כל קובץ < 250 | קטן–בינוני |

**סדר וחוקים:** 0 ראשון (בלעדיו אין דרך לדעת שפירוק גדול לא שבר משהו); 1 ו-6 אפשר בכל זמן ובמקביל לסוכן אחר (לא נוגעים ב-`tick`); 2 → 3 → 4 → 5 בסדר הזה. כשצעד 2 מסתיים — המשבצות (`slot`) מתאחדות לרשימה אחת. בכל צעד: הראצ'ט יורד, אין שינוי התנהגות, צילום "לפני/אחרי" זהה. צעדים 3–4 נוגעים ב-`tick` כולו — **סוכן אחד בלבד** עליהם, רשום ב"עבודה בתהליך".

**מה זה נותן:** בדיקה של ערב שלם בשניות בלי דפדפן; פיצ'ר חדש = שלב ב-`SYSTEMS` או תורם ב-`buildScene`, בלי לגעת בקובץ הראשי; שני סוכנים עובדים במקביל על קבצים שונים; שמירת משחק ומצבי בדיקה (`state` אחד = JSON); בסיס למצב אחר (מסך הדרכה, הדגמה) או להחלפת הציור בעתיד.

## אכיפה

מגבלת גודל ב-`docs/size-budget.json`, נבדקת ב-`src/game/codeHealth.test.ts` לפני כל פריסה: הקובץ הראשי לא יכול לגדול, ואחרי כל פירוק מורידים את המספר באותו commit.

- **ראצ'ט משתני מצב** (`stateLets` באותו קובץ, אותה בדיקה): מספר משתני ה-`let` ברמה העליונה של ה-`useEffect` של הלולאה (הזחה של 4 רווחים; לא `let` מקומי בתוך `tick` ולא `for (let…)`) לא יכול לעלות. מצב חדש נכנס ל-`GameState`. כל פירוק שמעביר משתנים ללוח המצב — מוריד את `stateLets` באותו commit.
- **גבולות ייבוא** (`src/game/importBoundaries.test.ts`): החצים הולכים `components → render → game`. `src/game` לא מייבא מ-`components` או `render`; `render` לא מייבא מ-`components` — כולל `import type`. טיפוס שצריך בשני הצדדים יושב ב-`src/game` (כמו `guestActor.ts`).
- **20.11:** `WeddingGuestActor` עבר מהקובץ הראשי ל-`src/game/guestActor.ts` (העבר, אל תשנה) — `arrivalPhase.ts` ו-`render/arrivalOverlay.ts` ייבאו אותו מ-`components`, וזו הייתה ההפרה היחידה.

## כללי פירוק

1. **העבר, אל תשנה.** הקוד עובר כמו שהוא. תיקונים ושיפורים — רק בצעד הבא.
2. **קלט מפורש.** הפונקציה החדשה מקבלת את מה שהיא צריכה כפרמטרים (`ctx`, `originX/Y`, מצב, תמונות). בלי משתנים גלובליים חבויים.
3. **לוגיקה ל-`src/game/`, ציור ל-`src/render/`.** לוגיקה טהורה מקבלת בדיקה (`*.test.ts`).
4. **אותו דבר בדיוק:** `tsc` + כל הבדיקות + `vite build` + צילום מסך לפני/אחרי באותו `?spawn=`.
5. **commit נפרד לפירוק** ("Extract DJ set from IsoArenaCanvas (no behavior change)"), ורק אחריו השינוי האמיתי.
6. **מעדכנים את הטבלה הזו** (סטטוס ✅ + שם הקובץ החדש).

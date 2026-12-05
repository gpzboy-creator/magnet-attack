# נכסים גרפיים — מקור, פרומפט, עלות

> לכל קובץ ב-`public/assets/`: מאיפה הגיע, איך לייצר שוב, ואיזה סקריפט עיבד אותו.
> **מוסיפים שורה בכל נכס חדש**, ומחליפים שם קובץ בכל שינוי תוכן (קאש של GitHub Pages).
> שיטות ה-API של PixelLab ומחירים: ראו `CLAUDE.md` → "נכסים גרפיים". מפתח API — רק ב-`~/.secrets/pixellab_key`.

## הצלם (הדמות הראשית — הסטנדרט לכל הסגנון)

| קובץ | מה | מקור | עיבוד | הערות |
|---|---|---|---|---|
| `aistudio/photographer-walk4.png` | 6 עמודות × 8 שורות, תאים 352px: idle, walk_1, walk_2, shoot, walk_3, walk_4 | פריים idle: דמות PixelLab ב-8 כיוונים (מהגלריה של שחר). הליכה: רצועות Gemini לפי כיוון (S, SE, E, NE, N); W/SW/NW במראה | `tools/make_photographer_walk.py` | ~950KB, נטען מוקדם (`preload` ב-`index.html`) |
| `aistudio/photographer-shoot.png` | שורות N..NW, 9 עמודות × 352px: הרמת מצלמה → הבזק | 9 גיליונות אנימציית צילום מתיקיית PixelLab "magnetmania main carcter" | `tools/make_photographer_shoot.py` | **חסר כיוון N**. פריים הבזק: `SHOOT_FLASH_FRAME` |
| `aistudio/photographer-idle-v2.png` | מנוחה (נשימה בעמידה): שורות N..NW, 9 עמודות × 352px, אותו רישום כמו גיליון הצילום. **כל 8 הכיוונים**; פריים 0 בכל שורה = בדיוק פריים העמידה | **S:** ייצוא PixelLab של שחר (גלריה `1794844442688`, Animate with text, 8 פריימים). **7 האחרים (5.12):** `POST /v2/animate-with-text-v3`, פריים העמידה של הכיוון כפריים ראשון וגם אחרון (לולאה סגורה), אותו פרומפט של שחר (בסקריפט), 8 פריימים, `no_background`, seed 7 | `tools/pixellab_idle_animate.py OUT 7 N NE E SE SW W NW` → `tools/make_photographer_idle.py OUT S=<ייצוא> N=OUT/grid_N.png …` | **56 יצירות** (8 לכיוון; כולל בדיקת SE). 500KB. קצב: `IDLE_FRAME_SEC` ב-`photographerIdle.ts` |
| `aistudio/photographer-seated.jpg`, `photographer-cutting.jpg` | הצלם יושב / חותך בעמדה | גיליונות ישנים (לפני PixelLab) | — | להחליף בסגנון PixelLab |
| `aistudio/Gemini_Generated_Image_…_9de06393.jpg` | גיליון הצלם הישן | Gemini | — | **גיבוי בלבד** — נטען רק אם שני הגיליונות למעלה נכשלו (2.2MB) |

## דמויות

| קובץ | מה | מקור | פרומפט / פרמטרים | עלות |
|---|---|---|---|---|
| `characters/dj-rotations.png` | דיג'יי, 8 סיבובים (S,SE,E,NE,N,NW,W,SW), תאים 168px | PixelLab `create-character-pro`, `create_with_style`, רפרנס = פריים S של הצלם (168) | "Israeli wedding DJ, adult man about 30, short dark hair and trimmed beard, big black over-ear headphones around his neck, fitted black t-shirt, black jeans, white sneakers, silver watch…", seed 21. **Character ID:** `63a31281-1084-4458-a9d4-6dcfd8d79340` | 25 |
| `characters/dj-anim2.png` | 3 שורות × 9 פריימים, תאים 236px, רגליים ב-y=201: מיקסר / זריקה / קיו באוזנייה | PixelLab `characters/animations`, `v3`, כיוון south, על הדמות למעלה | מיקסר: "both hands on a DJ mixer… seamless loop" (seed 5). זריקה: "raises his right arm high… throws forward… empty hands" (seed 9). קיו: "Both hands on the DJ controller… one headphone cup…" (seed 13 — יצא יד על האוזן) | 7 לכל אחת |
| `characters/guest-man-suit-rotations.png` | אורח בסיס: גבר בחליפה נייבי, 8 סיבובים (S,SE,E,NE,N,NW,W,SW), תאים 168px. **עוד לא מחובר למשחק** | PixelLab `create-character-pro`, `create_with_style`, רפרנס = פריים S של הצלם (168) | "Israeli wedding guest, adult man about 35, short dark hair, clean-shaven, navy blue slim-fit suit, white shirt, thin dark tie, brown leather shoes, relaxed standing pose", seed 21. **Character ID:** `464b5f8e-55b4-441a-9993-32e70bdcc031`. התמונות נשלפו מתשובת ה-job (`background-jobs/<id>` → `last_response.images`), כי backblaze.pixellab.ai חסום בסביבה; גיליון: `tools/make_rotation_sheet.py` | 25 |
| `aistudio/wedding-cast.png` | אורחים, חתן וכלה, משפחה (הגיליון הישן) | לפני PixelLab | — | **עדיפות #1 להחלפה** (ראו יומן) |

נפסלו (לא בריפו): מפיות "מתפוצצות" (v3, seed 5), אוזנייה בין כתף לאוזן (v3, seed 31).

## רכבים

| קובץ | מקור | פרמטרים | עיבוד | עלות |
|---|---|---|---|---|
| `aistudio/car-closed.png`, `car-open.png` | תמונות PixelLab של שחר (רכב הצלם) | — | `tools/make_car_sprites.py` (הסרת רקע משובץ ב-flood fill) | — |
| `aistudio/parked-{white,black-suv,red-hatch,silver-van,blue-hybrid,yellow-taxi,beige-sedan}.png` | רכבי האורחים במבט מאחור (חלק מהרכבים בחניה; השאר מלפנים). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` | "a <car>, parked, isometric 3/4 top-down view seen from the rear-left exactly like the reference car…", seed 7 (לבן) / 11 | `tools/make_parked_cars.py` (גרסה קודמת, לפני 22.11: פלט `parked-<name>.png`); `render/parkedCars.ts` (`rear: true` ב-`PARKED_CARS`) | 15 כל אחד |
| `aistudio/parked-front-{white,black-suv,red-hatch,silver-van,blue-hybrid,yellow-taxi,beige-sedan}.png` | רכבי האורחים בחניה, החזית אל הצופה (22.11; ביחד עם המבט מאחור). PixelLab `generate-with-style-v2`, רפרנס סגנון `room-sofa.png` + `bar.png` (רפרנס של רכב מועתק עם הזווית שלו — ניסיון אחד נשרף על זה) | "a modern <car> seen from the front: front view of the car, the headlights, grille, front bumper with license plate and the front windshield face the viewer at the bottom-left of the image, the rear is hidden at the top-right, isometric 3/4 top-down pixel art, parked, single car, no ground, no shadow", seed 11 | `tools/pixellab_style_jobs.py` (יצירה), `tools/make_parked_cars.py` (חיתוך; ל-SUV ולמונית: כתם לבן → צל); `render/parkedCars.ts` | 15 כל אחד, 135 כולל 2 ניסיונות |
| `aistudio/parked-front-{mazda-6,mazda-5,terios}.png` + `aistudio/parked-{mazda-6,mazda-5,terios}.png` | שלושה דגמים חדשים (רשימת שחר: Mazda 6, Mazda 5, Daihatsu Terios 2009), מבט מלפנים וגם מאחור. הטריוס בצבע Dark Red Mica (קוד R54), הגוון האדום של הטריוס. PixelLab `generate-with-style-v2`, רפרנס סגנון `room-sofa.png` + `bar.png` | "a white 2009 Mazda 6 sedan… / a dark grey metallic 2009 Mazda 5 compact minivan… / a 2009 Daihatsu Terios small boxy SUV in Dark Red Mica (R54)…" + "seen from the front … / seen from the rear: … tail lights … face the viewer at the bottom-left", seed 11 | `tools/pixellab_style_jobs.py`, `tools/make_parked_cars.py … new`; `render/parkedCars.ts` | 15 כל אחד, 90 |
| `aistudio/parked-front-{corolla-cross,sportage,tucson,elantra,octavia,i10,mazda-2,model-y}.png` + `aistudio/parked-{…}.png` | שמונה דגמים נפוצים בארץ (רשימת שחר, 23.11), מבט מלפנים וגם מאחור. PixelLab `generate-with-style-v2`, רפרנס סגנון `room-sofa.png` + `bar.png` | "a silver metallic 2023 Toyota Corolla Cross… / a dark grey metallic 2023 Kia Sportage… / a deep blue metallic 2023 Hyundai Tucson… / a white 2023 Hyundai Elantra Hybrid… / a grey metallic 2022 Skoda Octavia liftback… / a red 2022 Hyundai i10… / a white 2020 Mazda 2… / a pearl white 2025 Tesla Model Y… full-width light bar, no grille" + אותם סיומי "seen from the front …" / "seen from the rear: rear view of the car, the tail lights, rear bumper with license plate and the rear windshield face the viewer at the bottom-left…", seed 11 | `tools/pixellab_style_jobs.py`, `tools/make_parked_cars.py … new2311`; צבעים: `venueOutside.ts` (deck) + `carTint.ts` | 15 כל אחד, 240 (+120 שנשרפו: 6 עבודות אבדו ב-429 באמצע ההרצה — הסקריפט שומר עכשיו מזהי עבודות ומנסה שוב) |
| `aistudio/parked-front-wedding.png` | רכב החתן והכלה, לפי תמונה ששחר שלח (22.11): ג'יפ יוקרה לבן, זר ורדים לבנים על הגריל, טול לבן על מכסה המנוע, קישוטי ורדים על המראות ועל הידיות. מבט מלפנים בלבד, במקום השמור לזוג. PixelLab `generate-with-style-v2`, רפרנס סגנון `room-sofa.png` + `bar.png` | "a white luxury SUV wedding car decorated for a wedding: a large bouquet of white roses … on the front grille, sheer white tulle … draped in a V shape … small white rose corsages … on both side mirrors and on the door handles … unbranded" + "seen from the front…", seed 11 | חיתוך לתוכן; `venueOutside.ts` `PARKED_CARS` (`sprite: 'wedding'`), `render/parkedCars.ts` | 30 (נוצר גם מבט מאחור, לא בשימוש ולא בריפו) |

## חפצים ומבנים

| קובץ | מקור | פרמטרים | מיקום במשחק | עלות |
|---|---|---|---|---|
| `aistudio/chuppah-pool.png` | `generate-with-style-v2`, קנבס 448, רפרנס = 2 רכבים | "a Jewish wedding chuppah… round raised white marble stage… round turquoise water pool… white arched footbridge… toward the top-left", seed 17 (גרסה 2; seed 3 נפסלה) | `chuppahIsland.ts`: עוגן 223,298, 1:1, עמוד קדמי כשכבה נפרדת | 25 (+25 לגרסה שנפסלה) |
| `aistudio/bar.png` | `generate-with-style-v2`, רפרנס `car-closed.png` | "an elegant outdoor wedding cocktail bar… walnut wood front and a white marble top… backlit bottles and warm string bulbs", seed 7 | `venueProps.ts` `PROP_SPRITES.bar`, scale 0.95, גן קבלת הפנים | 15 |
| `aistudio/room-vanity.png` | שולחן איפור לכלה עם מראה מוארת וכיסא. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a bridal makeup vanity table in white and blush pink, a large mirror on top framed by glowing round light bulbs…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/room-sofa.png` | ספת קטיפה ורודה. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a luxurious blush-pink velvet loveseat sofa with gold legs…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/room-flowers.png` | זר על עמוד. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a tall white pedestal stand with a lush wedding flower arrangement of white roses and pink peonies…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| ~~`aistudio/room-sinks-mirror.png`~~ | **נמחק (18.11)** — הוחלף באי כיורים במרכז החדר (`room-island.png`) | — | — | 15 |
| `aistudio/room-accessible.png` | תא שירותים לנכים: אסלה, מאחזי יד, כיור נמוך. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "an accessible wheelchair restroom corner: white toilet with chrome grab bars, low wall-mounted sink…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/room-island.png` | אי כיורים כפול עם ברזים (במרכז חדר השירותים). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a freestanding white marble double-sided sink island with chrome faucets…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/room-dryer.png` | מייבש ידיים על הקיר. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a wall-mounted stainless steel hand dryer…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/room-plant.png` | עציץ קישוט (שירותים, מסדרון). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a decorative potted green plant in a white ceramic pot…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/station-table.png` | שולחן מתקפל לבן (שולחן העבודה בעמדת המגנטים, לפי תמונה ששחר שלח). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181), seed 7, מראה אופקית (הציר הארוך לאורך x) | "a single white plastic folding banquet table, long rectangular 6 foot table, smooth white top with rounded corners, dark gray metal folding legs, empty table top, isometric 3/4 top-down view…" | `tools/make_station_table.py`; `src/render/workstationDesk.ts` `STATION_TABLE` (s 0.56 ≈ 106×40, גובה ≈ 37) | 15 |
| `aistudio/chair-crossback-front.png`, `aistudio/chair-crossback-back.png` | כיסא עץ עם גב איקס וכרית בז' (סגנון כל הכיסאות באולם, לפי תמונה ששחר שלח). שני מבטים: מלפנים (פונה למטה-שמאלה) ומאחור (פונה למעלה-ימינה); מראה אופקית נותנת את שני הכיוונים האחרים. PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181), seed 7 | "a single wooden cross-back wedding chair (crossback bistro chair), honey-brown wood, X-shaped cross in the backrest, curved top rail… beige cushion on the seat, seen from the front-left / seen from behind…" | ניקוי `keep_big_parts` מ-`tools/make_room_props.py` + חיתוך; `src/render/workstationChair.ts` `CROSSBACK_CHAIR` (עוגן = מרכז ארבע הרגליים) | 30 |
| `aistudio/round-table.png` | שולחן עגול לאולם: מפה לבנה עד הרצפה, זר פרחים עם נרות במרכז, 8 מקומות ערוכים (צלחות, מפיות, סכו"ם, כוסות). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181), seed 21 (נבחר מתוך 2: seed 7 ו-21) | "a single round wedding banquet table for 8 guests, white floor-length tablecloth, elegant centerpiece… white and blush roses with greenery and tall glass candle holders with lit candles, 8 place settings…, no chairs, isometric 3/4 top-down view…" | ניקוי `keep_big_parts` + חיתוך; `src/render/hallTables.ts` `ROUND_TABLE` (עוגן = נקודת הרצפה מתחת למרכז, רדיוס 26) | 30 |
| `aistudio/hall-bar-side.png` | בר האולם (שלב 3 בעיצוב האולם): דלפק ארוך מעץ בצבע דבש עם פאנלים בצורת X כמו כיסאות ה-crossback, משטח שיש, ורדים, נרות, כוסות ובקבוקים. PixelLab `generate-with-style-v2`, רפרנסים `car-closed.png` + `round-table.png` + `chair-crossback-front.png`, seed 7 (נבחר מתוך 2: seed 7 ו-21), בלי מראה (הציר הארוך לאורך y, החזית לרחבה; 19.11 הועבר משמאל לרחבה — הקובץ הקודם hall-bar.png היה במראה ונמחק) | "a single long straight wedding reception bar counter for an elegant indoor banquet hall, very long and narrow… honey-brown wooden front panels decorated with X-shaped cross braces like crossback chairs, a white marble countertop… roses… candles… wine glasses… isometric 3/4 top-down view…, single object, no people, no floor, no shadow" | `tools/make_hall_bar.py`; `src/render/hallBar.ts` `HALL_BAR_SPRITE` (s = 170/228 ≈ 29×170, גובה ≈ 46), גאומטריה ב-`src/game/hallBar.ts` | 30 |
| `aistudio/room-stall.png` | תא שירותים (משמש פעמיים). PixelLab `generate-with-style-v2`, רפרנס `car-closed.png` (270×181) | "a single restroom toilet stall cubicle with light grey partition walls and a closed grey door…" + "isometric 3/4 top-down view… single object, no floor, no shadow", seed 7 | `tools/make_room_props.py` (ניקוי נקודות, חיתוך, מדידה); `venueRooms.ts` `ROOM_SPRITES` | 15 |
| `aistudio/dj-stage.png` | כנ"ל | "an empty raised wedding DJ stage platform… glowing cyan LED strip… two small steps", seed 7. **במראה אופקית** | `PROP_SPRITES.djStage`, scale 0.8 | 15 |
| `aistudio/dj-console.png` | כנ"ל | "a modern DJ booth console table… LED front panel faces the viewer on the bottom-left side", seed 7 | `PROP_SPRITES.djConsole`, scale 0.6 | 15 |

## תמונות רפרנס (מוצגות בחלונות, לא בעולם)

| קובץ | מה | איפה |
|---|---|---|
| `aistudio/images_2d9246ef.jpg` | מדפסת Mitsubishi | `MagnetWorkstationModal.tsx` |
| `aistudio/3507_100620211652394_138ea7bb.jpg` | חותך KW-triO | `MagnetWorkstationModal.tsx` |
| `aistudio/___-__-_______f37299ea.jpg` | לוח המגנטים | `MagnetBoardModal.tsx` |

## סה"כ יצירות PixelLab שנוצלו (נכון ל-23.11)

~1,500 מתוך 2,000 (נשארו ~501 ב-23.11). בדיקת יתרה: `GET https://api.pixellab.ai/v2/balance`.

## הוספת נכס חדש — צ'ק-ליסט

1. הערכת עלות ואישור של שחר לפני שליחה ל-PixelLab.
2. שמירת הפלט הגולמי מחוץ לריפו; עיבוד בסקריפט ב-`tools/` (חיתוך, מראה, גיליון).
3. שם קובץ חדש ב-`public/assets/…` (גרסה בשם אם מחליפים קובץ קיים).
4. מדידה: עוגן / פינת קרקע + אורכי צלעות → קבוע ב-`venueProps.ts` או במודול של האזור.
5. שורה בטבלה כאן: מקור, פרומפט, seed, עלות, סקריפט, מיקום.

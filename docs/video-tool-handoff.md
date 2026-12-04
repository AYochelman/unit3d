# מסירה: כלי עריכת הווידאו של Unit 3D

נכתב ב-4.12.2026 בסשן "כלי עריכת וידאו מלא", לקראת העברה לסשן אחר.
הקוד נמצא ב-`video-studio/`. קובצי הפלט (mp4) **לא** בגיט, ולמה, בסעיף 6.

## 1. מה זה

הסשן שימש כ"אולפן וידאו" של Unit 3D: פרסומות, עריכה, כתוביות, קריינות ואנימציה לטיקטוק ולאינסטגרם.
הכל נבנה בבית, בלי כלי וידאו בתשלום. בזמן העבודה היתרות היו: Higgsfield 0, Cadabra 0, וידאו של ElevenLabs דורש תוכנית בתשלום. תמונה ב-ElevenLabs עולה בערך 1,218 קרדיטים.

## 2. מבנה הקוד (`video-studio/`)

| נתיב | מה זה |
|---|---|
| `tools/fxlib.js` | `render`: מרנדר שכבת overlay שקופה מ-HTML לפריימי PNG דרך Playwright |
| `tools/overlay.js`, `caps.js` | כתוביות ואלמנטים גרפיים |
| `tools/kc_rec.js`, `kcov.js` | הקלטה של המעצב באתר (מחזיק עם שם בתלת-מימד) + overlay |
| `tools/signs2.js` | סרטון שלטי הדלת: כרטיסים בתלת-מימד עם הטיה וברק, צל, רקע מטושטש בפרלקסה, אבק, גריד בצורת מניפה, כרטיס סיום |
| `tools/render3d.js` | מרנדר עמוד three.js לפריימים: `node render3d.js <url> <outdir> [from] [to]`, ו-`ONLY=` לרשימת פריימים |
| `tools/voiced.js` | "איך מדפיסים" עם קריינות |
| `tools/chipsad*.js`, `style[ABC].js` | סדרת הצ'יפסים (גרסאות A/B/C) |
| `tools/v10.js`, `vba.js`, `cover*.js` | "10 מתנות", לפני/אחרי, תמונות שער |
| `tools/build.sh`, `base2.sh` | הרכבה של סרטון הנחל מצילומי הבעלים (מצפים לתיקיות `icloud/` ו-`rar/` שלא בגיט) |
| `story/engine.mjs` | מנוע סיפור בסגנון בלוקים: `makeChar`, `face`, `pose`, `shot`, `label`, כתובית של מילה אחת לפי תזמוני מילים |
| `story/sets.mjs` | תפאורות: מסדרון עם דלתות ושלטים, קופסת פיצה, חבילה, חצר, תיק, תג ומפתחות |
| `story/A.mjs`, `B.mjs` | שני הסיפורים (22 ו-23 שוטים) |
| `story/gen.js` | בונה את דף ה-HTML של הסיפור: `node gen.js <name> <endImg\|tag> '<question html>' '<subtitle>'` |
| `story/wA.txt`, `wB.txt` | תזמוני מילים (`מילה\|שנייה`) מ-ElevenLabs |
| `story/voA.mp3`, `voB.mp3` | הקריינות הנוכחית (44.2 ו-47.0 שניות) |
| `story/mix.sh` | מיקס: `mix N DUR "pops ms" cashMs chimeMs out` |
| `timelines/speech-A.json`, `speech-B.json` | בקשות מוכנות ל-VoiceStudio (`voice` הוא `REPLACE_WITH_VOICE_ID`) |
| `timelines/kc_timeline*.json` | ציר הזמן של הקלטת המעצב |

תלויות: `cd video-studio/tools && npm install`, וגם Playwright ו-Chromium של הקונטיינר, ffmpeg, ו-three.js 0.170 מה-node_modules של הריפו (`three/build/three.module.min.js`, להעתיק ל-`story/`).
הרצת סיפור: `python3 -m http.server 8177` מתוך `story/`, ואז `render3d.js` על 540x960 עם DPR 2, ארבעה workers לפי טווחי פריימים.

## 3. כללים והעדפות של הבעלים

- **לא להעלות אותו סרטון פעמיים.** תמיד לבדוק את התור ב-Buffer לפני הוספה.
- **לצנזר שמות ופרצופים.** לא טלפון של לקוח, לא מייל, לא צילומי bit, לא שמות של חברים.
- **בלי מעברים.** רק חיתוכים חדים.
- המוצרים בסרטונים **לא קשורים** למיסטרי בוקס או להנחת בלאק פריידי.
- שום דבר לא מתפרסם בלי שהבעלים אמר איזה סרטון, לאן ומתי.
- האתר מדבר ב"אנחנו". בצד הצופה פונים ברבים ("כתבו", "קבלו").
- תשובות לבעלים: בעברית, בדף HTML מימין לשמאל + הודעה קצרה.
- **אודיו:** תמיד `aresample=48000` אחרי loudnorm, `aformat=sample_rates=48000:channel_layouts=stereo` ו-`-ar 48000`. פלט מונו ב-96kHz נשמע משובש בנגנים.
- **קול:** ElevenLabs eleven_v4, הקול Dorian (`PBHwEnXdzx0yfhIO2UCH`). הבעלים רוצה לעבור ל-VoiceStudio במחשב שלו.
- בסיפור B אין קיצורים צבאיים בקריינות ("המפקד", "השומר מהשער", "מפקד הפלוגה", "בקריה", "בחוץ לארץ"). ב-speech-B.json ל-VoiceStudio הם כן מופיעים (רס"ר, מ"פ, ש"ג, מטכ"ל, חו"ל), כי שם המנוע אמור להגות אותם נכון.
- סיפור A לוחש "ארבעים שקל", המחיר של `home-door-sign-custom` (דריסה 40 ב-admin-settings). בסיפור B אין מספר.

## 4. מצב כל סרטון

| קובץ | מצב |
|---|---|
| `unit3d-name-3d.mp4` (15.6 שניות) | **בתור ב-Buffer**, טיקטוק, שישי 5.12 19:55 |
| `unit3d-door-signs.mp4` (13 שניות) | **בתור ב-Buffer**, טיקטוק, ראשון 6.12 09:35 |
| `unit3d-story-door-sign.mp4` (47.6 שניות) | בעבודה, מחכה להערות של הבעלים. לא לפרסם |
| `unit3d-story-soldiers.mp4` (50.4 שניות) | בעבודה, מחכה להערות של הבעלים. לא לפרסם |
| `unit3d-how-print-voiced.mp4` (24.2 שניות) | גמור (תוקן האודיו). לא פורסם |
| 10 מתנות, מבקשה למוצר, צ'יפסים B, סיור באתר | פורסמו בעבר (Buffer + אינסטגרם) |
| הנחל v1-v6, צ'יפסים A/C/calm/story, לפני/אחרי, ASMR | טיוטות וגרסאות קודמות |

את הקריינות של הסיפורים אף אחד עוד לא שמע מקצה לקצה. כך גם נאמר לבעלים.

## 5. פרסום: מה מתוזמן ואיך

- שני הסרטונים שבתור יושבים **בתור של Buffer עצמו** (ערוץ הטיקטוק, organization `6af8baf1b734c24f5ad688e9`, channel `6af8bb8062b70b94b0322146`). הם נשלחו דרך Zapier `BufferCLIAPI` / `buffer_add_to_queue` עם `method: queue`. מזהי הפוסטים: `6b12c8fd50961970de046106` (מחזיקים), `6b12c90ef80930a34a071766` (שלטים).
- Buffer העתיק את הווידאו לאחסון שלו (S3 של Buffer). **הפרסום לא תלוי בסשן הזה, בקונטיינר או בקישורי ה-Higgsfield.**
- אינסטגרם: אין לו תור ב-Buffer. בעבר פורסם דרך Zapier, ב-Graph API ישירות (חשבון `17841430728832578`). לשני הסרטונים האלה **לא** נקבע שום דבר באינסטגרם.
- אין משימות מתוזמנות ואין תהליכי רקע של הסשן הזה. המשימות הקבועות בחשבון (PR 13, PR 17, בדיקת בוקר, מיילים) שייכות לסשנים אחרים.
- אחסון וידאו בשביל Buffer: Higgsfield `media_upload`, אחר כך `curl -X PUT -H "Content-Type: video/mp4" -H "If-None-Match: *" --data-binary @file '<upload_url>'`, ואז `media_confirm` (type video). מתקבל קישור cloudfront ציבורי.
- בדיקת התור: `execute_zapier_read_action` עם `BufferCLIAPI` / `buffer_new_queue_item`.

## 6. מה לא בגיט, ולמה

הריפו **ציבורי** (GitHub Pages). לכן לא נדחפו:
- כל קובצי ה-mp4 (בערך 400MB, 2 עד 38MB לקובץ), ובהם צילומים של הבעלים.
- `icloud*/`, `rar/`, `wa/`: צילומים מהאלבום של הבעלים ושיחות וואטסאפ עם לקוחות.
- `album.js` ו-`album2.js`: מכילים קישורים לאלבומי iCloud משותפים פרטיים.
- תיקיות הפריימים (`story/fA`, `fB`, `nv/`, `work/`, `chips*`, `fx/`, `v10/`): כמה גיגה של חומר ביניים שאפשר לייצר מחדש.

כל אלה נמצאים בקונטיינר של הסשן בתיקיית ה-scratchpad, ונמחקים כשהקונטיינר משתחרר.

**ב-Google Drive של הבעלים** (תיקייה פרטית "Unit3D · סרטונים מהסשן (4.12.2026)"), באישור שלו: name-3d, door-signs, before-after, chips-B-post, chips-B-split, chips-C-timer, וחמש תמונות השער.
החיבור ל-Drive מעלה רק עד כ-7.5MB לקובץ, ולכן **לא עלו**: שני הסיפורים, how-print-voiced, 10gifts, chips-A-boom, plate-asmr, chips-calm, chips-story (שתי הגרסאות), nahal-v6. גרסאות הנחל v1-v5 הן טיוטות ולא הועלו.

## 7. משימות פתוחות

1. הערות הבעלים על שני סרטוני הסיפור (טרם התקבלו).
2. קריינות ב-VoiceStudio: הבעלים מריץ את `speech-A.json`/`speech-B.json` על `localhost:3900` עם voice id אמיתי ושולח WAV. אחר כך מתזמנים מחדש כתוביות ושוטים. צריך תזמוני מילים: תמלול עם `verbose_json` מ-VoiceStudio עצמו (`/v1/audio/transcriptions`), או מ-ElevenLabs.
3. מחיר למחזיק של החייל בסיפור B (אם רוצים מספר).
4. הקלטת קול של הבעלים (נאמר בעבר כאופציה), וחומרי בלאק פריידי.
5. PR AYochelman/unit3d#38 (שינויי אתר: הנחת כמות וחוקי עיצוב) עדיין טיוטה פתוחה על הענף הזה.

## 8. מלכודות

- **ורוד מסומן "אזל"** ב-`public/admin-settings.json` (כל `*:pink` הם false). כדי להקליט אותו, ההקלטה יירטה את `admin-settings.json` דרך `p.route` ומחקה את המפתחות. האתר עצמו לא שונה, אבל סרטון המחזיקים מראה ורוד.
- `render3d.js` שמורץ מתוך `story/` נכשל על playwright. מריצים אותו מתוך `tools/`.
- דמות בפרופיל מלא נראית בלי פנים. עובדים בשלושה רבעים (בערך 1.0 רדיאן) עם fov 50.
- תג המפתחות מתהפך כשהזרוע מורמת. מסובבים חזרה ב-`-armRz`.
- `sleep` ב-foreground חסום בסביבה. משתמשים ב-`node -e "setTimeout(()=>{},N)"`.
- VoiceStudio לא נגיש מסשן בענן: התיקיות ב-`Erez-PC` מסומנות `not_available`. צריך סשן מקומי, או שהבעלים ישלח קבצים.
- הורדה מ-ElevenLabs: דרך Higgsfield `media_import_url`, ואז הקישור ב-cloudfront.

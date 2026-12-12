# PrepNova IELTS — saytni joylash bo'yicha qo'llanma

Bu qo'llanma saytni internetga chiqarish uchun kerakli qadamlarni tartib bilan beradi.
Texnik tafsilotlar [DEPLOYMENT.md](DEPLOYMENT.md) faylida (ingliz tilida).

## 0. Kerakli hisoblar

| Xizmat | Nima uchun | Narxi |
|---|---|---|
| Domen (masalan, `.uz` yoki `.com`) | Sayt manzili | yiliga ~$10–15 |
| GitHub | Kodni saqlash, Vercel shu yerdan oladi | bepul |
| Vercel | Saytni ishga tushirish | Hobby bepul; pullik xizmat sotilsa Pro ~$20/oy |
| Neon yoki Supabase | PostgreSQL baza | bepul tarif bilan boshlash mumkin |
| Cloudflare R2 | Audio va rasmlar (~2.1 GB) | bepul 10 GB, chiqish trafigi bepul |
| Supabase Storage (muqobil) | Audio va rasmlar | bepul 1 GB; 2 GB+ uchun Pro ~$25/oy |
| Resend | Email (tasdiqlash, parol tiklash) | 3000 xat/oy bepul |
| Cloudflare Turnstile | Botlardan himoya (captcha) | bepul |
| Telegram bot | Xatolar haqida xabar | bepul |
| Google Cloud | "Google orqali kirish" (ixtiyoriy) | bepul |
| OpenAI | Writing/Speaking AI baholash (ixtiyoriy) | ishlatilganiga qarab |

## 1. Kodni GitHub'ga yuklash

Barcha o'zgarishlarni commit qilib, `git push` qiling. Vercel kodni GitHub'dan oladi.

## 2. Baza (Neon yoki Supabase) Set up my agent to work with Neon by following the instructions at https://neon.com/prompts/agent-setup.md

1. Yangi PostgreSQL loyiha oching (UTF8 kodlash avtomatik bo'ladi).
2. Ikki manzil oling:
   - **pooled** URL — Vercel uchun (`DATABASE_URL`)
   - **direct** URL — migratsiya va ko'chirish uchun
3. O'z kompyuteringizdan, direct URL bilan:

```powershell
$env:DATABASE_URL="postgresql://...direct..."
npx prisma migrate deploy
$env:SEED_ADMIN_EMAIL="siz@domeningiz.uz"; $env:SEED_ADMIN_PASSWORD="kamida-12-belgili-kuchli-parol"
npm run seed
```

Demo akkauntlar (`admin@prepnova.test`, `student@prepnova.test`) productionda yaratilmaydi.

## 3. Fayl saqlash (Cloudflare R2)

1. Domeningizni Cloudflare'ga ulang (Cloudflare'dan sotib olsangiz, o'zi ulanadi).
2. Cloudflare → R2 → yoqing, so'ng `prepnova-uploads` nomli bucket yarating.
3. Bucket → Settings → Custom Domains → `media.domeningiz.com` ni ulang.
   Bu `R2_PUBLIC_URL` bo'ladi: `https://media.domeningiz.com`.
4. R2 → Manage API tokens → Create API token: ruxsat **Object Read & Write**,
   faqat `prepnova-uploads` bucket. Access Key ID, Secret Access Key va
   Account ID ni oling. Bu kalitlarni hech kimga bermang.
5. Bucket → Settings → CORS policy (admin brauzerdan katta fayl yuklashi uchun):

```json
[
  {
    "AllowedOrigins": ["https://domeningiz.com"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type", "x-upsert"],
    "MaxAgeSeconds": 3600
  }
]
```

Supabase Storage'ni ishlatmoqchi bo'lsangiz (muqobil): `prepnova-uploads` nomli
**public** bucket yarating, Project Settings → API'dan `SUPABASE_URL` va
`service_role` kalitini oling, `STORAGE_PROVIDER=supabase` qo'ying.

## 4. Lokal testlar va audiolarni ko'chirish

Lokal baza ishlab turgan holda (`npm run dev`), PowerShell'da:

```powershell
$env:R2_ACCOUNT_ID="..."
$env:R2_ACCESS_KEY_ID="..."
$env:R2_SECRET_ACCESS_KEY="..."
$env:R2_BUCKET="prepnova-uploads"
$env:R2_PUBLIC_URL="https://media.domeningiz.com"

# 1) 2.1 GB audio va rasmlarni yuklash (avval --dry-run bilan tekshiring)
npm run migrate:production -- upload-files --dry-run
npm run migrate:production -- upload-files

# 2) Testlarni production bazaga ko'chirish
$env:SOURCE_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/prepnova_ielts"
$env:TARGET_DATABASE_URL="postgresql://...direct..."
npm run migrate:production -- copy-content --dry-run
npm run migrate:production -- copy-content
```

- Audio havolalari avtomatik `R2_PUBLIC_URL` manziliga almashtiriladi.
- R2 sozlamalari bo'lsa skript R2'ni tanlaydi; Supabase uchun `--storage=supabase` qo'shing.
- R2'da bor fayllar qayta yuklanmaydi, shuning uchun yangi Writing testlarini
  lokal qo'shgandan keyin ikkala buyruqni yana ishga tushirsangiz bo'ladi.
- Foydalanuvchilar, urinishlar, to'lovlar **ko'chirilmaydi** — faqat kontent.
- Ikkala buyruqni qayta ishga tushirish xavfsiz (dublikat bo'lmaydi).
- Faqat nashr qilingan testlar kerak bo'lsa: `--published-only`.

## 5. Email (Resend)

1. resend.com'da domeningizni qo'shing va DNS yozuvlarini (SPF, DKIM) kiriting.
2. `RESEND_API_KEY` va `EMAIL_FROM="PrepNova <no-reply@domeningiz.uz>"`.

Email sozlansa, yangi foydalanuvchilar **emailini tasdiqlamaguncha kira olmaydi**.
Bu soxta akkauntlarga qarshi himoya. Eski akkauntlar avtomatik tasdiqlangan hisoblanadi.

## 6. Captcha (Cloudflare Turnstile)

Cloudflare → Turnstile → Add site → domeningiz. Ikki kalit:
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` va `TURNSTILE_SECRET_KEY`.
Ro'yxatdan o'tish va parol tiklash sahifalarida "men robot emasman" tekshiruvi chiqadi.

## 7. Xatolar haqida Telegram xabari

1. Telegram'da @BotFather → `/newbot` → token oling (`TELEGRAM_ALERT_BOT_TOKEN`).
2. Botga yozing, so'ng `https://api.telegram.org/bot<TOKEN>/getUpdates` dan
   `chat.id` ni oling (`TELEGRAM_ALERT_CHAT_ID`).

Serverda xato bo'lsa yoki to'lov callback'i yiqilsa, shu chatga xabar keladi.

## 8. Google orqali kirish (ixtiyoriy)

Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web).
Authorized redirect URI: `https://domeningiz.uz/api/auth/callback/google`.
`GOOGLE_CLIENT_ID` va `GOOGLE_CLIENT_SECRET` ni kiriting.

## 9. Vercel

1. vercel.com → Add New Project → GitHub repo → **Root Directory: `prep-nova-ielts`**.
2. Environment Variables'ga hammasini kiriting (ro'yxat `.env.example` da):
   - `DATABASE_URL` (pooled), `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL` (`https://domeningiz.uz`)
   - `NEXTAUTH_SECRET` — `openssl rand -base64 32` yoki istalgan 32+ belgili tasodifiy matn
   - `STORAGE_PROVIDER=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
     `R2_BUCKET`, `R2_PUBLIC_URL` (Supabase bo'lsa: `STORAGE_PROVIDER=supabase`, `SUPABASE_*`)
   - `RESEND_API_KEY`, `EMAIL_FROM`, `SUPPORT_EMAIL`
   - `LEGAL_OPERATOR_NAME` (kompaniya yoki YaTT nomi), `LEGAL_POLICY_EFFECTIVE_DATE` (`2026-12-15`)
   - Turnstile, Telegram, Google kalitlari
   - To'lov tizimi kalitlari (to'lov qarori qabul qilingach)
   - **`ALLOW_LOCAL_STORAGE` ni qo'shmang.**
3. Deploy. Build vaqtida sozlamalar avtomatik tekshiriladi — biror narsa yetishmasa,
   build xato bilan aniq sababni ko'rsatadi.
4. Settings → Domains → domeningizni ulang.
5. Ixtiyoriy: Analytics bo'limini yoqib, `ENABLE_VERCEL_ANALYTICS=true` qo'shing.

Sozlamalarni oldindan o'z kompyuteringizda tekshirish:

```powershell
$env:ENV_CHECK_MODE="production"; npm run env:check
```

## 10. Ishga tushgandan keyin tekshirish

1. `https://domeningiz.uz/api/health` → `"status":"ok"`.
2. Yangi email bilan ro'yxatdan o'ting → tasdiqlash xati keladi → havolani bosing → kiring.
3. "Parolni unutdim" orqali parolni tiklang.
4. Admin bilan kiring → katta (5 MB+) audio va PDF yuklab ko'ring.
5. Testni boshdan-oxir topshiring, natija va audio ishlashini tekshiring.
6. Telefonda ochib ko'ring.
7. Baza provayderida avtomatik backup yoqilganini tekshiring.

## Hali qaror kutayotgan masalalar

- **To'lov tizimi:** Stripe (chet el kompaniyasi kerak) yoki Payme/Click.
  Payme va Click uchun kod tayyor, lekin kalitlar berilmaguncha o'chiq turadi.
- **Huquqiy:** "IELTS" savdo belgisi va import qilingan test materiallarining
  mualliflik huquqi — yurist bilan tekshiring.
- **Til:** interfeys hozircha faqat ingliz tilida.

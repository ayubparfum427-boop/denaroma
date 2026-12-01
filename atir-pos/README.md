# Atir POS

Vite + React PWA. Lokal rejimda darhol ishlaydi (brauzer xotirasi), Supabase ulansa ko'p qurilmada sinxron bo'ladi.

## Ishga tushirish
npm install && npm run dev

## Birinchi kirish
Rahbar PIN: 1111, Xodim PIN: 2222 (Xodimlar bo'limida o'zgartiring!)
Kirish ekranida "Xodim" yoki "Rahbar" tanlanadi, so'ng PIN kiritiladi.

## Supabase (sinxron)
1. supabase.com da loyiha oching, SQL Editor'da `supabase.sql` ni ishga tushiring (butun fayl, bir marta).
2. Settings > API dan Project URL va anon key ni oling.
3. Vercel > Settings > Environment Variables: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, so'ng Redeploy.
4. Birinchi ochgan qurilma boshlang'ich ma'lumotni serverga yuklaydi (Rahbar PIN 1111), qolgan qurilmalar uni oladi.

Sinxronlash (`src/sync.js`): har sotuv/smena/mijoz/sozlama kaliti alohida qator, bir-birining ustidan yozmaydi.
Ombor qoldig'i serverda atomik hisoblagich (delta qo'shiladi), shuning uchun bir vaqtda sotuv ham to'g'ri hisoblanadi.
Internet uzilsa o'zgarishlar telefonda navbatda saqlanadi va ulanganda yuboriladi. Har 3 soniyada faqat yangilari olinadi.
Bitta yozuvni ikki kishi bir vaqtda tahrirlasa, oxirgi saqlagani qoladi (sotuv/ombor uchun bu muammo emas).

## Vercel
GitHub'ga yuklang, Vercel'da import qiling (Framework: Vite, build: npm run build, output: dist). `vercel.json` tayyor.
Supabase kalitlarini Environment Variables'ga qo'shgach **Redeploy** qiling (VITE_ o'zgaruvchilar build vaqtida o'qiladi).

## Xavfsizlik (muhim)
`supabase.sql` dagi `anon all` siyosati hamma narsaga ochiq: kimda anon kalit bo'lsa, PIN va bot tokenlarni o'qiy oladi.
Bu boshlang'ich/demo rejim uchun. Haqiqiy ishga tushirishdan oldin Supabase Auth yoki Edge Function orqali himoyalang.
PIN'lar hozircha ochiq matnda saqlanadi, 4 xonali PIN faqat ilova ichidagi qulf. Kuchli himoya uchun Supabase Auth kerak.

## Hisobot boti (Telegram)

Sozlamalar → Telegram bot → "📊 Hisobot boti": token va guruh/kanal ID kiritiladi.

- Xodim "Ishni tugatish" ni bossa, uning kunlik hisoboti avtomatik yuboriladi.
- Belgilangan vaqtda (standart 21:00) kunlik jamlanma va hali yuborilmagan sotuvchi hisobotlari yuboriladi.
  Bu ilova ochiq turgan qurilmada ishlaydi (brauzer vaqti bo'yicha, kuniga bir marta).
- Ilova yopiq bo'lsa ham kafolatli yuborish uchun serverda jadval kerak: Supabase Edge Function + `pg_cron`
  yoki Vercel Cron `app_state` jadvalidan savdolarni o'qib, `src/reports.js` dagi `totalText` mantig'i bilan
  Telegram `sendMessage` ni chaqiradi.

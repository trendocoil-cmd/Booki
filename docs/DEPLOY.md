# رفع Booki للإنترنت: GitHub ← Supabase ← Vercel

بالترتيب. كل خطوة بتاخد كم دقيقة.

---

## 1) GitHub

جوّا مجلد `app`:
```bash
git init
git add .
git commit -m "Booki v1"
git branch -M main
git remote add origin https://github.com/<user>/booki.git
git push -u origin main
```
> ملف `.gitignore` بيمنع رفع الأسرار (`.env`) وقاعدة البيانات المحلية. **لا ترفع أي ملف `.env`.**
> خلي الـ repository **Private**.

---

## 2) Supabase (قاعدة البيانات)

1. **New project**: Region: **Frankfurt (eu-central-1)**، أقرب لإسرائيل ولـ Vercel. احفظ كلمة سر قاعدة البيانات.
2. **SQL Editor → New query**: افتح الملف `supabase/schema.sql`، انسخ كل محتواه، الصق، واكبس **Run**.
   - بيعمل كل الجداول (16).
   - بيسكّر الـ API العام تبع Supabase عن الجداول (RLS)، يعني ولا حدا بيقدر يقرا البيانات من برا السيرفر.
3. **Connect** (فوق) → **Transaction pooler** → انسخ الرابط (port **6543**)، وبدّل `[YOUR-PASSWORD]` بكلمة السر. هاد هو `DATABASE_URL`.

> ⚠️ لا تشغّل `npm run db:seed` على قاعدة البيانات الحقيقية، هاد بس للتجربة.

---

## 3) Vercel

1. **Add New → Project** → اختار الـ repository من GitHub.
   - **Root Directory:** `app` (إذا رفعت المجلد اللي فوقه)
   - Framework: Next.js (بيعرفه لحاله)
2. **Environment Variables**: انسخ الأسماء من `.env.example` وعبّي القيم:

| المتغير | منين بجيبه |
|---|---|
| `DATABASE_URL` | Supabase، خطوة 2.3 |
| `OTP_SECRET` | نص عشوائي طويل: `openssl rand -hex 32` |
| `CRON_SECRET` | نص عشوائي طويل ثاني |
| `ADMIN_PHONES` | رقمك (إنت صاحب النظام) |
| `NEXT_PUBLIC_APP_URL` | عنوان الموقع، مثلاً `https://booki.co.il` |
| `TWILIO_*` | حساب Twilio (لكودات الدخول بالـ SMS) |
| `WHATSAPP_*` | Meta (خطوة 5) |
| `NEXT_PUBLIC_LEGAL_NAME` وأخواتها | تفاصيل الشركة لصفحات الخصوصية والشروط |

> ❌ **ما تحط `BOOKI_DEMO` ولا `SMS_DEV_MODE` أبدًا** على الموقع الحقيقي.

3. **Deploy**.
4. **Settings → Domains**: ضيف الدومين تبعك، وبعدها حدّث `NEXT_PUBLIC_APP_URL` واعمل Redeploy.

---

## 4) التذكيرات الأوتوماتيكية (كل 10 دقائق)

الطريقة المجانية من جوّا Supabase:
1. افتح `supabase/cron.sql`، وبدّل `YOUR-DOMAIN` و`YOUR_CRON_SECRET` (نفس قيمة `CRON_SECRET`).
2. **SQL Editor** → الصق → **Run**.
3. للفحص بعد 10 دقائق:
   ```sql
   select status_code, content from net._http_response order by created desc limit 5;
   ```
   لازم يطلع `200` و`{"ok":true,...}`.

> بديل: إذا عندك Vercel Pro، بتقدر تستعمل Vercel Cron بدل هاد.

---

## 5) واتساب (Meta WhatsApp Cloud API)

1. **developers.facebook.com** → Create App → نوع **Business** → ضيف منتج **WhatsApp**.
2. اربط رقم تلفون للمصلحة (رقم مش مسجّل على واتساب عادي).
3. **Business Settings → System users**: اعمل System User (Admin)، وأعطيه صلاحية على الـ App وحساب الواتساب. بعدها **Generate token** مع الصلاحيات `whatsapp_business_messaging` و`whatsapp_business_management`. هاد هو `WHATSAPP_TOKEN` (ما بينتهي).
4. **WhatsApp → API Setup**: انسخ **Phone number ID**، وهاد هو `WHATSAPP_PHONE_ID`.
5. **App settings → Basic → App secret**: هاد هو `WHATSAPP_APP_SECRET`.
6. اعمل القوالب الأربعة من `docs/whatsapp-templates.md` واستنى الموافقة.
7. اربط الـ Webhook (آخر الملف `docs/whatsapp-templates.md`).
8. Redeploy بـ Vercel بعد ما تحط المتغيرات.

لحد ما يكون واتساب موصول، النظام بيشتغل عادي، والرسائل بتنسجّل بس ("وضع تجربة") بلوحة صاحب النظام.

---

## 6) فحص أخير بعد الرفع

- [ ] `https://DOMAIN/` الصفحة الرئيسية بتفتح
- [ ] تسجيل دخول برقمك، بيوصل SMS، وبتفتح `/admin`
- [ ] افتح مصلحة تجربة، احجز دور من تلفون ثاني، بتوصل رسالة واتساب
- [ ] كبسة "بأكّد حضوري" بالتذكير، والدور بالكالندر بيصير عليه ✓
- [ ] `select * from cron.job_run_details order by start_time desc limit 3;` بيطلع succeeded

## تحديثات لاحقة لقاعدة البيانات

لما ينضاف تغيير جديد على الجداول (ملف جديد بـ `drizzle/`):
```bash
DATABASE_URL="<الرابط من Supabase>" npm run db:migrate
```
بيطبّق بس التغييرات الجديدة.

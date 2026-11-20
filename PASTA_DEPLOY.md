zzzzzzzzzzz# استقرار فرانت‌اند در پاستا

این راهنما فرانت‌اند React را به‌صورت یک تصویر عمومی Docker در پروژهٔ موجود پاستا منتشر می‌کند. بک‌اند در پروژهٔ جداگانه اجرا می‌شود.

## پیش‌نیازها

- Node.js 22.12 یا جدیدتر، Docker و CLI پاستا نصب باشند.
- با `docker login` و `paasta login` وارد حساب‌های خود شوید.
- مخزن عمومی `erfanaref/dooregard-frontend` در Docker Hub در دسترس باشد.
- آدرس API بک‌اند `https://doregard-back.neda1.paasta.app/api` باشد. اگر آدرس تغییر کرده است، مقدار آن را در دستور ساخت تغییر دهید.

## ساخت و انتشار تصویر

دستورها را از ریشهٔ پروژه اجرا کنید. برای هر انتشار یک برچسب جدید انتخاب کنید؛ نمونهٔ زیر از تاریخ و هش commit استفاده می‌کند.

```bash
cd frontend
npm ci
VITE_API_URL=https://doregard-back.neda1.paasta.app/api npm run build
docker build -t erfanaref/dooregard-frontend:20261120-b41be2f .
docker push erfanaref/dooregard-frontend:20261120-b41be2f
```

متغیرهای `VITE_*` هنگام اجرای `npm run build` در فایل‌های فرانت‌اند قرار می‌گیرند. تغییر آن‌ها در محیط اجرای پاستا تصویر موجود را تغییر نمی‌دهد؛ پس از تغییر تنظیمات، دوباره بسازید و منتشر کنید. `VITE_DEV_API_PROXY` فقط برای سرور توسعهٔ Vite است. متغیرهای نقشه در `frontend/.env.example` توضیح داده شده‌اند و می‌توان آن‌ها را هنگام ساخت تنظیم کرد. مقادیر `VITE_*` برای همهٔ بازدیدکنندگان قابل مشاهده‌اند؛ رازها را در آن‌ها قرار ندهید.

Dockerfile فایل‌های `dist` را با Nginx روی پورت `8080` سرو می‌کند. تنظیم Nginx درخواست مسیرهایی مانند `/planner` را به `index.html` برمی‌گرداند. فایل `.dockerignore` محتویات غیرلازم، از جمله فایل‌های محیطی را وارد تصویر نمی‌کند.

## استقرار پروژهٔ موجود

```bash
paasta deploy --image erfanaref/dooregard-frontend:20261120-b41be2f \
  --name doregard-frontend-image --port 8080 --plan basic --billing payg --yes
```

برچسب تصویر را با برچسب جدید مرحلهٔ قبل جایگزین کنید. `--port 8080` ضروری است؛ Nginx داخل این تصویر روی پورت ۸۰ گوش نمی‌دهد. فرمان بالا پروژهٔ موجود `doregard-frontend-image` را به‌روزرسانی می‌کند و از طرح `basic` با پرداخت مصرفی استفاده می‌کند.

برای بررسی وضعیت:

```bash
paasta status doregard-frontend-image
paasta deployments doregard-frontend-image
paasta logs doregard-frontend-image --tail 100
```

پس از آماده‌شدن، [فرانت‌اند](https://doregard-frontend-image.neda1.paasta.app/planner) را باز کنید. در ابزار شبکهٔ مرورگر بررسی کنید درخواست `/api/session/` به دامنهٔ بک‌اند می‌رود. ورود و یک عملیات معمول برنامه را نیز امتحان کنید. برای بازگشت به نسخهٔ قبلی، شناسهٔ استقرار قبلی را از فهرست استقرارها بردارید و دستور زیر را اجرا کنید:

```bash
paasta deployment rollback doregard-frontend-image --build BUILD_ID --yes
```

## اتصال به بک‌اند

در پروژهٔ بک‌اند، مبدأ فرانت‌اند باید در هر دو تنظیم `DJANGO_CORS_ALLOWED_ORIGINS` و `DJANGO_CSRF_TRUSTED_ORIGINS` وجود داشته باشد؛ مبدأ شامل `https://` و نام میزبان است، بدون مسیر و اسلش پایانی. برای فرانت‌اند فعلی مقدار آن `https://doregard-frontend-image.neda1.paasta.app` است. هنگام ویرایش، مبدأهای دیگری را که هنوز استفاده می‌شوند حفظ کنید. تنظیمات کوکی امن و HTTPS بک‌اند نیز باید فعال باشند. پس از تغییر دامنهٔ فرانت‌اند، این تنظیمات را به‌روز کنید و ورود را دوباره آزمایش کنید.

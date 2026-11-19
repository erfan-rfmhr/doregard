import { ArrowLeft, FileSpreadsheet, MapPin, Navigation, Route, Save, Truck } from "lucide-react";

const steps = [
  { icon: Truck, title: "ناوگان را آماده کنید", text: "در داشبورد برای هر خودرو نام، ظرفیت به تعداد بسته، هزینهٔ هر کیلومتر و هزینهٔ ثابت سفر را ثبت کنید. دستمزد ساعتی راننده برای همهٔ خودروها یکسان است.", link: "/dashboard", label: "رفتن به داشبورد" },
  { icon: MapPin, title: "نقاط را مشخص کنید", text: "در صفحهٔ برنامه‌ریزی «تعیین مبدأ» را انتخاب کنید و روی نقشه بزنید. سپس با «افزودن مقصد» توقف‌ها را اضافه کنید. نام و تعداد بستهٔ هر مقصد را در فهرست مقصدها ویرایش کنید." },
  { icon: Truck, title: "خودروهای برنامه را انتخاب کنید", text: "در بخش خودروهای برنامه، خودروهای در دسترس را تیک بزنید. مجموع ظرفیت انتخاب‌شده باید برای بسته‌ها کافی باشد و بسته‌های هر مقصد باید در یک خودرو جا شوند." },
  { icon: Route, title: "مسیرها را محاسبه کنید", text: "«بهینه‌سازی مسیرها» را زیر نقشه بزنید. گزارش زیر نقشه ترتیب توقف‌ها، بار، مسافت، زمان و هزینهٔ هر خودروی فعال را نشان می‌دهد. خودروها به مبدأ بازمی‌گردند." },
  { icon: Save, title: "نقشه و نتیجه را ذخیره کنید", text: "برای نگهداری نقاط، نام نقشه را وارد و «ذخیرهٔ نقشه» را انتخاب کنید. سپس می‌توانید نتیجهٔ محاسبه را ذخیره کنید. با انتخاب نقشهٔ ذخیره‌شده، نقاط بازیابی می‌شوند و نتایج قبلی آن در دسترس‌اند. نقشه های ذخیره شده هم از بخش برنامه ریزی و هم داشبورد در دسترس هستند." },
  { icon: FileSpreadsheet, title: "گزارش اکسل بگیرید", text: "در گزارش مسیرها «خروجی اکسل» را انتخاب کنید. فایل شامل خلاصه، مسیر خودروها و ترتیب توقف‌هاست." },
];

export default function Guide() {
  return <main className="container workspace guide">
    <div className="page-heading">
      <p className="eyebrow"><Navigation size={18} /> راهنمای استفاده از دوره گرد</p>
      <h1>از انتخاب نقاط تا گزارش مسیر</h1>
      <p>با این مراحل ناوگان و مقصدها را آماده کنید و برنامهٔ پخش را ببینید.</p>
      <a className="button primary guide-link" href="/planner">رفتن به برنامه‌ریزی <ArrowLeft size={18} /></a>
    </div>
    <div className="guide-steps">
      {steps.map(({ icon: Icon, title, text, link, label }, index) => <section className="surface section-pad guide-step" key={title}>
        <div className="guide-step-marker"><span className="feature-icon"><Icon size={23} /></span><span>{new Intl.NumberFormat("fa-IR").format(index + 1)}</span></div>
        <div><h2>{title}</h2><p>{text}</p>{link && <a href={link} className="guide-inline-link">{label} <ArrowLeft size={16} /></a>}</div>
      </section>)}
    </div>
    <section className="surface section-pad guide-cost">
      <p className="eyebrow">هزینهٔ سفر</p>
      <h2>هزینهٔ کل چطور محاسبه می‌شود؟</h2>
      <p>برای هر خودروی فعال، هزینهٔ مسافت و دستمزد زمان رانندگی با هزینهٔ ثابت همان خودرو جمع می‌شود.</p>
      <div className="cost-formula" aria-label="هزینهٔ هر خودرو برابر است با مسافت ضربدر هزینهٔ هر کیلومتر، به اضافهٔ زمان رانندگی ضربدر دستمزد ساعتی، به اضافهٔ هزینهٔ ثابت">
        <span>مسافت × نرخ کیلومتر</span><strong>+</strong><span>زمان رانندگی × دستمزد ساعتی</span><strong>+</strong><span>هزینهٔ ثابت خودرو</span>
      </div>
      <div className="cost-example">
        <h3>نمونه برای یک خودرو</h3>
        <p>۲۰ کیلومتر با نرخ ۵٬۰۰۰ تومان، به‌علاوهٔ ۲ ساعت رانندگی با دستمزد ساعتی ۵۰٬۰۰۰ تومان و هزینهٔ ثابت ۳۰٬۰۰۰ تومان</p>
        <strong>۱۰۰٬۰۰۰ + ۱۰۰٬۰۰۰ + ۳۰٬۰۰۰ = ۲۳۰٬۰۰۰ تومان</strong>
      </div>
      <p>هزینهٔ کل گزارش، جمع هزینهٔ خودروهای فعال است. هزینهٔ ثابت فقط برای خودروهای استفاده‌شده حساب می‌شود.</p>
    </section>
    <a className="button primary guide-link" href="/planner">رفتن به برنامه‌ریزی <ArrowLeft size={18} /></a>
  </main>;
}

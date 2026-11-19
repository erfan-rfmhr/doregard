import { useEffect, useRef } from "react";
import { ArrowLeft, FileSpreadsheet, MapPin, Route, Truck } from "lucide-react";
import { fa } from "./lib/utils";

const previewRoutes = [
  { points: [[472, 391], [415, 358], [404, 299], [325, 273], [308, 195], [234, 186], [186, 137]], tone: "primary" },
  { points: [[472, 391], [518, 346], [506, 288], [570, 247], [578, 181], [628, 151], [647, 97]], tone: "warning" },
  { points: [[472, 391], [535, 403], [580, 369], [654, 396], [711, 359], [771, 364]], tone: "preview-third" },
];
const landmarks = [
  { p: [186, 137], n: 1, tone: "primary" }, { p: [308, 195], n: 2, tone: "primary" },
  { p: [647, 97], n: 3, tone: "warning" }, { p: [570, 247], n: 4, tone: "warning" },
  { p: [771, 364], n: 5, tone: "preview-third" }, { p: [654, 396], n: 6, tone: "preview-third" },
];

function RouteIllustration() {
  const canvas = useRef(null);
  useEffect(() => {
    const context = canvas.current.getContext("2d");
    const styles = getComputedStyle(canvas.current);
    const color = (token) => styles.getPropertyValue("--" + token).trim();
    function line(points, stroke, width) {
      context.beginPath();
      points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
      context.strokeStyle = stroke;
      context.lineWidth = width;
      context.stroke();
    }
    context.lineCap = "round";
    context.lineJoin = "round";
    // Draw a stylized street plan for the product preview.
    for (let street = -5; street < 26; street++) {
      const y = street * 29;
      line([[0, y + 25], [150, y - 10], [290, y + 20], [470, y + 4], [660, y - 36], [900, y - 15]], color("map-street"), 2);
    }
    for (let street = -4; street < 39; street++) {
      const x = street * 29;
      line([[x + 8, 0], [x - 4, 110], [x + 23, 228], [x - 24, 382], [x - 8, 520]], color("map-street"), 2);
    }
    const arteries = [
      [[0, 182], [110, 173], [236, 207], [390, 189], [565, 125], [707, 112], [900, 148]],
      [[0, 443], [122, 391], [281, 386], [410, 338], [582, 349], [732, 314], [900, 338]],
      [[350, 0], [371, 121], [413, 211], [464, 319], [422, 449], [430, 520]],
      [[749, 0], [705, 138], [723, 241], [694, 352], [729, 520]],
      [[0, 64], [153, 90], [323, 67], [532, 86], [711, 46], [900, 75]],
      [[0, 308], [165, 281], [341, 325], [563, 294], [768, 237], [900, 269]],
    ];
    arteries.forEach((points) => line(points, color("map-artery"), 5));
    previewRoutes.forEach(({ points, tone }) => {
      context.globalAlpha = 0.25;
      line(points, color(tone), 12);
      context.globalAlpha = 1;
      line(points, color(tone), 4);
    });
  }, []);

  return (
    <div className="hero-visual" role="img" aria-label="تصویر شماتیک یک مبدأ و سه مسیر پخش روی نقشه">
      <canvas ref={canvas} width={900} height={520} />
      <div className="map-caption"><span /> نمونهٔ برنامهٔ پخش</div>
      {landmarks.map(({ p: [x, y], n, tone }) => (
        <span key={n} className="preview-pin" style={{ left: x / 9 + "%", top: y / 5.2 + "%", "--pin-color": `var(--${tone})` }}>{fa(n)}</span>
      ))}
      <span className="preview-depot" style={{ left: "52.44%", top: "75.19%" }}><MapPin size={21} /></span>
      <div className="map-legend">
        {previewRoutes.map(({ tone }, i) => <span key={tone}><i style={{ background: `var(--${tone})` }} />مسیر {fa(i + 1)}</span>)}
      </div>
    </div>
  );
}

const steps = [
  { icon: Truck, title: "ناوگان را تعریف کنید", text: "ظرفیت و هزینهٔ هر خودرو و دستمزد ساعتی راننده را ثبت کنید." },
  { icon: MapPin, title: "مقصدها را روی نقشه بگذارید", text: "مبدأ و توقف‌ها را مشخص کنید و نقشه را برای استفادهٔ دوباره ذخیره کنید." },
  { icon: FileSpreadsheet, title: "برنامهٔ پخش را تحویل بگیرید", text: "ترتیب توقف‌ها، زمان و هزینهٔ هر خودرو را ببینید و گزارش اکسل بگیرید." },
];

export default function Home({ href }) {
  return (
    <main className="home container">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><Route size={18} /> برنامه‌ریزی مسیر ناوگان</p>
          <h1>مسیر کمتر،<br /><em>تحویل بیشتر.</em></h1>
          <p className="lead">چیدن مسیرهای پخش با چند خودرو وقت‌گیر است. دوره گرد با در نظر گرفتن ظرفیت و هزینهٔ ناوگان، مقصدها را میان خودروها تقسیم می‌کند تا هزینهٔ پخش کمتر شود.</p>
          <div className="actions">
            <a className="button primary" href={href}>شروع برنامه‌ریزی <ArrowLeft size={18} /></a>
            <a className="button quiet" href="#how">دوره گرد چطور کار می‌کند؟</a>
          </div>
        </div>
        <RouteIllustration />
      </section>
      <section className="how" id="how">
        <h2>از نقشه تا برنامهٔ پخش</h2>
        <div className="steps">
          {steps.map(({ icon: Icon, title, text }) => <article className="surface" key={title}>
            <span className="feature-icon"><Icon size={23} /></span>
            <h3>{title}</h3><p>{text}</p>
          </article>)}
        </div>
      </section>
    </main>
  );
}

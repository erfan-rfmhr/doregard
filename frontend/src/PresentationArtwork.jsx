import { useEffect, useRef } from "react";
import { Coins, FileSpreadsheet, Flag, MapPin, Package, Truck, Warehouse } from "lucide-react";
import vanUrl from "./assets/presentation-van.webp";
import { Card } from "./components/ui/card";
import { fa, faNumber, formatToman } from "./lib/utils";

const depot = [288, 329];
const destinations = [
  { point: [102, 161], packages: 8 },
  { point: [227, 96], packages: 3 },
  { point: [479, 134], packages: 4 },
  { point: [489, 304], packages: 2 },
];
const [first, second, third, fourth] = destinations.map(({ point }) => point);
const fleetRoutes = [
  { points: [depot, [177, 325], [156, 237], first, [139, 116], second, [231, 208], [313, 251], depot], tone: "primary" },
  { points: [depot, [344, 304], [369, 205], [446, 181], third, [519, 210], fourth, [407, 356], depot], tone: "warning" },
];
const mapRoutes = {
  stops: [],
  fleet: fleetRoutes,
  firstOrder: [{ points: [depot, second, fourth, first, third, depot], tone: "warning" }],
  secondOrder: [{ points: [depot, first, second, third, fourth, depot], tone: "primary" }],
};

function drawLine(context, points, stroke, width) {
  context.beginPath();
  context.moveTo(...points[0]);
  points.slice(1).forEach((point) => context.lineTo(...point));
  context.strokeStyle = stroke;
  context.lineWidth = width;
  context.stroke();
}

function MapVisual({ mode, compact = false }) {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    const styles = getComputedStyle(canvas.current);
    const color = (token) => styles.getPropertyValue("--" + token).trim();
    ctx.clearRect(0, 0, 600, 416);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // A schematic street grid shared by every frame of the example.
    for (let street = -3; street < 18; street++) {
      const y = street * 27;
      drawLine(ctx, [[0, y + 35], [133, y + 10], [247, y + 18], [424, y - 29], [600, y - 7]], color("map-street"), 2);
    }
    for (let street = -3; street < 26; street++) {
      const x = street * 27;
      drawLine(ctx, [[x + 8, 0], [x - 11, 108], [x + 21, 217], [x - 19, 325], [x + 9, 416]], color("map-street"), 2);
    }
    const streets = [
      [[0, 180], first, [201, 167], [317, 151], [412, 110], third, [600, 149]],
      [[0, 332], [177, 325], depot, [407, 356], fourth, [600, 304]],
      [[204, 0], second, [231, 208], [313, 251], depot, [278, 416]],
      [[461, 0], third, [519, 210], fourth, [509, 416]],
      [[0, 80], [139, 116], second, [404, 71], [527, 49], [600, 68]],
      [[0, 269], [134, 231], [288, 221], [369, 205], [446, 181], [600, 230]],
    ];
    streets.forEach((points) => drawLine(ctx, points, color("map-artery"), 4));
    mapRoutes[mode].forEach(({ points, tone }) => {
      ctx.globalAlpha = 0.2;
      drawLine(ctx, points, color(tone), 12);
      ctx.globalAlpha = 1;
      drawLine(ctx, points, color(tone), compact ? 6 : 4.5);
    });
  }, [mode, compact]);

  const description = {
    stops: "نقشهٔ نمونه با یک مبدأ و چهار مقصد",
    fleet: "دو مسیر رنگی که از مبدأ مشترک آغاز می‌شوند و به آن بازمی‌گردند",
    firstOrder: "یک خودرو، مسیر بلندتر با ترتیب توقف ۲، ۴، ۱، ۳",
    secondOrder: "یک خودرو، مسیر کوتاه‌تر با ترتیب توقف ۱، ۲، ۳، ۴",
  }[mode];

  return (
    <div className={compact ? "presentation-map presentation-map-compact" : "presentation-map"} role="img" aria-label={description}>
      <canvas ref={canvas} width={600} height={416} aria-hidden="true" />
      <span className="presentation-depot" style={{ "--map-x": depot[0] / 6 + "%", "--map-y": depot[1] / 4.16 + "%" }}>
        <Warehouse aria-hidden="true" />
      </span>
      {destinations.map(({ point: [x, y] }, index) => (
        <span key={index} className="presentation-pin" style={{
          "--map-x": x / 6 + "%",
          "--map-y": y / 4.16 + "%",
          "--pin-tone": mode === "fleet" && index > 1 ? "var(--warning)" : "var(--primary)",
        }}>{fa(index + 1)}</span>
      ))}
    </div>
  );
}

function FleetLegend() {
  return (
    <div className="presentation-legend">
      <span><i className="presentation-route-dot" />خودروی ۱</span>
      <span><i className="presentation-route-dot" />خودروی ۲</span>
    </div>
  );
}

function RoutesPreview() {
  return (
    <Card className="presentation-map-card">
      <MapVisual mode="fleet" />
      <FleetLegend />
    </Card>
  );
}

function RouteComparison() {
  return (
    <div className="presentation-comparison">
      <Card className="presentation-map-card">
        <MapVisual mode="firstOrder" compact />
        <p className="presentation-comparison-caption"><i className="presentation-route-dot" />مسیر بلندتر</p>
      </Card>
      <Card className="presentation-map-card">
        <MapVisual mode="secondOrder" compact />
        <p className="presentation-comparison-caption"><i className="presentation-route-dot" />مسیر کوتاه‌تر</p>
      </Card>
    </div>
  );
}

function PlanInputs() {
  return (
    <Card className="presentation-map-card presentation-inputs">
      <MapVisual mode="stops" />
      <div className="presentation-input-columns">
        <div>
          <h2><Truck size={18} aria-hidden="true" /> ظرفیت ناوگان</h2>
          <dl>
            <div><dt>خودروی ۱</dt><dd>۱۴ بسته</dd></div>
            <div><dt>خودروی ۲</dt><dd>۶ بسته</dd></div>
          </dl>
        </div>
        <div>
          <h2><Package size={18} aria-hidden="true" /> بار مقصدها</h2>
          <dl>
            {destinations.map(({ packages }, index) => (
              <div key={index}><dt>مقصد {fa(index + 1)}</dt><dd>{fa(packages)} بسته</dd></div>
            ))}
          </dl>
        </div>
      </div>
    </Card>
  );
}

function RouteAssignment() {
  return (
    <Card className="presentation-map-card presentation-assignment">
      <MapVisual mode="fleet" />
      <div className="presentation-assignments">
        <div><i className="presentation-route-dot" /><span>خودروی ۱</span><strong>۱۱ از ۱۴ بسته</strong></div>
        <div><i className="presentation-route-dot" /><span>خودروی ۲</span><strong>۶ از ۶ بسته</strong></div>
      </div>
    </Card>
  );
}

function DeliveryReport() {
  const costs = [150000, 95000];
  return (
    <Card className="presentation-report">
      <div className="presentation-report-heading">
        <h2>نمونهٔ گزارش پخش</h2>
        <FileSpreadsheet size={26} aria-hidden="true" />
      </div>
      <table>
        <thead><tr><th scope="col">خودرو</th><th scope="col">مسافت</th><th scope="col">زمان</th><th scope="col">تومان</th></tr></thead>
        <tbody>
          <tr><th scope="row"><i className="presentation-route-dot" />خودروی ۱</th><td>۱۴ کیلومتر</td><td>۳۲ دقیقه</td><td>{faNumber(costs[0])}</td></tr>
          <tr><th scope="row"><i className="presentation-route-dot" />خودروی ۲</th><td>۹ کیلومتر</td><td>۲۱ دقیقه</td><td>{faNumber(costs[1])}</td></tr>
        </tbody>
      </table>
      <div className="presentation-total"><Coins size={19} aria-hidden="true" /><span>هزینهٔ کل نمونه</span><strong>{formatToman(costs[0] + costs[1])}</strong></div>
    </Card>
  );
}

function LiveDemoPreview() {
  return (
    <Card className="presentation-map-card">
      <MapVisual mode="stops" />
      <div className="presentation-demo-steps">
        <span><MapPin size={18} aria-hidden="true" /> یک مبدأ</span>
        <span><Truck size={18} aria-hidden="true" /> دو خودرو</span>
        <span><Flag size={18} aria-hidden="true" /> چهار توقف</span>
      </div>
    </Card>
  );
}

const artwork = [RoutesPreview, RouteComparison, PlanInputs, RouteAssignment, DeliveryReport, LiveDemoPreview];

export function SlideArtwork({ index }) {
  const Artwork = artwork[index];
  return <div className="presentation-artwork"><Artwork /></div>;
}

const roadStart = 0.09;
const roadEnd = 0.91;
const roadCurve = 2;
const roadBend = 0.17;
function stationPosition(index, total) {
  return roadStart + (roadEnd - roadStart) * index / (total - 1);
}

export function DriveProgress({ index, total }) {
  const canvas = useRef(null);
  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    const styles = getComputedStyle(surface);
    const color = (token) => styles.getPropertyValue("--" + token).trim();
    const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const ratio = window.devicePixelRatio || 1;
      const laneWidth = Math.max(20, width * 0.33);
      surface.width = Math.round(width * ratio);
      surface.height = Math.round(height * ratio);
      ctx.scale(ratio, ratio);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      function pointAt(progress) {
        const x = width * (0.5 + roadBend * Math.sin(progress * roadCurve * 2 * Math.PI));
        return [x, height * progress];
      }

      const points = Array.from({ length: 141 }, (_, i) => pointAt(i / 140));
      drawLine(ctx, points, color("border"), laneWidth);
      drawLine(ctx, points, color("popover"), laneWidth - 2);
      ctx.setLineDash([8, 10]);
      drawLine(ctx, points, color("input"), 1.5);
      ctx.setLineDash([]);

      for (let station = 0; station < total; station++) {
        const point = pointAt(stationPosition(station, total));
        ctx.beginPath();
        ctx.arc(...point, Math.min(6, width * 0.065), 0, 2 * Math.PI);
        ctx.fillStyle = color("background");
        ctx.fill();
        ctx.strokeStyle = color(station === total - 1 ? "primary" : "brand");
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
    resize.observe(surface);
    return () => resize.disconnect();
  }, [total]);

  return (
    <div className="presentation-road" aria-hidden="true">
      <canvas ref={canvas} />
      <div className="presentation-van-position" style={{
        "--road-progress": stationPosition(index, total),
        "--road-angle": roadCurve * 360 + "deg",
        "--road-bend": roadBend * 100 + "%",
      }}>
        <img className="presentation-van" src={vanUrl} width="107" height="192" alt="" draggable="false" />
      </div>
    </div>
  );
}

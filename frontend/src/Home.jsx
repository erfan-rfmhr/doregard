import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowDown, ArrowLeft } from "lucide-react";
import { Button } from "./components/ui/button";
import { Pagination } from "./components/ui/pagination";
import { DriveProgress, SlideArtwork } from "./PresentationArtwork";
import { fa } from "./lib/utils";
import "./presentation.css";

const slides = [
  {
    title: "مسیر کمتر، تحویل بیشتر",
    description: "برنامه‌ریزی مسیر ناوگان پخش",
  },
  {
    title: "مسئلهٔ فروشندهٔ دوره‌گرد",
    description: "یک خودرو از مبدأ حرکت می‌کند، به هر مقصد یک بار سر می‌زند و به مبدأ برمی‌گردد.",
    question: "کدام ترتیب، مسیر را کوتاه‌تر می‌کند؟",
  },
  {
    title: "از یک فروشنده تا یک ناوگان",
    description: "برای تقسیم سفارش‌ها بین خودروها، مبدأ، مقصدها و تعداد بسته‌ها را روی نقشه وارد می‌کنیم و ظرفیت و هزینهٔ هر خودرو را مشخص می‌کنیم.",
  },
  {
    title: "مسیر هر خودرو چطور چیده می‌شود؟",
    description: "دوره گرد با فاصله و زمان رانندگی در شبکهٔ خیابان‌ها و با توجه به ظرفیت و هزینهٔ ناوگان، مقصدها را تقسیم می‌کند و ترتیب توقف‌ها را می‌چیند.",
  },
  {
    title: "در پایان چه تحویل می‌گیریم؟",
    description: "ترتیب توقف‌ها، مسافت، زمان رانندگی و هزینهٔ هر خودرو را روی نقشه و در گزارش اکسل ببینید.",
  },
  {
    title: "حالا یک مسیر بسازیم",
    description: "همان مبدأ، دو خودرو و چهار مقصد را در خود برنامه امتحان کنیم.",
  },
];

function canScrollPage(direction) {
  const { scrollTop, scrollHeight, clientHeight } = document.scrollingElement;
  return direction > 0 ? scrollTop + clientHeight < scrollHeight - 1 : scrollTop > 1;
}

function useSlideNavigation(goBy) {
  const move = useEffectEvent(goBy);

  useEffect(() => {
    let wheelTime = -Infinity;
    let wheelDirection = 0;
    let wheelDistance = 0;
    let wheelAction;
    let touchStart;

    function onWheel(event) {
      const { deltaX, deltaY, deltaMode } = event;
      if (event.ctrlKey || Math.abs(deltaX) >= Math.abs(deltaY)) return;

      const direction = Math.sign(deltaY);
      const idle = event.timeStamp - wheelTime > 160;
      wheelTime = event.timeStamp;
      if (idle || wheelDirection !== direction) {
        wheelDirection = direction;
        wheelDistance = 0;
        wheelAction = undefined;
      }
      if (wheelAction === "slide") {
        event.preventDefault();
        return;
      }
      if (canScrollPage(direction)) {
        // Let this gesture finish scrolling the content before moving slides.
        wheelAction = "scroll";
        return;
      }
      event.preventDefault();
      if (wheelAction === "scroll") return;
      const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? window.innerHeight : 1;
      wheelDistance += Math.abs(deltaY) * unit;
      if (wheelDistance >= 32) {
        wheelAction = "slide";
        move(direction);
      }
    }

    function onKeyDown(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable ||
        event.target.matches("input, textarea, select"))) return;
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      event.preventDefault();
      if (!event.repeat) move(event.key === "ArrowDown" ? 1 : -1);
    }

    function onTouchStart(event) {
      touchStart = undefined;
      if (event.touches.length !== 1) return;
      const { clientX, clientY } = event.touches[0];
      touchStart = { x: clientX, y: clientY, canScrollDown: canScrollPage(1), canScrollUp: canScrollPage(-1) };
    }

    function onTouchEnd(event) {
      if (!touchStart || event.touches.length) return;
      const { clientX, clientY } = event.changedTouches[0];
      const delta = touchStart.y - clientY;
      const canScroll = delta > 0 ? touchStart.canScrollDown : touchStart.canScrollUp;
      if (!canScroll && Math.abs(delta) >= 44 && Math.abs(delta) > Math.abs(touchStart.x - clientX)) {
        move(Math.sign(delta));
      }
      touchStart = undefined;
    }

    function onTouchCancel() {
      touchStart = undefined;
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchCancel);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
    };
  }, []);
}

export default function Home() {
  const [{ index, direction }, setSlide] = useState({ index: 0, direction: 1 });
  const presentation = useRef(null);
  const content = useRef(null);
  const slide = slides[index];
  function goBy(step) {
    const next = index + step;
    if (next < 0 || next >= slides.length) return;

    if (content.current.contains(document.activeElement)) {
      presentation.current.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    setSlide({ index: next, direction: step });
  }
  useSlideNavigation(goBy);

  return (
    <main className="presentation container" ref={presentation} tabIndex={-1} aria-label="ارائهٔ دوره گرد">
      <div className="presentation-layout">
        <div className="presentation-stage" ref={content}>
          <section key={index} className="presentation-slide" aria-labelledby="presentation-title"
            style={{ "--slide-direction": direction }} data-slide={index + 1}>
            <div className="presentation-copy">
              <h1 id="presentation-title">
                {index === 0 ? <>مسیر کمتر،<br /><em>تحویل بیشتر</em></> : slide.title}
              </h1>
              <p>{slide.description}</p>
              {slide.question && <strong>{slide.question}</strong>}
              {index === slides.length - 1 && (
                <Button href="/planner" size="lg" className="presentation-cta">
                  رفتن به برنامه‌ریزی <ArrowLeft size={22} aria-hidden="true" />
                </Button>
              )}
            </div>
            <SlideArtwork index={index} />
          </section>
        </div>
        <DriveProgress index={index} total={slides.length} />
      </div>
      <footer className="presentation-footer">
        <Pagination page={index + 1} total={slides.length} onChange={(page) => goBy(page - index - 1)} />
        {index === 0 && (
          <p className="presentation-hint">
            <ArrowDown size={18} aria-hidden="true" />
            <span className="presentation-key-hint">اسکرول یا کلید ↓ برای اسلاید بعد</span>
            <span className="presentation-touch-hint">صفحه را به بالا بکشید</span>
          </p>
        )}
      </footer>
      <span className="sr-only" role="status" aria-live="polite">
        اسلاید {fa(index + 1)} از {fa(slides.length)}، {slide.title}
      </span>
    </main>
  );
}

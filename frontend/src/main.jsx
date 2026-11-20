import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, BookOpen, Eye, EyeOff, LogIn, LogOut, Navigation, Truck, UserRound } from "lucide-react";
import "@fontsource-variable/vazirmatn";
import "./styles.css";
import { api } from "./api";
import Home from "./Home";
import Guide from "./Guide";
import { Brand, errorField, ErrorMessage, TextField } from "./ui";

const Profile = lazy(() => import("./Profile"));
const Fleet = lazy(() => import("./Fleet"));
const Planner = lazy(() => import("./Planner"));
const accountRoutes = ["/login", "/register"];
const privateRoutes = ["/planner", "/profile", "/dashboard"];

function Account({ register, onLogin }) {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    try {
      onLogin(await api(`/session/${register ? "register" : "login"}/`, { method: "POST", data }));
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container auth-wrap">
      <section className="surface auth-card">
        <Brand />
        <h1>{register ? "ساخت حساب" : "ورود به دوره گرد"}</h1>
        <p>{register ? "با ایمیل خود حساب بسازید و ناوگان را ثبت کنید." : "برای مدیریت ناوگان و نقشه‌ها وارد شوید."}</p>
        <form className="stack" onSubmit={submit}>
          <TextField label="ایمیل" name="email" type="email" dir="ltr" autoComplete="email" required error={errorField(error, "email")} />
          <TextField label="رمز عبور" name="password" type={visible ? "text" : "password"} dir="ltr"
            autoComplete={register ? "new-password" : "current-password"}
            endAddon={<button type="button" className="icon-button password-toggle" aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
            error={errorField(error, "password")}
          />
          <ErrorMessage error={errorField(error, "email") || errorField(error, "password") ? null : error} />
          <button className="button primary" disabled={busy}>{busy ? "در حال بررسی…" : register ? "ساخت حساب" : "ورود"} <ArrowLeft size={18} /></button>
        </form>
        <p className="auth-switch">{register ? "حساب دارید؟" : "حساب ندارید؟"} <a href={register ? "/login" : "/register"}>{register ? "وارد شوید" : "ثبت‌نام کنید"}</a></p>
      </section>
    </main>
  );
}

function App() {
  const [page, setPage] = useState(window.location.pathname);
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState(null);
  const [logoutBusy, setLogoutBusy] = useState(false);

  function navigate(path, replace = false) {
    window.history[replace ? "replaceState" : "pushState"]({}, "", path);
    setPage(path);
    window.scrollTo(0, 0);
  }

  async function loadSession() {
    setSessionError(null);
    try {
      setSession(await api("/session/"));
    } catch (error) {
      setSessionError(error);
    }
  }

  useEffect(() => {
    loadSession();
    function pop() {
      setPage(window.location.pathname);
    }
    function link(event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const anchor = event.target.closest("a[href]");
      if (!anchor || anchor.target || anchor.download || anchor.origin !== window.location.origin || anchor.hash || anchor.search) return;
      event.preventDefault();
      navigate(anchor.pathname);
    }
    window.addEventListener("popstate", pop);
    window.addEventListener("session-expired", loadSession);
    document.addEventListener("click", link);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("session-expired", loadSession);
      document.removeEventListener("click", link);
    };
  }, []);

  const email = session?.email;
  useEffect(() => {
    if (!session) return;
    if (!email && privateRoutes.includes(page)) navigate("/login", true);
    if (email && accountRoutes.includes(page)) navigate("/planner", true);
  }, [session, email, page]);

  async function signOut() {
    setLogoutBusy(true);
    setSessionError(null);
    try {
      setSession(await api("/session/logout/", { method: "POST" }));
      navigate("/");
    } catch (error) {
      setSessionError(error);
    } finally {
      setLogoutBusy(false);
    }
  }

  function signedIn(result) {
    setSession(result);
    navigate("/planner", true);
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-row">
          <a href="/" aria-label="دوره گرد، صفحهٔ اصلی"><Brand /></a>
          <nav aria-label="ناوبری اصلی">
            {email ? <>
              <a href="/planner" aria-current={page === "/planner" ? "page" : undefined}><Navigation size={17} /> برنامه‌ریزی</a>
              <a href="/dashboard" aria-current={page === "/dashboard" ? "page" : undefined}><Truck size={17} /> داشبورد</a>
              <a href="/profile" aria-current={page === "/profile" ? "page" : undefined}><UserRound size={17} aria-hidden="true" /> پروفایل</a>
            </> : <a href="/" aria-current={page === "/" ? "page" : undefined}>خانه</a>}
            <a href="/guide" aria-current={page === "/guide" ? "page" : undefined}><BookOpen size={17} aria-hidden="true" /> راهنما</a>
          </nav>
          {email
            ? <button className="button quiet logout" onClick={signOut} disabled={logoutBusy}><LogOut size={17} /> خروج</button>
            : <a href="/login" className="button secondary"><LogIn size={17} /> ورود</a>}
        </div>
      </header>
      {sessionError && <div className="container session-feedback"><ErrorMessage error={sessionError} /><button className="button secondary" onClick={loadSession}>تلاش دوباره</button></div>}
      {page === "/" ? <Home href={email ? "/planner" : "/login"} />
        : page === "/guide" ? <Guide />
        : !session ? sessionError ? null : <main className="container workspace"><p role="status">در حال بررسی نشست…</p></main>
          : accountRoutes.includes(page) && !email ? <Account key={page} register={page === "/register"} onLogin={signedIn} />
            : email && privateRoutes.includes(page) ? <Suspense fallback={<main className="container workspace"><p role="status">در حال بارگذاری…</p></main>}>
              {page === "/profile" ? <Profile /> : page === "/dashboard" ? <Fleet /> : <Planner email={email} />}
            </Suspense>
              : privateRoutes.includes(page) || accountRoutes.includes(page) ? null
                : <main className="container workspace"><h1>صفحه پیدا نشد</h1><a className="button secondary" href="/">بازگشت به خانه</a></main>}
      {page === "/" && <footer className="site-footer"><div className="container"><Brand /><span>برنامه‌ریزی مسیر برای تیم‌های پخش</span></div></footer>}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);

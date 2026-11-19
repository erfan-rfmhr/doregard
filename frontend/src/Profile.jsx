import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { api } from "./api";
import { ErrorMessage } from "./ui";

const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" });

export default function Profile() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    api("/profile/").then((profile) => {
      if (active) setData(profile);
    }).catch((failure) => {
      if (active) setError(failure);
    });
    return () => { active = false; };
  }, [attempt]);

  return <main className="container workspace">
    <div className="page-heading">
      <p className="eyebrow"><UserRound size={18} /> حساب کاربری</p>
      <h1>پروفایل</h1>
    </div>
    {error ? <><ErrorMessage error={error} /><button className="button secondary" onClick={() => setAttempt(attempt + 1)}>تلاش دوباره</button></>
      : !data ? <p role="status">در حال بارگذاری پروفایل…</p>
        : <div className="profile-grid">
          <section className="surface section-pad">
            <h2>اطلاعات حساب</h2>
            <dl className="account-details">
              <div><dt>ایمیل</dt><dd dir="ltr">{data.email}</dd></div>
              <div><dt>تاریخ عضویت</dt><dd>{date.format(new Date(data.date_joined))}</dd></div>
            </dl>
          </section>

        </div>}
  </main>;
}

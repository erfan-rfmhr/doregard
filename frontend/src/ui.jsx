import { useEffect, useId, useRef } from "react";
import { AlertCircle, CheckCircle2, Route, X } from "lucide-react";
import { Field, Input } from "./Input";
import { en, fa } from "./lib/utils";

export function Brand() {
  return <span className="brand"><span className="brand-mark"><Route size={22} /></span>دوره گرد</span>;
}

export function TextField({ label, hint, error, ...props }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Input id={id} error={error} aria-describedby={error ? id + "-error" : undefined} {...props} />
    </Field>
  );
}

export function NumberField({ value, onChange, integer, grouped = false, ...props }) {
  const normalize = (text) => en(text).replaceAll("٫", ".").replace(/[٬,]/g, "");
  const format = (text) => {
    const parts = String(text).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
    return fa(parts.join("٫"));
  };

  return (
    <TextField
      {...props} value={grouped ? format(value) : value} required dir="ltr"
      inputMode={integer ? "numeric" : "decimal"}
      pattern={grouped
        ? integer ? "[۰-۹]+(٬[۰-۹]{3})*" : "[۰-۹]+(٬[۰-۹]{3})*(٫[۰-۹]{1,2})?"
        : integer ? "[0-9]+" : "[0-9]+([.][0-9]{1,2})?"}
      onChange={(event) => {
        const input = event.target;
        const raw = normalize(input.value);
        const position = normalize(input.value.slice(0, input.selectionStart)).length;
        onChange(raw);
        if (grouped) {
          const formattedPosition = format(raw.slice(0, position)).length;
          requestAnimationFrame(() => input.setSelectionRange(formattedPosition, formattedPosition));
        }
      }}
    />
  );
}

export function ErrorMessage({ error }) {
  return error && <div className="feedback error" role="alert"><AlertCircle size={18} />{error.message || error}</div>;
}

export function ErrorDialog({ error, onDismiss }) {
  const dialog = useRef(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog} className="error-dialog" role="alertdialog"
      aria-labelledby={titleId} aria-describedby={messageId} onClose={onDismiss}
    >
      <h2 id={titleId}><AlertCircle size={21} aria-hidden="true" /> خطا در برنامه‌ریزی</h2>
      <p id={messageId}>{error.message || error}</p>
      <form method="dialog"><button className="button primary">بستن</button></form>
    </dialog>
  );
}

export function errorField(error, key) {
  return Array.isArray(error?.fields?.[key]) ? error.fields[key][0] : undefined;
}

export const decimal = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

export function SuccessToast({ message, onDismiss }) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 5000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div className="success-toast" role="status" aria-live="polite">
      <CheckCircle2 size={20} aria-hidden="true" />
      <span>{message}</span>
      <button type="button" className="icon-button" aria-label="بستن پیام" onClick={onDismiss}><X size={17} /></button>
    </div>
  );
}

export function DeleteMapDialog({ map, onCancel, onConfirm }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="error-dialog" aria-labelledby="delete-map-title" aria-describedby="delete-map-description" onClose={onCancel}>
      <h2 id="delete-map-title">نقشه حذف شود؟</h2>
      <p id="delete-map-description">نقشهٔ «{fa(map.name)}» و نتایج ذخیره‌شدهٔ آن حذف می‌شوند.</p>
      <div className="saved-map-actions">
        <button type="button" className="button destructive-button" onClick={onConfirm}>حذف نقشه</button>
        <button type="button" className="button secondary" autoFocus onClick={() => dialog.current.close()}>انصراف</button>
      </div>
    </dialog>
  );
}


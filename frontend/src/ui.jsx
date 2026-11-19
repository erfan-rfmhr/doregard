import { useId } from "react";
import { AlertCircle, Route } from "lucide-react";
import { Field, Input } from "./Input";
import { en } from "./lib/utils";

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

export function NumberField({ value, onChange, integer, ...props }) {
  return (
    <TextField
      {...props} value={value} required dir="ltr"
      inputMode={integer ? "numeric" : "decimal"}
      pattern={integer ? "[0-9]+" : "[0-9]+([.][0-9]{1,2})?"}
      onChange={(event) => onChange(en(event.target.value).replaceAll("٫", ".").replaceAll("٬", ""))}
    />
  );
}

export function ErrorMessage({ error }) {
  return error && <div className="feedback error" role="alert"><AlertCircle size={18} />{error.message || error}</div>;
}

export function errorField(error, key) {
  return Array.isArray(error?.fields?.[key]) ? error.fields[key][0] : undefined;
}

export const decimal = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

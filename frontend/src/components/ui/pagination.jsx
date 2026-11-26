import { ChevronDown, ChevronUp } from "lucide-react";
import { fa } from "../../lib/utils";
import { Button } from "./button";

// VibeFarsi Pagination condensed to a counter and vertical slide controls.
export function Pagination({ page, total, onChange }) {
  return (
    <nav className="presentation-pagination" aria-label="ناوبری اسلایدها">
      <span aria-hidden="true">{fa(page)} از {fa(total)}</span>
      <Button size="icon" variant="outline" aria-label="اسلاید قبلی" aria-keyshortcuts="ArrowUp"
        disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronUp size={22} aria-hidden="true" />
      </Button>
      <Button size="icon" variant="outline" aria-label="اسلاید بعدی" aria-keyshortcuts="ArrowDown"
        disabled={page === total} onClick={() => onChange(page + 1)}>
        <ChevronDown size={22} aria-hidden="true" />
      </Button>
    </nav>
  );
}

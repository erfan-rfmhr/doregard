from io import BytesIO

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter


def append_row(sheet, data):
    sheet.append([ILLEGAL_CHARACTERS_RE.sub("", value) if isinstance(value, str) else value for value in data])
    # Treat user-entered names as text, even when they start with "=".
    for cell in sheet[sheet.max_row]:
        if isinstance(cell.value, str):
            cell.data_type = "s"


def workbook(report):
    book = Workbook()
    totals = book.active
    totals.title = "خلاصه"
    totals.append(["خودروهای فعال", "مسافت (کیلومتر)", "زمان رانندگی (دقیقه)", "هزینه (تومان)"])
    totals.append([len(report["routes"]), report["kilometers"], report["seconds"] / 60, report["cost"]])

    if report.get("baseline_cost") is not None:
        totals.cell(1, 5, "هزینهٔ مبنا (تومان)")
        totals.cell(1, 6, "تفاوت هزینه (تومان)")
        totals.cell(2, 5, report["baseline_cost"])
        totals.cell(2, 6, round(report["baseline_cost"] - report["cost"], 2))

    vehicles = book.create_sheet("مسیر خودروها")
    vehicles.append(["خودرو", "ظرفیت (بسته)", "بار (بسته)", "مسافت (کیلومتر)", "زمان رانندگی (دقیقه)", "هزینه (تومان)"])

    stops = book.create_sheet("ترتیب توقف‌ها")
    stops.append(["خودرو", "ترتیب", "نقطه", "عرض جغرافیایی", "طول جغرافیایی", "بسته"])

    for route in report["routes"]:
        append_row(vehicles, [
            route["vehicle"], route["capacity"], route["load"], route["kilometers"], route["seconds"] / 60, route["cost"],
        ])
        for order, stop in enumerate(route["stops"], 1):
            append_row(stops, [route["vehicle"], order, stop["name"], stop["lat"], stop["lng"], stop["demand"]])

    for sheet in book:
        sheet.sheet_view.rightToLeft = True
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions
        for cell in sheet[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="176B69")
        for column in sheet.columns:
            width = max(len(str(cell.value)) for cell in column)
            sheet.column_dimensions[get_column_letter(column[0].column)].width = min(52, max(14, width + 4))
    for sheet, columns in ((totals, "BCDEF"), (vehicles, "DEF")):
        for column in columns:
            for cell in sheet[column][1:]:
                cell.number_format = "#,##0.00"
    for column in "DE":
        for cell in stops[column][1:]:
            cell.number_format = "0.000000"

    stream = BytesIO()
    book.save(stream)
    stream.seek(0)
    return stream

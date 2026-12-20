import csv
import io
from datetime import date
from typing import Iterable

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer


def build_csv_bytes(headers: list[str], rows: Iterable[list]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(["" if v is None else str(v) for v in row])
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


def build_pdf_report(
    title: str,
    subtitle: str,
    headers: list[str],
    rows: list[list],
    summary_pairs: list[tuple[str, str]] | None = None,
    use_landscape: bool = True,
) -> bytes:
    buf = io.BytesIO()
    page_size = landscape(A4) if use_landscape else A4
    doc = SimpleDocTemplate(
        buf,
        pagesize=page_size,
        leftMargin=1.2 * cm,
        rightMargin=1.2 * cm,
        topMargin=1.4 * cm,
        bottomMargin=1.2 * cm,
        title=title,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "LibTitle",
        parent=styles["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#0F5132"),
        spaceAfter=4,
    )
    sub_style = ParagraphStyle(
        "LibSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#4B5563"),
        spaceAfter=10,
    )
    cell_style = ParagraphStyle(
        "Cell",
        parent=styles["Normal"],
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#1F2937"),
    )
    header_style = ParagraphStyle(
        "HeaderCell",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=10,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )

    story = [
        Paragraph(title, title_style),
        Paragraph(f"{subtitle} &nbsp;|&nbsp; Generated on {date.today().isoformat()}", sub_style),
    ]

    if summary_pairs:
        summary_data = [[f"{k}: {v}" for k, v in summary_pairs]]
        sum_table = Table(summary_data, colWidths=[(page_size[0] - 2.4 * cm) / len(summary_pairs)] * len(summary_pairs))
        sum_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#ECFDF5")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#065F46")),
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#A7F3D0")),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#A7F3D0")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ])
        )
        story.append(sum_table)
        story.append(Spacer(1, 10))

    table_data = [[Paragraph(h, header_style) for h in headers]]
    for r in rows:
        table_data.append([Paragraph("" if c is None else str(c), cell_style) for c in r])

    available_width = page_size[0] - 2.4 * cm
    col_w = available_width / max(len(headers), 1)
    table = Table(table_data, colWidths=[col_w] * len(headers), repeatRows=1)
    table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F5132")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8F6F1")]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#D1D5DB")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ])
    )
    story.append(table)

    doc.build(story)
    return buf.getvalue()

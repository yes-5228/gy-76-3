import csv
import io
from datetime import date
from flask import Blueprint, jsonify, request, Response

from ..services.attendance_service import check_in, list_attendance

attendance_bp = Blueprint("attendance", __name__)


def _parse_filters(args):
    filters = {}
    if args.get("student_id"):
        filters["student_id"] = args.get("student_id")
    if args.get("teacher_id"):
        filters["teacher_id"] = args.get("teacher_id")
    if args.get("course_name"):
        filters["course_name"] = args.get("course_name")
    if args.get("start_date"):
        filters["start_date"] = args.get("start_date")
    if args.get("end_date"):
        filters["end_date"] = args.get("end_date")
    if args.get("min_hours"):
        try:
            filters["min_hours"] = float(args.get("min_hours"))
        except ValueError:
            pass
    if args.get("max_hours"):
        try:
            filters["max_hours"] = float(args.get("max_hours"))
        except ValueError:
            pass
    return filters if filters else None


@attendance_bp.get("")
def index():
    filters = _parse_filters(request.args)
    records = list_attendance(filters)
    total_hours = round(sum(float(item["hours"]) for item in records), 2)
    return jsonify({"records": records, "total_hours": total_hours})


@attendance_bp.post("")
def create():
    try:
        record = check_in(request.get_json(silent=True) or {})
        return jsonify(record), 201
    except ValueError as error:
        return jsonify({"message": str(error)}), 400


@attendance_bp.get("/export")
def export_csv():
    filters = _parse_filters(request.args)
    records = list_attendance(filters)
    total_hours = round(sum(float(item["hours"]) for item in records), 2)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["签到日期", "学员姓名", "教师姓名", "课程", "课时", "备注"])
    for record in records:
        writer.writerow([
            record["checked_at"],
            record["student_name"],
            record["teacher_name"],
            record["course_name"],
            record["hours"],
            record.get("note", ""),
        ])
    writer.writerow(["", "", "", "合计", total_hours, ""])

    csv_content = "\ufeff" + output.getvalue()
    filename = f"attendance_export_{date.today().isoformat()}.csv"
    return Response(
        csv_content,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )

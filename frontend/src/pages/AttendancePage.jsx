import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { EmptyState } from "../components/EmptyState";

const initialForm = {
  student_id: "",
  teacher_id: "",
  course_name: "",
  hours: 1,
  checked_at: new Date().toISOString().slice(0, 10),
  note: "",
};

const initialFilters = {
  student_id: "",
  teacher_id: "",
  course_name: "",
  start_date: "",
  end_date: "",
  min_hours: "",
  max_hours: "",
};

function getMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const start = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const end = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

export function AttendancePage({ students, teachers, onCreated }) {
  const [form, setForm] = useState(initialForm);
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [message, setMessage] = useState("");
  const [records, setRecords] = useState([]);
  const [totalHours, setTotalHours] = useState(0);
  const debounceRef = useRef(null);

  const loadRecords = async (target = appliedFilters) => {
    try {
      const resp = await api.attendance(target);
      setRecords(resp.records || []);
      setTotalHours(resp.total_hours || 0);
    } catch (error) {
      setMessage(error.message);
    }
  };

  useEffect(() => {
    loadRecords(appliedFilters);
  }, [appliedFilters]);

  const submit = async (event) => {
    event.preventDefault();
    setMessage("");
    try {
      await api.checkIn(form);
      setForm(initialForm);
      await onCreated();
      await loadRecords();
      setMessage("签到成功，课时已扣减");
    } catch (error) {
      setMessage(error.message);
    }
  };

  const onStudentChange = (studentId) => {
    const student = students.find((item) => item.id === studentId);
    setForm((current) => ({
      ...current,
      student_id: studentId,
      course_name: student?.course || current.course_name,
    }));
  };

  const debouncedApply = (nextFilters) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      setAppliedFilters(nextFilters);
    }, 500);
  };

  const handleFilterChange = (field, value) => {
    const next = { ...filters, [field]: value };
    setFilters(next);
    const immediate = ["student_id", "teacher_id", "start_date", "end_date", "min_hours", "max_hours"].includes(field);
    if (immediate) {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      setAppliedFilters(next);
    } else {
      debouncedApply(next);
    }
  };

  const applyThisMonth = () => {
    const { start, end } = getMonthRange();
    const next = { ...filters, start_date: start, end_date: end };
    setFilters(next);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setAppliedFilters(next);
  };

  const resetFilters = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
  };

  const exportRecords = async () => {
    try {
      const blob = await api.exportAttendance(appliedFilters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <div className="two-column">
      <section className="panel">
        <div className="panel-heading">
          <h2>签到打卡</h2>
          <span>自动扣减课时</span>
        </div>
        <form className="form-stack" onSubmit={submit}>
          <label>
            学员
            <select value={form.student_id} onChange={(event) => onStudentChange(event.target.value)} required>
              <option value="">请选择学员</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name}（余 {student.remaining_hours}）
                </option>
              ))}
            </select>
          </label>
          <label>
            授课教师
            <select value={form.teacher_id} onChange={(event) => setForm({ ...form, teacher_id: event.target.value })} required>
              <option value="">请选择教师</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name} / {teacher.subject}
                </option>
              ))}
            </select>
          </label>
          <div className="form-row">
            <label>
              课程
              <input value={form.course_name} onChange={(event) => setForm({ ...form, course_name: event.target.value })} required />
            </label>
            <label>
              课时
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={form.hours}
                onChange={(event) => setForm({ ...form, hours: Number(event.target.value) })}
                required
              />
            </label>
          </div>
          <label>
            日期
            <input type="date" value={form.checked_at} onChange={(event) => setForm({ ...form, checked_at: event.target.value })} />
          </label>
          <label>
            备注
            <textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} rows="3" />
          </label>
          <button className="primary-button" type="submit">确认签到</button>
          {message ? <div className="inline-message">{message}</div> : null}
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>签到记录</h2>
          <div className="heading-actions">
            <span>{records.length} 条 · {totalHours} 课时</span>
            <button className="small-button month-button" type="button" onClick={applyThisMonth}>本月</button>
            <button className="small-button" type="button" onClick={exportRecords}>导出明细</button>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-row">
            <label>
              学员
              <select value={filters.student_id} onChange={(e) => handleFilterChange("student_id", e.target.value)}>
                <option value="">全部</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>{student.name}</option>
                ))}
              </select>
            </label>
            <label>
              教师
              <select value={filters.teacher_id} onChange={(e) => handleFilterChange("teacher_id", e.target.value)}>
                <option value="">全部</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                ))}
              </select>
            </label>
            <label>
              课程
              <input
                type="text"
                placeholder="课程名称"
                value={filters.course_name}
                onChange={(e) => handleFilterChange("course_name", e.target.value)}
              />
            </label>
          </div>
          <div className="filter-row">
            <label>
              开始日期
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange("start_date", e.target.value)}
              />
            </label>
            <label>
              结束日期
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange("end_date", e.target.value)}
              />
            </label>
            <label>
              最小课时
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="≥"
                value={filters.min_hours}
                onChange={(e) => handleFilterChange("min_hours", e.target.value)}
              />
            </label>
            <label>
              最大课时
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="≤"
                value={filters.max_hours}
                onChange={(e) => handleFilterChange("max_hours", e.target.value)}
              />
            </label>
            <button className="small-button filter-reset" type="button" onClick={resetFilters}>重置</button>
          </div>
        </div>

        {records.length ? (
          <div className="table-list">
            {records.map((record) => (
              <div className="table-row" key={record.id}>
                <div>
                  <strong>{record.student_name}</strong>
                  <span>{record.checked_at} / {record.teacher_name} / {record.course_name}</span>
                </div>
                <b>{record.hours} 课时</b>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState text="暂无签到记录" />
        )}
      </section>
    </div>
  );
}

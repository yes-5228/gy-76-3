const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000/api";

function buildQueryString(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.append(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message || "请求失败");
  }
  return data;
}

async function requestBlob(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error("导出失败");
  }
  return response.blob();
}

export const api = {
  dashboard: () => request("/dashboard"),
  students: () => request("/students"),
  createStudent: (payload) => request("/students", { method: "POST", body: JSON.stringify(payload) }),
  teachers: () => request("/teachers"),
  attendance: (filters) => request(`/attendance${buildQueryString(filters)}`),
  checkIn: (payload) => request("/attendance", { method: "POST", body: JSON.stringify(payload) }),
  reminders: () => request("/reminders"),
  payroll: (month) => request(`/payroll?month=${month}`),
  settlePayroll: (payload) => request("/payroll/settle", { method: "POST", body: JSON.stringify(payload) }),
  exportAttendance: (filters) => requestBlob(`/attendance/export${buildQueryString(filters)}`),
};

// API Client for ASP.NET Core Backend
const API_BASE = '/api';

function getStoredToken() {
  try {
    const raw = localStorage.getItem('cm_moodle_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token || null;
  } catch {
    return null;
  }
}

function authHeaders(extra = {}) {
  const token = getStoredToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseError(res, fallback) {
  try {
    const data = await res.json();
    if (data?.message) return data.message;
  } catch {
    // non-JSON response
  }
  return fallback;
}

export const api = {
  // Auth
  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Session expired'));
    }
    return res.json();
  },

  async loginWithCredentials(identifier, password) {
    const res = await fetch(`${API_BASE}/auth/login-credentials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Login failed'));
    }
    return res.json();
  },

  async registerStudent(studentData) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentData),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Registration failed'));
    }
    return res.json();
  },

  async changePassword(currentPassword, newPassword) {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to change password'));
    }
    return res.json();
  },

  // Teacher Student Management
  async getStudents() {
    const res = await fetch(`${API_BASE}/auth/students`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to fetch students'));
    }
    return res.json();
  },

  async resetStudentPassword(studentId, newPassword) {
    const res = await fetch(`${API_BASE}/auth/students/${encodeURIComponent(studentId)}/reset-password`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ newPassword }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to reset password'));
    }
    return res.json();
  },

  async deleteStudent(studentId) {
    const res = await fetch(`${API_BASE}/auth/students/${encodeURIComponent(studentId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to delete student'));
    }
    return true;
  },

  // Portal Settings (A/L Exam Countdown Date)
  async getExamCountdownSetting() {
    const res = await fetch(`${API_BASE}/settings/exam-countdown`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to fetch exam countdown setting'));
    }
    return res.json(); // { targetYear, examDate }
  },

  async updateExamCountdownSetting(targetYear, examDate) {
    const res = await fetch(`${API_BASE}/settings/exam-countdown`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ targetYear: Number(targetYear), examDate }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to update exam countdown date'));
    }
    return res.json(); // { targetYear, examDate }
  },

  // File Upload & Storage
  async getStorageSummary() {
    const res = await fetch(`${API_BASE}/files/storage-summary`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to fetch storage summary'));
    }
    return res.json();
  },

  async uploadFile(file, folder = 'general') {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_BASE}/files/upload?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'File upload failed'));
    }
    return res.json(); // { fileName, fileUrl, fileSizeMb }
  },

  // Papers
  async getPapers() {
    const res = await fetch(`${API_BASE}/papers`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to fetch papers'));
    }
    return res.json();
  },

  async createPaper(paperData) {
    const res = await fetch(`${API_BASE}/papers`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(paperData),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to create paper'));
    }
    return res.json();
  },

  async updatePaperVisibility(paperId, visibility, assignedStudentIds = [], dueDate = null, dueDateUtc = null) {
    const body = { visibility, assignedStudentIds };
    if (dueDate) body.dueDate = dueDate;
    if (dueDateUtc) body.dueDateUtc = dueDateUtc;
    const res = await fetch(`${API_BASE}/papers/${encodeURIComponent(paperId)}/visibility`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to update paper visibility'));
    }
    return res.json();
  },

  async deletePaper(id) {
    const res = await fetch(`${API_BASE}/papers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to delete paper'));
    }
    return true;
  },

  // Submissions
  async getSubmissions(paperId = null, studentIndex = null) {
    const params = new URLSearchParams();
    if (paperId) params.append('paperId', paperId);
    if (studentIndex) params.append('studentIndex', studentIndex);
    const queryString = params.toString() ? `?${params.toString()}` : '';

    const res = await fetch(`${API_BASE}/submissions${queryString}`, {
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to fetch submissions'));
    }
    return res.json();
  },

  async submitAnswer(payload) {
    const res = await fetch(`${API_BASE}/submissions`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to submit answer'));
    }
    return res.json();
  },

  async gradeSubmission(submissionId, marks, feedback) {
    const res = await fetch(`${API_BASE}/submissions/${encodeURIComponent(submissionId)}/grade`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ marks, feedback }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to grade submission'));
    }
    return res.json();
  },

  // Exam Sessions (matches ExamSessionsController route /api/examsessions)
  async startExamSession(paperId, studentIndex) {
    const res = await fetch(`${API_BASE}/examsessions/start`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ paperId, studentIndex }),
    });
    if (!res.ok) {
      throw new Error(await parseError(res, 'Failed to start exam session'));
    }
    return res.json();
  },

  async getActiveSession(studentIndex, paperId) {
    const res = await fetch(
      `${API_BASE}/examsessions/active?studentIndex=${encodeURIComponent(studentIndex)}&paperId=${encodeURIComponent(paperId)}`,
      { headers: authHeaders() }
    );
    if (!res.ok || res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  },

  async logTabSwitch(sessionId) {
    if (!sessionId) return null;
    const res = await fetch(`${API_BASE}/examsessions/${encodeURIComponent(sessionId)}/tab-switch`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return res.json();
  },
};

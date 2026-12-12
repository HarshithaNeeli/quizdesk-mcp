// Calls /api/admin/... with the login cookie. Throws a readable error.
export async function adminApi(path, options = {}) {
    const res = await fetch(`/api/admin/${path}`, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    });
    let data = null;
    try { data = await res.json(); } catch { /* not JSON */ }
    if (res.status === 401 && path !== "login") {
      const err = new Error("Please log in.");
      err.status = 401;
      throw err;
    }
    if (!res.ok) {
      const err = new Error(data?.error || "Something went wrong.");
      err.status = res.status;
      throw err;
    }
    return data;
  }
// Sesuaikan BASE_URL dengan yang tertera di portal https://pkl-cibinong-2026.github.io/mock-api/
export const BASE_URL = "https://mock-api.pkl.local/api/v1/";

export async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  // 1. Tangani status 204 No Content (biasanya dari DELETE) & method HEAD
  if (response.status === 204 || options.method === "HEAD") {
    return {
      ok: response.ok,
      status: response.status,
      headers: response.headers,
      data: null,
    };
  }

  // 2. Parse JSON response body
  const data = await response.json().catch(() => null);

  // 3. Lempar error terstruktur jika status HTTP bukan 2xx (misal 400, 404, 409, 422)
  if (!response.ok) {
    const error = new Error(data?.message || `HTTP Error ${response.status}`);
    error.status = response.status;
    error.details = data;
    throw error;
  }

  return {
    ok: true,
    status: response.status,
    headers: response.headers,
    data,
  };
}

//get. buat filter status sama pencarian judul
export async function getArticles({ status = "", search = "" } = {}) {
  const params = new URLSearchParams();

  if (status) {
    params.set("status", status);
  }

  if (search) {
    params.set("search", search.trim());
  }

  const query = params.toString();
  const endPoint = query ? `articles?${query}` : "/articles";
  const res = await apiRequest(endPoint);
  const rawTotal = res.headers.get("X-Total-Count");
  const list = Array.isArray(res.data) ? res.data : [];
  const totalCount = rawTotal !== null ? Number(rawTotal) : list.length;

  return {
    article: list,
    totalCount,
  };
}
export async function checkSlug(slug) {
  const safeSlug = encodeURIComponent(slug.trim());
  return apiRequest(`/articles/check-slug/${safeSlug}`, {
    method: "HEAD",
  });
}

//membuat artikel 
export async function createArticle(payLoad) {
  const res = await apiRequest("/articles", {
    method: "POST",
    body: JSON.stringify(payLoad),
  });
  return res.data;
}

//mengupdate data artikel
export async function updateArticleFull(id, payLoad) {
  const res = await apiRequest(`/articles/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payLoad),
  });
  return res.data;
}

//mengubah 1 data(published/draft, pinned/gak)
export async function patchArticle(id, partialPayLoad) {
  const res = await apiRequest(`/articles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(partialPayLoad),
  });
  return res.data;
}

//simpan cover artikel
export async function uploadArticleCover(id, file) {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch(
    `${BASE_URL}/articles/${encodeURIComponent(id)}/cover`,
    { method: "POST", body: formData },
  );
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.message || `HTTP Error ${response.status}`);
    error.status = response.status;
    error.details = data;
    throw error;
  }

  return data;
}

//hapus gambar cover: 204 No Content
export async function deleteArticleCover(id) {
  const response = await fetch(
    `${BASE_URL}/articles/${encodeURIComponent(id)}/cover`,
    { method: "DELETE" },
  );

  if (response.ok) return true;

  const data = await response.json().catch(() => null);
  const error = new Error(data?.message || `HTTP Error ${response.status}`);
  error.status = response.status;
  error.details = data;
  throw error;
}

//hapus artikel
export async function deleteArticle(id) {
  const res = await apiRequest(`/articles/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return res.ok;
}

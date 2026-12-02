import * as apiModule from "./api.js";

const {
  createArticle,
  deleteArticle,
  deleteArticleCover,
  getArticles,
  patchArticle,
  updateArticleFull,
  uploadArticleCover,
} = apiModule;

// checkSlug opsional: tanpa ekspornya di api.js, cek slug dilewati (server tetap memvalidasi).
const checkSlug =
  typeof apiModule.checkSlug === "function" ? apiModule.checkSlug : null;
import {
  createAlert,
  escapeHtml,
  eyeIconSvg,
  getCoverUrl,
  hasId,
  initThemeToggle,
  pinIconSvg,
  renderTags,
  toList,
} from "./shared.js";

// view
const articleGrid = document.getElementById("article-grid");
const totalCountEl = document.getElementById("total-count");
const filterTabs = document.getElementById("filter-tabs");
const searchInput = document.getElementById("search-input");

// alert
const alertBox = document.getElementById("alert-box");
const alertMessage = document.getElementById("alert-message");
const btnCloseAlert = document.getElementById("btn-close-alert");
const alert = createAlert(alertBox, alertMessage);

// writer drawer, post/put
const writerDrawer = document.getElementById("writer-drawer");
const btnOpenDrawer = document.getElementById("btn-open-drawer");
const btnCloseDrawer = document.getElementById("btn-close-drawer");
const btnCancelForm = document.getElementById("btn-cancel-form");
const articleForm = document.getElementById("article-form");
const formTitle = document.getElementById("form-title");
const editOnlyFields = document.getElementById("edit-only-fields");
const btnSubmit = document.getElementById("btn-submit");
const btnTheme = document.getElementById("btn-theme");

// input form
const inputId = document.getElementById("article-id");
const inputTitle = document.getElementById("title");
const titleErrorEl = document.getElementById("title-error");
const inputSlug = document.getElementById("slug");
const slugStatusEl = document.getElementById("slug-status");
const inputCategory = document.getElementById("category");
const categoryErrorEl = document.getElementById("category-error");
const inputTags = document.getElementById("tags");
const inputContent = document.getElementById("content");
const contentErrorEl = document.getElementById("content-error");
const inputStatus = document.getElementById("status");
const inputIsPinned = document.getElementById("is-pinned");
const inputCover = document.getElementById("cover");
const coverErrorEl = document.getElementById("cover-error");
const coverFilenameEl = document.getElementById("cover-filename");
const btnClearCover = document.getElementById("btn-clear-cover");

// simpan kondisi
let articles = [];
let activeStatus = "";
let searchQuery = "";
let editingId = null;
let searchTimer = null;
let fetchToken = 0;
let slugCheckTimer = null;
let slugCheckToken = 0;
let slugManuallyEdited = false;
let pendingCoverFile = null;
let coverAkanDihapus = false;
let coverTersimpanUrl = "";

function slugifyTitle(title) {
  return String(title ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function setFieldError(el, message = "") {
  if (!el) return;
  if (message) {
    el.textContent = message;
    el.classList.remove("hidden");
  } else {
    el.textContent = "";
    el.classList.add("hidden");
  }
}

function clearAllFieldErrors() {
  setFieldError(titleErrorEl, "");
  setFieldError(coverErrorEl, "");
  setFieldError(categoryErrorEl, "");
  setFieldError(contentErrorEl, "");
}

const coverTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const coverMaxBytes = 2 * 1024 * 1024;

function syncCoverUi() {
  if (!coverFilenameEl) return;

  const label = pendingCoverFile
    ? `File baru: ${pendingCoverFile.name}`
    : coverAkanDihapus
      ? "Cover akan dihapus saat disimpan."
      : coverTersimpanUrl
        ? "Cover sudah tersimpan di server."
        : "";

  coverFilenameEl.textContent = label;
  coverFilenameEl.classList.toggle("hidden", label === "");

  const adaYangBisaDibersihkan =
    Boolean(pendingCoverFile) ||
    (Boolean(coverTersimpanUrl) && !coverAkanDihapus);
  btnClearCover?.classList.toggle("hidden", !adaYangBisaDibersihkan);
}

function resetCoverState(article = null) {
  pendingCoverFile = null;
  coverAkanDihapus = false;
  coverTersimpanUrl = article ? getCoverUrl(article) : "";
  if (inputCover) inputCover.value = "";
  setFieldError(coverErrorEl, "");
  syncCoverUi();
}

async function simpanCover(articleId) {
  if (pendingCoverFile) return uploadArticleCover(articleId, pendingCoverFile);
  if (coverAkanDihapus) {
    await deleteArticleCover(articleId);
    return { coverImageUrl: null };
  }
  return null;
}

async function terapkanCover(articleId, hasilAwal) {
  if (!articleId) return { hasil: hasilAwal, pesanCover: "" };
  try {
    const perubahan = await simpanCover(articleId);
    return {
      hasil: perubahan ? { ...hasilAwal, ...perubahan } : hasilAwal,
      pesanCover: "",
    };
  } catch (err) {
    return {
      hasil: hasilAwal,
      pesanCover: friendlyError(err, "Cover gagal disimpan."),
    };
  }
}

const PESAN_STATUS = {
  400: "Permintaan tidak valid. Periksa kembali isian form.",
  401: "Sesi tidak dikenali. Muat ulang halaman.",
  403: "Kamu tidak punya izin untuk aksi ini.",
  404: "Data yang dituju tidak ditemukan.",
  409: "Slug sudah digunakan artikel lain.",
  422: "Data ditolak server. Periksa kembali isian form.",
};

function friendlyError(err, fallback) {
  const pesanServer = typeof err?.message === "string" ? err.message.trim() : "";
  const pesanStatus = PESAN_STATUS[err?.status];
  if (pesanStatus && pesanServer && pesanServer !== pesanStatus) {
    return `${pesanStatus} Detail: ${pesanServer}`;
  }
  return pesanStatus || pesanServer || fallback;
}

function parseTags(rawTags) {
  return rawTags
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, ""))
    .filter((tag) => tag !== "");
}

function getArticleUrl(article) {
  const params = new URLSearchParams();
  if (hasId(article)) {
    params.set("id", String(article.id));
  }
  if (article?.slug) {
    params.set("slug", String(article.slug));
  }
  return `./article.html?${params.toString()}`;
}

function renderArticles(totalCount = articles.length) {
  totalCountEl.textContent = `Total: ${totalCount} Artikel`;

  if (articles.length === 0) {
    articleGrid.innerHTML = `<p class="empty-state">Belum ada artikel yang sesuai.</p>`;
    return;
  }

  const sortedArticles = [...articles].sort(
    (a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)),
  );

  articleGrid.innerHTML = sortedArticles
    .map((article) => {
      const isPublished = article.status === "published";
      const statusLabel = isPublished ? "PUBLISHED" : "DRAFT";
      const statusClass = isPublished ? "status-published" : "status-draft";
      const togglePublishText = isPublished ? "Unpublish" : "Publish";
      const togglePinText = article.isPinned ? "Unpin" : "Pin";
      const categoryText = article.category || "Umum";
      const viewsCount = article.view ?? article.views ?? 0;
      const coverUrl = getCoverUrl(article);
      const articleHref = getArticleUrl(article);

      const pinnedBadge = article.isPinned
        ? `<span class="badge badge-pinned">${pinIconSvg}Pinned</span>`
        : "";

      const coverHtml = coverUrl
        ? `<img class="card-thumb" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(article.title)}" loading="lazy" />`
        : "";

      return `
        <article class="card" data-id="${escapeHtml(article.id)}" data-href="${escapeHtml(articleHref)}">
          <div class="card-banner">
            ${coverHtml}
            <div class="card-banner-scrim"></div>
            <div class="card-top">
              <span class="badge ${statusClass}">${statusLabel}</span>
              ${pinnedBadge}
            </div>
            <span class="card-banner-title">${escapeHtml(categoryText)}</span>
          </div>

          <div class="card-content-wrap">
            <div class="card-meta-row">
              <span class="card-category">${escapeHtml(categoryText)}</span>
              <span class="card-views">${eyeIconSvg} ${escapeHtml(viewsCount)}</span>
            </div>

            <div class="card-body">
              <h2 class="card-title">${escapeHtml(article.title)}</h2>
              <p class="card-excerpt">${escapeHtml(article.content || "")}</p>
            </div>

            <div class="card-tags">${renderTags(article.tags)}</div>

            <div class="card-footer">
              <a href="${escapeHtml(articleHref)}" class="btn-read" data-action="read">Baca &rarr;</a>
              <div class="card-actions">
                <button type="button" class="btn-sm" data-action="toggle-publish">${togglePublishText}</button>
                <button type="button" class="btn-sm" data-action="toggle-pin">${togglePinText}</button>
                <button type="button" class="btn-sm" data-action="edit">Edit</button>
                <button type="button" class="btn-sm btn-danger" data-action="delete">Hapus</button>
              </div>
            </div>
          </div>
        </article>`;
    })
    .join("");
}

function articleMatchesActiveFilter(article) {
  if (activeStatus && article?.status !== activeStatus) return false;
  const query = searchQuery.trim().toLowerCase();
  if (!query) return true;
  return String(article?.title || "")
    .toLowerCase()
    .includes(query);
}

const listLoadingHtml =
  articleGrid.querySelector(".loading-state")?.outerHTML ||
  `<p class="empty-state">Memuat artikel\u2026</p>`;

function setListLoading(isLoading) {
  articleGrid.setAttribute("aria-busy", isLoading ? "true" : "false");
  if (isLoading) {
    articleGrid.innerHTML = listLoadingHtml;
  }
}

async function fetchArticles() {
  const token = ++fetchToken;
  setListLoading(true);
  try {
    const result = await getArticles({
      status: activeStatus,
      search: searchQuery,
    });
    if (token !== fetchToken) return;
    articles = toList(result);
    renderArticles(result.totalCount ?? articles.length);
  } catch (err) {
    if (token !== fetchToken) return;
    articleGrid.innerHTML = `<p class="empty-state">Gagal memuat artikel. Periksa koneksi lalu coba lagi.</p>`;
    alert.show(friendlyError(err, "Gagal memuat artikel"));
  } finally {
    if (token === fetchToken) setListLoading(false);
  }
}

filterTabs.addEventListener("click", (event) => {
  const tab = event.target.closest(".tab");
  if (!tab) return;
  activeStatus = tab.dataset.status || "";

  filterTabs.querySelectorAll(".tab").forEach((btn) => {
    btn.classList.toggle("active", btn === tab);
  });

  fetchArticles();
});

searchInput.addEventListener("input", (event) => {
  clearTimeout(searchTimer);
  const value = event.target.value;

  searchTimer = setTimeout(() => {
    searchQuery = value;
    fetchArticles();
  }, 300);
});

const SLUG_CHECK_DELAY = 400;

function setSlugStatus(message, state = "") {
  if (!slugStatusEl) return;
  const suffix =
    state === "available"
      ? " slug-available"
      : state === "taken"
        ? " slug-taken"
        : "";
  slugStatusEl.textContent = message;
  slugStatusEl.className = `slug-hint${suffix}`;
}

function resetSlugCheck() {
  clearTimeout(slugCheckTimer);
  slugCheckTimer = null;
  slugCheckToken += 1;
  setSlugStatus("", "");
}

function bacaKetersediaanSlug(result) {
  if (typeof result === "boolean") return result;
  if (typeof result === "number") return result === 404;
  if (result && typeof result === "object") {
    if (typeof result.available === "boolean") return result.available;
    if (typeof result.tersedia === "boolean") return result.tersedia;
    if (typeof result.exists === "boolean") return !result.exists;
    if (typeof result.taken === "boolean") return !result.taken;
    if (typeof result.status === "number") return result.status === 404;
  }
  throw new Error("Bentuk respons cek slug tidak dikenali");
}

function bacaStatusErrorSlug(err) {
  if (err?.status === 404) return true;
  if (err?.status === 200) return false;
  return null;
}

function isSlugTakenLocally(slug) {
  return articles.some((item) => {
    if (editingId !== null && String(item.id) === String(editingId)) {
      return false;
    }
    return (
      String(item.slug || "")
        .trim()
        .toLowerCase() === slug
    );
  });
}

async function cekSlugAvailability(rawSlug) {
  const slug = slugifyTitle(rawSlug);
  if (!slug) {
    setSlugStatus("", "");
    return null;
  }

  if (isSlugTakenLocally(slug)) {
    setSlugStatus("Slug sudah digunakan artikel lain", "taken");
    return false;
  }

  if (!checkSlug) {
    setSlugStatus(
      "Pemeriksaan slug tidak tersedia di api.js. Server tetap akan memvalidasi saat menyimpan.",
      "error",
    );
    return null;
  }

  const token = ++slugCheckToken;
  setSlugStatus("Memeriksa ketersediaan slug\u2026", "checking");

  let available = null;
  try {
    available = bacaKetersediaanSlug(await checkSlug(slug));
  } catch (err) {
    available = bacaStatusErrorSlug(err);
  }

  if (token !== slugCheckToken) return available;

  if (available === null) {
    setSlugStatus(
      "Gagal memeriksa slug. Server tetap akan memvalidasi saat menyimpan.",
      "error",
    );
    return null;
  }

  setSlugStatus(
    available ? "Slug tersedia" : "Slug sudah digunakan artikel lain",
    available ? "available" : "taken",
  );
  return available;
}

function scheduleSlugCheck(rawSlug) {
  clearTimeout(slugCheckTimer);
  const slug = slugifyTitle(rawSlug);
  if (!slug) {
    setSlugStatus("", "");
    return;
  }
  setSlugStatus("Memeriksa ketersediaan slug\u2026", "checking");
  slugCheckTimer = setTimeout(() => {
    cekSlugAvailability(slug);
  }, SLUG_CHECK_DELAY);
}

inputTitle.addEventListener("input", () => {
  setFieldError(titleErrorEl, "");
  if (editingId !== null) return;
  const generated = slugifyTitle(inputTitle.value);
  if (!slugManuallyEdited) inputSlug.value = generated;
  scheduleSlugCheck(inputSlug.value || generated);
});

inputSlug?.addEventListener("input", () => {
  if (editingId !== null) return;
  slugManuallyEdited = inputSlug.value.trim() !== "";
  scheduleSlugCheck(inputSlug.value);
});

inputSlug?.addEventListener("blur", () => {
  if (editingId !== null || writerDrawer.classList.contains("hidden")) return;
  clearTimeout(slugCheckTimer);
  cekSlugAvailability(inputSlug.value || inputTitle.value);
});

inputCategory.addEventListener("input", () => {
  setFieldError(categoryErrorEl, "");
});

inputContent.addEventListener("input", () => {
  setFieldError(contentErrorEl, "");
});

function checkImage(file) {
 return new Promise((resolve) => {
  const url = URL.createObjectURL(file);
  const img = new Image();

  img.onload = () => {
    URL.revokeObjectURL(url);
    resolve(true);
  };

  img.onerror = () => {
    URL.revokeObjectURL(url);
    resolve(false);
  };
  img.src = url;
 });
}

inputCover?.addEventListener("change", async (event) => {
  setFieldError(coverErrorEl, "");
  const file = event.target.files?.[0];
  if (!file) return;

  if (!coverTypes.includes(file.type)) {
    setFieldError(coverErrorEl, "Format harus PNG, JPEG, WEBP, atau GIF.");
    inputCover.value = "";
    return;
  }

  if (file.size > coverMaxBytes) {
    setFieldError(
      coverErrorEl,
      `Ukuran file ${(file.size / 1024 / 1024).toFixed(2)} MB, maksimal 2 MB.`,
    );
    inputCover.value = "";
    return;
  }

  const validImage = await checkImage(file);
  if(!validImage) {
    setFieldError(coverErrorEl, "File bukan image.");
      inputCover.value ="";
      return;
  }


  pendingCoverFile = file;
  coverAkanDihapus = false;
  syncCoverUi();
});

btnClearCover?.addEventListener("click", () => {
  pendingCoverFile = null;
  if (inputCover) inputCover.value = "";
  coverAkanDihapus = Boolean(coverTersimpanUrl);
  syncCoverUi();
});

function openCreateDrawer() {
  editingId = null;
  articleForm.reset();
  clearAllFieldErrors();
  inputId.value = "";
  inputSlug.value = "";
  inputSlug.disabled = false;
  slugManuallyEdited = false;
  resetSlugCheck();
  resetCoverState();
  formTitle.textContent = "Tulis Artikel Baru";
  editOnlyFields.classList.add("hidden");
  writerDrawer.classList.remove("hidden");
}

function openEditDrawer(article) {
  editingId = article.id;
  clearAllFieldErrors();
  inputId.value = article.id || "";
  inputTitle.value = article.title || "";
  inputSlug.value = article.slug || "";
  inputSlug.disabled = true;
  inputCategory.value = article.category || "";
  inputTags.value = Array.isArray(article.tags) ? article.tags.join(", ") : "";
  inputContent.value = article.content || "";
  inputStatus.value = article.status || "draft";
  inputIsPinned.checked = Boolean(article.isPinned);
  resetSlugCheck();
  resetCoverState(article);
  formTitle.textContent = "Edit Naskah Artikel";
  editOnlyFields.classList.remove("hidden");
  writerDrawer.classList.remove("hidden");
}

function closeDrawer() {
  writerDrawer.classList.add("hidden");
}

articleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  alert.hide();
  clearAllFieldErrors();

  const titleValue = inputTitle.value.trim();
  const categoryValue = inputCategory.value.trim();
  const contentValue = inputContent.value.trim();
  const tagsArray = parseTags(inputTags.value);

  let hasError = false;

  if (!titleValue) {
    setFieldError(titleErrorEl, "Judul artikel wajib diisi.");
    hasError = true;
  }

  const computedSlug =
    editingId === null
      ? slugifyTitle(inputSlug.value || titleValue)
      : articles.find((item) => String(item.id) === String(editingId))?.slug ||
        inputSlug.value.trim();

  if (editingId === null && !computedSlug) {
    setFieldError(titleErrorEl, "Judul atau slug wajib diisi.");
    hasError = true;
  }

  if (!categoryValue) {
    setFieldError(categoryErrorEl, "Kategori wajib diisi.");
    hasError = true;
  }

  if (!contentValue) {
    setFieldError(contentErrorEl, "Isi konten wajib diisi.");
    hasError = true;
  }

  if (hasError) {
    return;
  }

  btnSubmit.disabled = true;
  btnSubmit.textContent = "Menyimpan...";

  try {
    if (editingId === null) {
      const slugAvailable = await cekSlugAvailability(computedSlug);
      if (slugAvailable === false) {
        alert.show(
          "Slug sudah digunakan artikel lain. Coba ubah judul atau slug.",
        );
        return;
      }
      const newPayload = {
        title: titleValue,
        slug: computedSlug,
        category: categoryValue,
        tags: tagsArray,
        content: contentValue,
      };
      const created = await createArticle(newPayload);
      const savedArticle =
        created && typeof created === "object" ? created : { ...newPayload };
      const { hasil: artikelBaru, pesanCover } = await terapkanCover(
        hasId(savedArticle) ? savedArticle.id : null,
        savedArticle,
      );
      await fetchArticles();
      const alreadyListed = articles.some(
        (item) =>
          hasId(item) &&
          hasId(artikelBaru) &&
          String(item.id) === String(artikelBaru.id),
      );
      if (!alreadyListed && articleMatchesActiveFilter(artikelBaru)) {
        articles = [artikelBaru, ...articles];
        renderArticles();
      }
      alert.show(
        pesanCover
          ? `Artikel dibuat, tapi cover gagal disimpan. ${pesanCover}`
          : "Artikel berhasil dibuat.",
        pesanCover ? "error" : "success",
      );
    } else {
      const existing = articles.find(
        (item) => String(item.id) === String(editingId),
      );
      const lockedSlug = existing?.slug || computedSlug;
      const fullPayload = {
        title: titleValue,
        slug: lockedSlug,
        category: categoryValue,
        tags: tagsArray,
        content: contentValue,
        status: inputStatus.value,
        isPinned: inputIsPinned.checked,
      };

      const updated = await updateArticleFull(editingId, fullPayload);
      const { hasil: merged, pesanCover } = await terapkanCover(editingId, {
        ...existing,
        ...fullPayload,
        ...updated,
        slug: lockedSlug,
      });
      articles = articles.map((item) =>
        String(item.id) === String(editingId) ? merged : item,
      );
      renderArticles();
      alert.show(
        pesanCover
          ? `Naskah diperbarui, tapi cover gagal disimpan. ${pesanCover}`
          : "Naskah artikel berhasil diperbarui.",
        pesanCover ? "error" : "success",
      );
    }
    closeDrawer();
  } catch (err) {
    if (err?.status === 409) {
      setSlugStatus("Slug sudah digunakan artikel lain", "taken");
      alert.show(
        "Slug sudah digunakan artikel lain. Coba ubah judul atau slug.",
      );
    } else {
      alert.show(friendlyError(err, "Gagal menyimpan artikel."));
    }
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Simpan Artikel";
  }
});

function patchLocalArticle(id, changes) {
  articles = articles.map((item) =>
    String(item.id) === String(id) ? { ...item, ...changes } : item,
  );
}

articleGrid.addEventListener("click", async (event) => {
  const card = event.target.closest(".card");
  const id = card?.dataset.id;
  if (!id) return;

  const targetArticle = articles.find((item) => String(item.id) === String(id));
  if (!targetArticle) return;

  const actionBtn = event.target.closest("[data-action]");
  if (!actionBtn) {
    if (!event.target.closest(".tag") && card.dataset.href) {
      window.location.href = card.dataset.href;
    }
    return;
  }

  const action = actionBtn.dataset.action;

  if (action === "read") {
    return;
  }

  if (action === "edit") {
    openEditDrawer(targetArticle);
    return;
  }

  actionBtn.disabled = true;
  try {
    if (action === "toggle-publish") {
      const nextStatus =
        targetArticle.status === "published" ? "draft" : "published";
      await patchArticle(id, { status: nextStatus });
      await fetchArticles();
    } else if (action === "toggle-pin") {
      const nextPin = !targetArticle.isPinned;
      const updated = await patchArticle(id, { isPinned: nextPin });
      patchLocalArticle(id, {
        ...updated,
        isPinned: updated?.isPinned ?? nextPin,
      });
      renderArticles();
    } else if (action === "delete") {
      const confirmed = window.confirm(
        `Hapus artikel "${targetArticle.title}"?`,
      );
      if (!confirmed) return;
      await deleteArticle(id);
      articles = articles.filter((item) => String(item.id) !== String(id));
      renderArticles();
      alert.show("Artikel berhasil dihapus.", "success");
    }
  } catch (err) {
    alert.show(friendlyError(err, "Aksi gagal dijalankan."));
  } finally {
    actionBtn.disabled = false;
  }
});

btnOpenDrawer.addEventListener("click", openCreateDrawer);
btnCloseDrawer.addEventListener("click", closeDrawer);
btnCancelForm.addEventListener("click", closeDrawer);
btnCloseAlert.addEventListener("click", () => alert.hide());

initThemeToggle(btnTheme);

fetchArticles();

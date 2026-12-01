import { getArticles, patchArticle } from "./api.js";
import {
  createAlert,
  escapeHtml,
  eyeIconSvg,
  getCoverUrl,
  initThemeToggle,
  pinIconSvg,
  renderTags,
  toList,
} from "./shared.js";

const readerBody = document.getElementById("reader-body");
const alertBox = document.getElementById("alert-box");
const alertMessage = document.getElementById("alert-message");
const btnCloseAlert = document.getElementById("btn-close-alert");
const btnTheme = document.getElementById("btn-theme");
const alert = createAlert(alertBox, alertMessage);

let activeArticle = null;

function renderArticle(article) {
  activeArticle = article;

  if (!article) {
    readerBody.innerHTML = `
      <p class="empty-state">Artikel tidak ditemukan.</p>
      <div class="reader-bottom-actions">
        <a href="./index.html" class="btn-secondary">&larr; Kembali ke Daftar Artikel</a>
      </div>
    `;
    return;
  }

  document.title = `${article.title || "Baca Artikel"} — EastBay Journal`;

  const isPublished = article.status === "published";
  const statusLabel = isPublished ? "PUBLISHED" : "DRAFT";
  const statusClass = isPublished ? "status-published" : "status-draft";
  const categoryText = article.category || "Umum";
  const viewsCount = article.view ?? article.views ?? 0;
  const pinButtonText = article.isPinned ? "Lepas Pin" : "Sematkan Pin";
  const coverUrl = getCoverUrl(article);

  const pinnedBadge = article.isPinned
    ? `<span class="badge badge-pinned">${pinIconSvg}Pinned</span>`
    : "";

  const coverHtml = coverUrl
    ? `<div class="reader-cover-wrap"><img class="reader-cover" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(article.title)}" /></div>`
    : "";

  const paragraphsHtml = String(article.content || "")
    .split(/\n+/)
    .filter((p) => p.trim() !== "")
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

  readerBody.innerHTML = `
    <div class="reader-toolbar">
      <div class="reader-toolbar-left">
        <button type="button" class="btn-reader-tool" data-reader-action="toggle-pin">
          ${pinIconSvg} ${pinButtonText}
        </button>
      </div>
    </div>

    ${coverHtml}

    <div class="reader-badges">
      <span class="badge ${statusClass}">${statusLabel}</span>
      ${pinnedBadge}
      <span class="badge badge-category">${escapeHtml(categoryText)}</span>
    </div>

    <h2 class="reader-title">${escapeHtml(article.title)}</h2>

    <div class="reader-meta">
      <span>Slug: <span class="reader-slug">/${escapeHtml(article.slug || "")}</span></span>
      <span>&bull;</span>
      <span class="reader-meta-views">${eyeIconSvg} ${escapeHtml(viewsCount)} kali dibaca</span>
    </div>

    <div class="reader-article-body">
      ${paragraphsHtml}
    </div>

    <div class="reader-tags">${renderTags(article.tags)}</div>

    <div class="reader-bottom-actions">
      <a href="./index.html" class="btn-secondary">&larr; Kembali ke Daftar Artikel</a>
    </div>
  `;
}

async function loadArticle() {
  const params = new URLSearchParams(window.location.search);
  const targetId = params.get("id");
  const targetSlug = params.get("slug");

  if (!targetId && !targetSlug) {
    renderArticle(null);
    return;
  }

  try {
    const list = toList(await getArticles());

    const found =
      list.find((item) => targetId && String(item.id) === String(targetId)) ||
      list.find((item) => targetSlug && String(item.slug) === String(targetSlug)) ||
      null;

    renderArticle(found);
  } catch (err) {
    alert.show(err.message || "Gagal memuat artikel.");
    renderArticle(null);
  }
}

readerBody.addEventListener("click", async (event) => {
  const btn = event.target.closest("[data-reader-action]");
  if (!btn || !activeArticle) return;

  if (btn.dataset.readerAction === "toggle-pin") {
    btn.disabled = true;
    try {
      const nextPin = !activeArticle.isPinned;
      const updated = await patchArticle(activeArticle.id, {
        isPinned: nextPin,
      });
      activeArticle = {
        ...activeArticle,
        ...updated,
        isPinned: updated?.isPinned ?? nextPin,
      };
      renderArticle(activeArticle);
    } catch (err) {
      alert.show(err.message || "Gagal mengubah status pin.");
    } finally {
      btn.disabled = false;
    }
  }
});

btnCloseAlert?.addEventListener("click", () => alert.hide());

initThemeToggle(btnTheme);

loadArticle();

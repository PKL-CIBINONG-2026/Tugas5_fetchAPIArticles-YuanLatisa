//dipakai bersama oleh app.js (halaman daftar) dan article.js (halaman baca)
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export const pinIconSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048" aria-hidden="true">
    <path d="M0 0h2048v2048H0z" fill="none" />
    <path fill="currentColor" d="M1990 748q-33 33-64 60t-66 47t-73 29t-89 11q-34 0-65-6l-379 379q13 38 19 78t6 80q0 65-13 118t-37 100t-60 89t-79 87l-386-386l-568 569l-136 45l45-136l569-568l-386-386q44-44 86-79t89-59t100-38t119-13q40 0 80 6t78 19l379-379q-6-31-6-65q0-49 10-88t30-74t46-65t61-65z" />
  </svg>
`;

export const eyeIconSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M0 0h24v24H0z" fill="none" />
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
      <path d="M21.257 10.962c.474.62.474 1.457 0 2.076C19.764 14.987 16.182 19 12 19s-7.764-4.013-9.257-5.962a1.69 1.69 0 0 1 0-2.076C4.236 9.013 7.818 5 12 5s7.764 4.013 9.257 5.962" />
      <circle cx="12" cy="12" r="3" />
    </g>
  </svg>
`;

export function hasId(article) {
  return article?.id !== undefined && article?.id !== null && article.id !== "";
}

export function toList(result) {
  if (Array.isArray(result)) return result;
  return (
    [result?.article, result?.articles, result?.data].find(Array.isArray) || []
  );
}

export function getCoverUrl(article) {
  return typeof article?.coverImageUrl === "string"
    ? article.coverImageUrl.trim()
    : "";
}

export function renderTags(tags) {
  if (!Array.isArray(tags)) return "";
  return tags
    .map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`)
    .join("");
}

export function createAlert(box, messageEl) {
  return {
    show(message, type = "error") {
      messageEl.textContent = message;
      box.classList.remove("hidden", "alert-success", "alert-error");
      box.classList.add(type === "success" ? "alert-success" : "alert-error");
    },
    hide() {
      box.classList.add("hidden");
    },
  };
}

export function initThemeToggle(button) {
  if (!button) return;
  button.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme || "light";
    const theme = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    button.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
  });
}

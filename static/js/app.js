(() => {
  const $ = selector => document.querySelector(selector);
  const grid = $("#card-grid");
  const searchInput = $("#search-input");
  const sortSelect = $("#sort-select");
  const sortDirection = $("#sort-direction");
  const browserView = $("#browser-view");
  const detailView = $("#detail-view");
  let cards = [];
  let sortDescending = false;
  let currentCardId = null;

  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const titleCase = value => String(value || "").replace(/\b\w/g, ch => ch.toUpperCase());

  function facadeMarkup(card, compact = false) {
    const name = escapeHTML(card.name || "Unnamed card");
    const style = card.frame_url ? `style="--frame-image: url('${encodeURI(card.frame_url)}')"` : "";
    return `<div class="card-facade ${compact ? "compact" : ""} ${card.frame_url ? "has-frame" : ""}" ${style}><div class="facade-name">${name}</div></div>`;
  }

  function cardVisual(card, compact = false) {
    if (card.image_url) return `<img class="card-art ${compact ? "compact" : ""}" src="${encodeURI(card.image_url)}" alt="${escapeHTML(card.name)}" loading="lazy" data-card-image="${escapeHTML(card.id)}">`;
    return facadeMarkup(card, compact);
  }

  function renderGrid() {
    const parsed = window.KalyskiaSearch.parseSearch(searchInput.value);
    const matching = cards.filter(card => window.KalyskiaSearch.matchesCard(card, parsed));
    const key = sortSelect.value;
    matching.sort((a, b) => {
      let av, bv;
      if (key === "type") { av = (a.typeline || []).join(" "); bv = (b.typeline || []).join(" "); }
      else if (key === "color") {
        const monoColors = ["earth", "flame", "water", "soul", "lightning", "absence"];

        const aColor = a.frame?.color || "";
        const bColor = b.frame?.color || "";

        const aIndex = monoColors.indexOf(aColor.toLowerCase());
        const bIndex = monoColors.indexOf(bColor.toLowerCase());

        // Mono-colors come first in the specified order.
        if (aIndex !== -1 || bIndex !== -1) {
            if (aIndex === -1) return 1 * (sortDescending ? -1 : 1);
            if (bIndex === -1) return -1 * (sortDescending ? -1 : 1);
            return (aIndex - bIndex) * (sortDescending ? -1 : 1);
        }

        // All remaining colors are alphabetical.
        av = aColor;
        bv = bColor;
    } else {
        av = a.name || "";
        bv = b.name || "";
    }

    return av.localeCompare(
        bv,
        undefined,
        { sensitivity: "base", numeric: true }
        ) * (sortDescending ? -1 : 1);
    });

    $("#results-count").textContent = `Showing ${matching.length} of ${cards.length} cards`;
    $("#header-count").textContent = `${cards.length} CARDS`;
    $("#clear-search").hidden = !searchInput.value;
    $("#empty-state").hidden = matching.length !== 0;
    grid.hidden = matching.length === 0;
    grid.innerHTML = matching.map(card => `<button class="card-tile" type="button" data-card-id="${escapeHTML(card.id)}" aria-label="View ${escapeHTML(card.name)}">${cardVisual(card)}<span class="tile-name">${escapeHTML(card.name)}</span></button>`).join("");
    attachImageFallbacks(grid);
  }

  const VALID_RUNES = new Set([
    "W", "E", "F", "S", "L", "A",
    "TI", "IR", "ST", "HI", "X", "+",
    ...Array.from({ length: 20 }, (_, i) => String(i + 1))
  ]);

  function formatRules(text) {
    let html = escapeHTML(text || "");

    // Replace valid rune markdown with complete image tags.
    html = html.replace(/\{([^{}]+)\}/g, (match, rune) => {
        if (!VALID_RUNES.has(rune)) return match;

        const filename = encodeURIComponent(rune) + ".png";

        return `<img class="rune-symbol" src="/static/images/runes/${filename}" alt="{${rune}}" title="${rune}" loading="lazy">`;
    });

    // Apply bold and italic formatting.
    html = html.replace(/\*\*(.+?)\*\*/gs, "<strong>$1</strong>");
    html = html.replace(/\*(.+?)\*/gs, "<em>$1</em>");

    // Horizontal dividers.
    html = html.replace(/^---$/gm, '<span class="rules-divider"></span>');

    // Preserve line breaks.
    return html.replace(/\n/g, "<br>");
  }

  function attachImageFallbacks(container) {
    container.querySelectorAll("img[data-card-image]").forEach(image => {
      image.addEventListener("error", () => {
        const card = cards.find(item => item.id === image.dataset.cardImage);
        if (!card) return;
        const wrapper = document.createElement("div");
        wrapper.innerHTML = facadeMarkup(card);
        image.replaceWith(wrapper.firstElementChild);
      }, { once: true });
    });
  }

  function showCard(cardId, updateHistory = true) {
    const card = cards.find(item => item.id === cardId);
    if (!card) { if (updateHistory) history.replaceState(null, "", location.pathname); return; }
    currentCardId = cardId;
    browserView.hidden = true;
    detailView.hidden = false;
    const typeline = (card.typeline || []).join(" — ");
    const mask = (card.frame?.mask || []).join(", ") || "—";
    const stats = card.stats == null ? "—" : (typeof card.stats === "string" ? card.stats : JSON.stringify(card.stats, null, 2));
    const footer = card.footer || {};
    const art = cardVisual(card);
    $("#card-detail").innerHTML = `
      <div class="detail-layout">
        <div class="detail-art-wrap">${art}</div>
        <article class="detail-content">
          <p class="eyebrow">CARD DETAILS</p>
          <div class="detail-title-row"><h1>${escapeHTML(card.name)}</h1>${card.ancient ? '<span class="ancient-tag">ANCIENT</span>' : ""}</div>
          <div class="detail-cost">${card.cost ? formatRules(card.cost) : "No cost"}</div>
          <div class="type-line">${escapeHTML(typeline || "Unspecified type")}</div>
          <div class="detail-section"><h2>Rules text</h2><div class="rules-text">${formatRules(card["rules-text"]) || '<span class="muted">No rules text.</span>'}</div></div>
          <div class="detail-section"><h2>Card data</h2><dl class="data-list">
            <div><dt>Set</dt><dd>${escapeHTML(card.set_code || card.set || "—")}</dd></div>
            <div><dt>Frame color</dt><dd>${escapeHTML(card.frame?.color || "—")}</dd></div>
            <div><dt>Mask colors</dt><dd>${escapeHTML(mask)}</dd></div>
            <div><dt>Stats</dt><dd><pre>${escapeHTML(stats)}</pre></dd></div>
            <div><dt>Artist</dt><dd>${escapeHTML(footer.artist || "—")}</dd></div>
            <div><dt>Year</dt><dd>${escapeHTML(footer.year ?? "—")}</dd></div>
            <div><dt>Game</dt><dd>${escapeHTML(footer["game-name"] || "—")}</dd></div>
          </dl></div>
        </article>
      </div>`;
    attachImageFallbacks($("#card-detail"));
    if (updateHistory) history.pushState({ cardId }, "", `#card/${encodeURIComponent(cardId)}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function showBrowser(updateHistory = true) {
    currentCardId = null;
    detailView.hidden = true;
    browserView.hidden = false;
    if (updateHistory) history.pushState({}, "", location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function init() {
    try {
      const response = await fetch("/api/cards");
      if (!response.ok) throw new Error(`Server returned ${response.status}`);
      cards = await response.json();
      renderGrid();
      const match = location.hash.match(/^#card\/(.+)$/);
      if (match) showCard(decodeURIComponent(match[1]), false);
    } catch (error) {
      $("#error-state").hidden = false;
      $("#card-grid").hidden = true;
      $("#results-count").textContent = "";
      $("#error-message").textContent = `${error.message}. Make sure the Flask server is running and cards.json is valid.`;
    }
  }

  searchInput.addEventListener("input", renderGrid);
  sortSelect.addEventListener("change", renderGrid);
  sortDirection.addEventListener("click", () => { sortDescending = !sortDescending; sortDirection.textContent = sortDescending ? "↓" : "↑"; renderGrid(); });
  $("#clear-search").addEventListener("click", () => { searchInput.value = ""; renderGrid(); searchInput.focus(); });
  grid.addEventListener("click", event => { const tile = event.target.closest("[data-card-id]"); if (tile) showCard(tile.dataset.cardId); });
  $("#back-button").addEventListener("click", () => showBrowser());
  window.addEventListener("popstate", () => {
    const match = location.hash.match(/^#card\/(.+)$/);
    if (match) showCard(decodeURIComponent(match[1]), false); else showBrowser(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); searchInput.focus(); }
    if (event.key === "Escape" && currentCardId) showBrowser();
  });
  init();
})();

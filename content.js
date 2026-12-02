(() => {
  "use strict";

  const BADGE_CLASS = "lsr-rating";
  const ROOT_ID = "lsr-rating-note";
  const checklistCache = new Map();
  let running = false;

  const normalizeId = (value) => String(value || "")
    .replace(/\u00a0/g, " ")
    .trim()
    .toUpperCase();

  const isCollectionUrl = (value) => {
    try {
      const url = new URL(value, location.origin);
      return url.origin === location.origin && /^\/cards\/[^/]+\/?$/.test(url.pathname);
    } catch {
      return false;
    }
  };

  const displayRating = (value) => {
    const number = Number(String(value).replace(",", "."));
    return Number.isFinite(number)
      ? new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number)
      : String(value).trim();
  };

  function addNote(message, state = "info") {
    let note = document.getElementById(ROOT_ID);
    if (!note) {
      note = document.createElement("div");
      note.id = ROOT_ID;
      note.setAttribute("role", "status");
      const heading = [...document.querySelectorAll("h1,h2,h3")]
        .find((element) => /возможный обмен с коллекционером/i.test(element.textContent));
      const table = [...document.querySelectorAll("table")]
        .find((element) => /нужно от вас/i.test(element.textContent) && /вам нужно/i.test(element.textContent));
      (heading || table || document.body).insertAdjacentElement(heading || table ? "afterend" : "afterbegin", note);
    }
    note.dataset.state = state;
    note.textContent = message;
  }

  function locateExchangeCells() {
    const exchangeTable = [...document.querySelectorAll("table")].find((table) => {
      const text = table.innerText || "";
      return /нужно от вас\s*\(/i.test(text) && /вам нужно\s*\(/i.test(text);
    });
    if (!exchangeTable) return [];
    return [...exchangeTable.querySelectorAll("td.swap_numbers")];
  }

  function collectCellSegments(cell) {
    const segments = [];
    const cardLinks = [];
    let currentCollection = "";

    function visit(node) {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "A") {
        if (isCollectionUrl(node.href)) {
          currentCollection = new URL(node.href, location.origin).href;
          return;
        }

        if (currentCollection && /^\/cards\/[^/]+\/[A-Za-z0-9]+\/?$/.test(new URL(node.href, location.origin).pathname)) {
          cardLinks.push({ element: node, collection: currentCollection });
        }
        return;
      }

      if (node.nodeType === Node.TEXT_NODE) {
        if (currentCollection && node.data.trim()) segments.push({ node, collection: currentCollection });
        return;
      }

      for (const child of node.childNodes) visit(child);
    }

    visit(cell);
    return { segments, cardLinks };
  }

  function parseChecklist(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const table = doc.querySelector("#checklist");
    if (!table) return new Map();

    const rows = [...table.querySelectorAll("tr")];
    let header = null;
    let numberIndex = -1;
    let ratingIndex = -1;
    let soughtIndex = -1;
    let offeredIndex = -1;

    for (const row of rows.slice(0, 8)) {
      const cells = [...row.querySelectorAll("th,td")];
      const labels = cells.map((cell) => cell.textContent.replace(/\s+/g, " ").trim().toLowerCase());
      const rating = labels.findIndex((label) => /^(рейт\.?|рейтинг)$/.test(label));
      const number = labels.findIndex((label) => label === "№" || label === "номер");
      if (rating >= 0 && number >= 0) {
        header = row;
        numberIndex = number;
        ratingIndex = rating;
        soughtIndex = labels.findIndex((label) => label === "ищут");
        offeredIndex = labels.findIndex((label) => label === "меняют");
        break;
      }
    }
    if (!header) return new Map();

    const ratings = new Map();
    for (const row of rows) {
      if (row === header) continue;
      const cells = [...row.querySelectorAll("th,td")];
      if (cells.length <= Math.max(numberIndex, ratingIndex)) continue;
      const id = normalizeId(cells[numberIndex].textContent);
      const rating = cells[ratingIndex].textContent.trim();
      if (!id || !/^(?:[A-Z]?\d+[A-Z]?|[A-Z]{1,5})$/.test(id) || !/^\d+(?:[.,]\d+)?$/.test(rating)) continue;
      ratings.set(id, {
        value: rating,
        sought: soughtIndex >= 0 ? cells[soughtIndex]?.textContent.trim() : "",
        offered: offeredIndex >= 0 ? cells[offeredIndex]?.textContent.trim() : ""
      });
    }
    return ratings;
  }

  function getChecklist(collectionUrl) {
    if (!checklistCache.has(collectionUrl)) {
      const request = fetch(collectionUrl, { credentials: "same-origin" })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        })
        .then(parseChecklist)
        .catch(() => new Map());
      checklistCache.set(collectionUrl, request);
    }
    return checklistCache.get(collectionUrl);
  }

  function makeBadge(rating) {
    const badge = document.createElement("span");
    badge.className = BADGE_CLASS;
    badge.dataset.lsrInjected = "true";
    badge.textContent = ` (${displayRating(rating.value)})`;
    const parts = [`Рейт. = Ищут / Меняют: ${rating.value}`];
    if (rating.sought !== "" || rating.offered !== "") {
      parts.push(`Ищут: ${rating.sought || "—"}; меняют: ${rating.offered || "—"}`);
    }
    badge.title = parts.join(". ");
    return badge;
  }

  function decorateTextNode(node, ratings) {
    if (!node.isConnected || node.parentElement?.closest(`.${BADGE_CLASS}`)) return 0;
    const original = node.data;
    const expression = /(?:[A-Za-z]{1,5}\d+[A-Za-z]?|\d+[A-Za-z]?|[A-Za-z]{1,4})/g;
    let match;
    let last = 0;
    let added = 0;
    const fragment = document.createDocumentFragment();

    while ((match = expression.exec(original))) {
      const rating = ratings.get(normalizeId(match[0]));
      if (!rating) continue;
      fragment.append(document.createTextNode(original.slice(last, match.index + match[0].length)));
      fragment.append(makeBadge(rating));
      last = match.index + match[0].length;
      added += 1;
    }

    if (!added) return 0;
    fragment.append(document.createTextNode(original.slice(last)));
    node.replaceWith(fragment);
    return added;
  }

  function decorateCardLink(element, ratings) {
    if (element.querySelector(`.${BADGE_CLASS}`)) return 0;
    let id = "";
    try {
      id = new URL(element.href, location.origin).pathname.split("/").filter(Boolean).at(-1);
    } catch {
      return 0;
    }
    const rating = ratings.get(normalizeId(id));
    if (!rating) return 0;
    element.insertAdjacentElement("afterend", makeBadge(rating));
    return 1;
  }

  async function enhanceExchange() {
    if (running) return;
    const cells = locateExchangeCells();
    if (!cells.length) return;
    running = true;
    addNote("Загружаю рейтинги из чек-листов…");

    try {
      const cellData = cells.map(collectCellSegments);
      const urls = [...new Set(cellData.flatMap(({ segments, cardLinks }) => [
        ...segments.map((segment) => segment.collection),
        ...cardLinks.map((link) => link.collection)
      ]))];
      const maps = new Map(await Promise.all(urls.map(async (url) => [url, await getChecklist(url)])));
      let total = 0;

      for (const { segments, cardLinks } of cellData) {
        for (const { node, collection } of segments) {
          total += decorateTextNode(node, maps.get(collection) || new Map());
        }
        for (const { element, collection } of cardLinks) {
          total += decorateCardLink(element, maps.get(collection) || new Map());
        }
      }

      addNote(total
        ? `Добавлены рейтинги для ${total} карточек · Рейт. = Ищут / Меняют`
        : "Рейтинги не найдены: проверьте, что у коллекций есть чек-листы.", total ? "ready" : "empty");
    } finally {
      running = false;
    }
  }

  enhanceExchange();
  const observer = new MutationObserver(() => {
    if (!running && !document.getElementById(ROOT_ID)) enhanceExchange();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();

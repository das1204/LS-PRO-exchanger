(() => {
  "use strict";
  const PRODUCT_NAME = "LS-PRO-exchanger";
  const PROJECT_LINK = "https://github.com/das1204/LS-PRO-exchanger";
  const BADGE_CLASS = "lspe-rating";
  const SELECTABLE_CLASS = "lspe-sticker";
  const PROPOSAL_TABLE_ID = "lspe-proposal-table";
  const selected = { fromMe: new Map(), fromYou: new Map() };

  const normalizeId = (value) => String(value || "").replace(/\u00a0/g, " ").trim().toUpperCase();
  const isCollectionUrl = (value) => {
    try {
      const url = new URL(value, location.origin);
      return url.origin === location.origin && /^\/cards\/[^/]+\/?$/.test(url.pathname);
    } catch { return false; }
  };
  const displayRating = (value) => {
    const number = Number(String(value).replace(",", "."));
    return Number.isFinite(number)
      ? new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number)
      : String(value).trim();
  };
  function ratingColor(value) {
    const number = Number(String(value).replace(",", "."));
    const t = Number.isFinite(number) ? Math.min(Math.max(number, 0) / 4, 1) : 0;
    return "hsl(" + 120 * (1 - t) + " " + (72 + 28 * t) + "% " + (42 - 14 * t) + "%)";
  }
  function locateExchangeTable() {
    return [...document.querySelectorAll("table")].find((table) => {
      const text = table.innerText || "";
      return /нужно от вас\s*\(/i.test(text) && /вам нужно\s*\(/i.test(text);
    }) || null;
  }
  function locateExchangeCells(table) {
    const header = [...table.querySelectorAll("tr")].find((row) => {
      const text = row.innerText || "";
      return /нужно от вас/i.test(text) && /вам нужно/i.test(text);
    });
    const headings = header ? [...header.cells].map((cell) => (cell.innerText || "").trim()) : [];
    const fromMeIndex = headings.findIndex((text) => /нужно от вас/i.test(text));
    const fromYouIndex = headings.findIndex((text) => /вам нужно/i.test(text));
    return [...table.querySelectorAll("td.swap_numbers")].map((cell) => {
      const columnIndex = cell.cellIndex;
      let side = "fromMe";
      if (columnIndex === fromYouIndex) side = "fromYou";
      else if (columnIndex === fromMeIndex) side = "fromMe";
      else if (columnIndex !== 0) side = "fromYou";
      return { cell, side };
    });
  }
  function getCardIdFromUrl(value) {
    try {
      const url = new URL(value, location.origin);
      const match = url.pathname.match(/^\/cards\/[^/]+\/([A-Za-z0-9][A-Za-z0-9._-]*)\/?$/);
      return match ? decodeURIComponent(match[1]) : "";
    } catch { return ""; }
  }
  function getGrayStickerBackground(element, cell) {
    for (let source = element; source && source !== cell; source = source.parentElement) {
      const color = getComputedStyle(source).backgroundColor;
      const channels = color.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/);
      if (!channels || (channels[4] !== undefined && Number(channels[4]) === 0)) continue;
      const [, red, green, blue] = channels;
      return red === green && green === blue && Number(red) > 0 && Number(red) < 255 ? color : "";
    }
    return "";
  }
  function getCardTextElement(link, id) {
    const textNodes = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
    let firstTextElement = link;
    let foundText = false;
    for (let node = textNodes.nextNode(); node; node = textNodes.nextNode()) {
      const text = node.data.trim();
      if (!text) continue;
      if (normalizeId(text) === normalizeId(id)) return node.parentElement;
      if (!foundText) {
        firstTextElement = node.parentElement;
        foundText = true;
      }
    }
    return firstTextElement;
  }
  function getStickerAppearance(element, cell) {
    const { fontSize, fontFamily } = getComputedStyle(element);
    return { fontSize, fontFamily, grayBackground: getGrayStickerBackground(element, cell) };
  }
  function collectCellSegments(cell, side) {
    const segments = [];
    const cardLinks = [];
    let currentCollection = "";
    let currentCollectionName = "";
    let currentCardType = "";
    let recentText = "";
    function rememberLabel(text) {
      recentText = (recentText + text).slice(-160);
      const labels = [...recentText.matchAll(/(?:^|[\n,;])\s*([\p{L}][\p{L}\p{N} _.-]{0,23})\s*:\s*/gu)];
      if (labels.length) currentCardType = labels.at(-1)[1].trim();
    }
    function followingText(node) {
      let current = node;
      while (current && current !== cell) {
        for (let sibling = current.nextSibling; sibling; sibling = sibling.nextSibling) {
          const text = sibling.nodeType === Node.TEXT_NODE ? sibling.data : sibling.textContent || "";
          if (text.trim()) return text;
        }
        current = current.parentNode;
      }
      return "";
    }
    function visit(node) {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "A") {
        if (isCollectionUrl(node.href)) {
          currentCollection = new URL(node.href, location.origin).href;
          currentCollectionName = (node.textContent || "").trim() || currentCollection;
          currentCardType = "";
          recentText = "";
          return;
        }
        const linkText = (node.textContent || "").trim();
        const typeLabel = linkText.match(/^([\p{L}][\p{L}\p{N} _.-]{0,23})\s*:?$/u);
        const nextText = followingText(node);
        // Type links may have card-shaped URLs, so recognize the visible label
        // and its colon before trying to parse the link as a card ID.
        if (currentCollection && typeLabel && (/:\s*$/.test(linkText) || /^\s*:/.test(nextText))) {
          currentCardType = typeLabel[1].trim();
          return;
        }
        const cardId = getCardIdFromUrl(node.href);
        // Some exchange-table layouts put the type label inside the card link
        // itself (for example, "Foil: ABC"), so it never appears as a text
        // node visited before the link. Capture it before recording the card.
        const linkType = (node.textContent || "").match(/^\s*([\p{L}][\p{L}\p{N} _.-]{0,23})\s*:\s*/u);
        if (linkType) currentCardType = linkType[1].trim();
        if (currentCollection && cardId) cardLinks.push({
          element: node, id: cardId, collection: currentCollection, collectionName: currentCollectionName, side,
          cardType: currentCardType, appearance: getStickerAppearance(getCardTextElement(node, cardId), cell)
        });
        return;
      }
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "BR") {
        rememberLabel("\n");
        return;
      }
      if (node.nodeType === Node.TEXT_NODE) {
        if (currentCollection) rememberLabel(node.data);
        // Type markers can be split across nodes/elements ("Foil" + ":").
        const markerOnly = node.data.match(/^\s*([\p{L}][\p{L}\p{N} _.-]{0,23})\s*:\s*$/u);
        if (currentCollection && markerOnly) currentCardType = markerOnly[1].trim();
        if (currentCollection && node.data.trim()) {
          const typePrefix = node.data.match(/^\s*([\p{L}][\p{L}\p{N} _.-]{0,23})\s*:\s*/u);
          if (typePrefix) currentCardType = typePrefix[1].trim();
          segments.push({
            node, collection: currentCollection, collectionName: currentCollectionName, side,
            cardType: currentCardType, appearance: getStickerAppearance(node.parentElement, cell)
          });
        }
        return;
      }
      for (const child of node.childNodes) visit(child);
    }
    visit(cell);
    return { segments, cardLinks };
  }
  function normalizeChecklistType(value) {
    const type = String(value || "").replace(/\s+/g, " ").trim();
    return type === "-" ? "" : type;
  }
  function parseChecklist(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const table = template.content.querySelector("#checklist");
    if (!table) return new Map();
    const rows = [...table.querySelectorAll("tr")];
    let header = null;
    let numberIndex = -1;
    let ratingIndex = -1;
    let soughtIndex = -1;
    let offeredIndex = -1;
    let typeIndex = -1;
    for (const row of rows.slice(0, 8)) {
      const cells = [...row.querySelectorAll("th,td")];
      const labels = cells.map((cell) => cell.textContent.replace(/\s+/g, " ").trim().toLowerCase());
      const rating = labels.findIndex((label) => /^(рейт\.?|рейтинг)$/.test(label));
      const number = labels.findIndex((label) => label === "№" || label === "номер");
      if (rating >= 0 && number >= 0) {
        header = row; numberIndex = number; ratingIndex = rating;
        soughtIndex = labels.findIndex((label) => label === "ищут");
        offeredIndex = labels.findIndex((label) => label === "меняют");
        typeIndex = labels.findIndex((label) => /^(?:тип(?:\s+карточки)?|type|card\s+type|вид)$/.test(label));
        break;
      }
    }
    if (!header) return new Map();
    const ratings = new Map();
    const ambiguousIds = new Set();
    for (const row of rows) {
      if (row === header) continue;
      const cells = [...row.querySelectorAll("th,td")];
      if (cells.length <= Math.max(numberIndex, ratingIndex)) continue;
      const id = normalizeId(cells[numberIndex].textContent);
      const rating = cells[ratingIndex].textContent.trim();
      if (!/^[A-Z0-9](?:[A-Z0-9._-]{0,62}[A-Z0-9])?$/.test(id) || !/^\d+(?:[.,]\d+)?$/.test(rating)) continue;
      const ratingCell = cells[ratingIndex];
      const colorSource = ratingCell.querySelector("[style], [color]") || ratingCell;
      const colorClasses = [...new Set([...ratingCell.classList, ...colorSource.classList])]
        .filter((name) => /(?:rating|rate|rare|rarity|demand|color|green|yellow|orange|red)/i.test(name));
      const entry = {
        value: rating,
        cardType: typeIndex >= 0 ? normalizeChecklistType(cells[typeIndex]?.textContent) : "",
        color: colorSource.style?.color || colorSource.getAttribute("color") || "",
        colorClasses,
        sought: soughtIndex >= 0 ? cells[soughtIndex]?.textContent.trim() : "",
        offered: offeredIndex >= 0 ? cells[offeredIndex]?.textContent.trim() : ""
      };
      const cardType = entry.cardType;
      const previous = ratings.get(id);
      if (!cardType) {
        ratings.set(id, entry);
        ambiguousIds.delete(id);
      } else if (!ambiguousIds.has(id) && (!previous || previous.cardType)) {
        if (previous && normalizeId(previous.cardType) !== normalizeId(cardType)) {
          ratings.delete(id);
          ambiguousIds.add(id);
        } else {
          ratings.set(id, entry);
        }
      }
      if (cardType) ratings.set(checklistKey(id, cardType), entry);
    }
    return ratings;
  }
  async function getChecklist(collectionUrl, signal) {
    try {
      const response = await fetch(collectionUrl, { credentials: "same-origin", signal });
      if (!response.ok) return new Map();
      return parseChecklist(await response.text());
    } catch {
      return new Map();
    }
  }
  function makeRatingBadge(rating) {
    if (!rating || !rating.value) return null;
    const badge = document.createElement("span");
    badge.className = BADGE_CLASS;
    badge.dataset.lspeInjected = "true";
    badge.textContent = " (" + displayRating(rating.value) + ")";
    if (rating.color) badge.style.color = rating.color;
    else if (rating.colorClasses?.length) badge.classList.add(...rating.colorClasses);
    else badge.style.color = ratingColor(rating.value);
    const parts = ["Рейт. = Ищут / Меняют: " + rating.value];
    if (rating.sought !== "" || rating.offered !== "") {
      parts.push("Ищут: " + (rating.sought || "—") + "; Меняют: " + (rating.offered || "—"));
    }
    badge.title = parts.join(". ");
    return badge;
  }
  function checklistKey(id, cardType) { return normalizeId(cardType) + "\u001f" + normalizeId(id); }
  function getRating(ratings, id, cardType = "") {
    if (cardType) {
      const typed = ratings.get(checklistKey(id, cardType));
      if (typed) return typed;
    }
    const fallback = ratings.get(normalizeId(id));
    return fallback;
  }
  function selectionKey(collection, id, cardType = "") { return collection + "\u001f" + normalizeId(cardType) + "\u001f" + normalizeId(id); }
  function selectedHas(side, collection, id, cardType = "") { return selected[side].has(selectionKey(collection, id, cardType)); }
  function refreshSelectedStates() {
    document.querySelectorAll("[data-lspe-key]").forEach((element) => {
      const side = element.dataset.lspeSide;
      const isSelected = selectedHas(side, element.dataset.lspeCollection, element.dataset.lspeId, element.dataset.lspeType);
      element.setAttribute("aria-pressed", String(isSelected));
      element.classList.toggle("lspe-selected", isSelected);
    });
  }
  function toggleSelection(entry) {
    const key = selectionKey(entry.collection, entry.id, entry.cardType);
    const sideItems = selected[entry.side];
    if (sideItems.has(key)) sideItems.delete(key);
    else sideItems.set(key, entry);
    renderProposalTable();
    refreshSelectedStates();
  }
  function ensureCollectionAddAll(anchor, entry) {
    if (!anchor || !entry) return;
    let entries = anchor.__lspeAddAllEntries;
    if (!entries) {
      entries = anchor.__lspeAddAllEntries = new Map();
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lspe-add-all";
      button.textContent = "Добавить все";
      button.title = "Добавить все карточки этой коллекции в предложение";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        for (const item of entries.values()) selected[item.side].set(selectionKey(item.collection, item.id, item.cardType), item);
        renderProposalTable();
        refreshSelectedStates();
      });
      anchor.insertAdjacentElement("afterend", button);
    }
    entries.set(selectionKey(entry.collection, entry.id, entry.cardType), entry);
  }
  function collectionAnchorFor(element, collection) {
    const source = element?.nodeType === Node.ELEMENT_NODE ? element : element?.parentElement;
    const cell = source?.closest("td");
    return cell && [...cell.querySelectorAll("a")].find((link) => isCollectionUrl(link.href) && new URL(link.href, location.origin).href === collection);
  }
  function makeTopSticker(entry, rating, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = SELECTABLE_CLASS;
    button.dataset.lspeKey = selectionKey(entry.collection, entry.id, entry.cardType);
    button.dataset.lspeType = entry.cardType || "";
    button.dataset.lspeSide = entry.side;
    button.dataset.lspeCollection = entry.collection;
    button.dataset.lspeId = entry.id;
    button.setAttribute("aria-pressed", String(selectedHas(entry.side, entry.collection, entry.id, entry.cardType)));
    button.title = entry.collectionName + ": " + entry.id + ". Нажмите, чтобы добавить или убрать из предложения.";
    button.append(document.createTextNode(label));
    const badge = makeRatingBadge(rating);
    if (badge) button.append(badge);
    if (selectedHas(entry.side, entry.collection, entry.id, entry.cardType)) button.classList.add("lspe-selected");
    button.addEventListener("click", () => toggleSelection(entry));
    return button;
  }
  function decorateTextNode(segment, ratings) {
    const { node, collection, collectionName, side, cardType, appearance } = segment;
    const { grayBackground } = appearance;
    if (!node.isConnected || node.parentElement?.closest("." + BADGE_CLASS + ", ." + SELECTABLE_CLASS)) return 0;
    const original = node.data;
    const expression = /[A-Za-z0-9][A-Za-z0-9._-]{0,62}/g;
    let match;
    let last = 0;
    let added = 0;
    const fragment = document.createDocumentFragment();
    while ((match = expression.exec(original))) {
      const end = match.index + match[0].length;
      const spaces = original.slice(end).match(/^\s*/)?.[0].length || 0;
      const terminator = original[end + spaces];
      if (terminator !== undefined && !/[,;.()]|\s/.test(terminator)) continue;
      if (original[end] === ":") continue;
      const rating = getRating(ratings, match[0], grayBackground ? cardType : "");
      if (!rating) continue;
      fragment.append(document.createTextNode(original.slice(last, match.index)));
      const id = match[0];
      const effectiveCardType = grayBackground ? normalizeChecklistType(cardType) : "";
      const entry = { id, collection, collectionName, side, rating, cardType: effectiveCardType, appearance };
      fragment.append(makeTopSticker(entry, rating, id));
      ensureCollectionAddAll(collectionAnchorFor(node, collection), entry);
      last = end;
      added += 1;
    }
    if (!added) return 0;
    fragment.append(document.createTextNode(original.slice(last)));
    node.replaceWith(fragment);
    return added;
  }
  function decorateCardLink(link, ratings) {
    const { element, id, collection, collectionName, side, cardType, appearance } = link;
    const { grayBackground } = appearance;
    if (element.dataset.lspeBound === "true") return 0;
    const rating = getRating(ratings, id, grayBackground ? cardType : "");
    if (!rating) return 0;
    element.dataset.lspeBound = "true";
    const effectiveCardType = grayBackground ? normalizeChecklistType(cardType) : "";
    const entry = { id, collection, collectionName, side, rating, cardType: effectiveCardType, appearance };
    ensureCollectionAddAll(collectionAnchorFor(element, collection), entry);
    element.dataset.lspeKey = selectionKey(collection, id, effectiveCardType);
    element.dataset.lspeType = effectiveCardType;
    element.dataset.lspeSide = side;
    element.dataset.lspeCollection = collection;
    element.dataset.lspeId = id;
    element.setAttribute("aria-pressed", String(selectedHas(side, collection, id, effectiveCardType)));
    element.setAttribute("aria-label", (element.textContent.trim() || id) + ", " + collectionName + ". Нажмите, чтобы добавить или убрать из предложения.");
    element.classList.add("lspe-selectable-link");
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleSelection(entry);
    });
    if (rating && element.dataset.lspeRatingAdded !== "true") {
      const badge = makeRatingBadge(rating);
      if (badge) {
        element.dataset.lspeRatingAdded = "true";
        element.insertAdjacentElement("afterend", badge);
      }
    }
    return 1;
  }
  function renderSide(targetCell, items) {
    targetCell.replaceChildren();
    if (!items.size) {
      targetCell.textContent = "Пока ничего не выбрано";
      return;
    }
    const groups = new Map();
    for (const entry of items.values()) {
      if (!groups.has(entry.collection)) groups.set(entry.collection, { name: entry.collectionName, items: [] });
      groups.get(entry.collection).items.push(entry);
    }
    for (const group of groups.values()) {
      group.items.sort((a, b) => a.id.localeCompare(b.id, "ru", { numeric: true, sensitivity: "base" }));
      const groupElement = document.createElement("div");
      groupElement.className = "lspe-collection-group";
      const heading = document.createElement("strong");
      heading.className = "lspe-collection-name";
      heading.append(document.createTextNode(group.name + " (" + group.items.length + ")"));
      const removeAll = document.createElement("button");
      removeAll.type = "button";
      removeAll.className = "lspe-remove-all";
      removeAll.textContent = "Убрать все";
      removeAll.title = "Убрать все карточки этой коллекции из предложения";
      removeAll.addEventListener("click", () => {
        for (const entry of group.items) {
          items.delete(selectionKey(entry.collection, entry.id, entry.cardType));
        }
        renderProposalTable();
        refreshSelectedStates();
      });
      heading.append(removeAll);
      groupElement.append(heading);
      const byType = new Map();
      for (const entry of group.items) {
        const type = normalizeChecklistType(entry.cardType);
        if (!byType.has(type)) byType.set(type, []);
        byType.get(type).push(entry);
      }
      const orderedTypes = [...byType.entries()].sort(([typeA], [typeB]) => {
        if (!typeA) return -1;
        if (!typeB) return 1;
        return typeA.localeCompare(typeB, "ru", { numeric: true, sensitivity: "base" });
      });
      for (const [type, typedItems] of orderedTypes) {
        typedItems.sort((a, b) => a.id.localeCompare(b.id, "ru", { numeric: true, sensitivity: "base" }));
        const list = document.createElement("div");
        list.className = "lspe-proposal-items";
        const appearance = typedItems[0].appearance;
        list.style.fontSize = appearance.fontSize;
        list.style.fontFamily = appearance.fontFamily;
        if (type) {
          const typeHeading = document.createElement("div");
          typeHeading.className = "lspe-card-type";
          typeHeading.textContent = type + ": ";
          list.append(typeHeading);
        }
        for (const [index, entry] of typedItems.entries()) {
          if (index > 0) list.append(document.createTextNode(", "));
          const button = document.createElement("button");
          button.type = "button";
          button.className = "lspe-proposal-item";
          const { fontSize, fontFamily, grayBackground } = entry.appearance;
          button.style.fontSize = fontSize;
          button.style.fontFamily = fontFamily;
          if (grayBackground) {
            button.classList.add("lspe-gray-sticker");
            button.style.backgroundColor = grayBackground;
          }
          button.textContent = entry.id;
          button.title = "Нажмите, чтобы убрать карточку из предложения";
          const badge = makeRatingBadge(entry.rating);
          if (badge) button.append(badge);
          button.addEventListener("click", () => toggleSelection(entry));
          list.append(button);
        }
        groupElement.append(list);
      }
      targetCell.append(groupElement);
    }
  }
  function renderProposalTable() {
    const table = document.getElementById(PROPOSAL_TABLE_ID);
    if (!table) return;
    const [fromMeCell, fromYouCell] = table.querySelectorAll("tbody td");
    table.querySelector('[data-lspe-count="fromMe"]').textContent = "От меня (" + selected.fromMe.size + ")";
    table.querySelector('[data-lspe-count="fromYou"]').textContent = "От Вас (" + selected.fromYou.size + ")";
    renderSide(fromMeCell, selected.fromMe);
    renderSide(fromYouCell, selected.fromYou);
  }
  function findCloseLink() {
    return [...document.querySelectorAll("a")].find((link) => /закрыть окно/i.test(link.textContent || "")) || null;
  }
  function createProposalUI(exchangeTable) {
    const table = exchangeTable.cloneNode(false);
    table.removeAttribute("id");
    table.id = PROPOSAL_TABLE_ID;
    table.classList.add("lspe-proposal-table");
    const caption = document.createElement("caption");
    caption.className = "lspe-proposal-title";
    caption.textContent = "Предложить обмен";
    const pageTitle = [...document.querySelectorAll("h1, h2")].find((heading) =>
      /возможный обмен с коллекционером/i.test(heading.textContent || "")
    );
    if (pageTitle) {
      const pageTitleStyle = getComputedStyle(pageTitle);
      caption.style.font = pageTitleStyle.font;
      caption.style.color = pageTitleStyle.color;
      caption.style.textAlign = pageTitleStyle.textAlign;
    }
    table.append(caption);
    const sourceCell = exchangeTable.querySelector("td.swap_numbers") || exchangeTable.querySelector("td");
    if (sourceCell) {
      const sourceStyle = getComputedStyle(sourceCell);
      table.style.fontFamily = sourceStyle.fontFamily;
      table.style.fontSize = sourceStyle.fontSize;
      table.style.lineHeight = sourceStyle.lineHeight;
    }
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    for (const side of ["fromMe", "fromYou"]) {
      const th = document.createElement("th");
      th.dataset.lspeCount = side;
      th.textContent = side === "fromMe" ? "От меня (0)" : "От Вас (0)";
      headerRow.append(th);
    }
    thead.append(headerRow);
    table.append(thead);
    const row = document.createElement("tr");
    row.append(document.createElement("td"), document.createElement("td"));
    const tbody = document.createElement("tbody");
    tbody.append(row);
    table.append(tbody);

    const closeLink = findCloseLink();
    exchangeTable.insertAdjacentElement("afterend", table);

    const prepareButton = document.createElement("button");
    prepareButton.type = "button";
    prepareButton.className = "lspe-prepare-message";
    prepareButton.textContent = "Подготовить сообщение";
    prepareButton.addEventListener("click", prepareMessage);
    if (closeLink) closeLink.insertAdjacentElement("afterend", prepareButton);
    else table.insertAdjacentElement("afterend", prepareButton);
    const status = document.createElement("span");
    status.id = "lspe-message-status";
    status.setAttribute("role", "status");
    prepareButton.insertAdjacentElement("afterend", status);
    renderProposalTable();
  }
  function formatSideMessage(side, title) {
    const items = [...selected[side].values()];
    if (!items.length) return title + " (0 шт.):\nничего не выбрано";
    const lines = [title + " (" + items.length + " шт.):"];
    const collections = new Map();
    for (const entry of items) {
      if (!collections.has(entry.collection)) {
        collections.set(entry.collection, { name: entry.collectionName, ordinary: [], types: new Map() });
      }
      const collection = collections.get(entry.collection);
      if (entry.cardType) {
        if (!collection.types.has(entry.cardType)) collection.types.set(entry.cardType, []);
        collection.types.get(entry.cardType).push(entry.id);
      } else {
        collection.ordinary.push(entry.id);
      }
    }
    const sortIds = (ids) => ids.sort((a, b) => a.localeCompare(b, "ru", { numeric: true, sensitivity: "base" }));
    for (const collection of collections.values()) {
      lines.push(collection.name + ":");
      if (collection.ordinary.length) lines.push("- " + sortIds(collection.ordinary).join(", "));
      for (const [cardType, ids] of collection.types) {
        lines.push("- " + cardType + ": " + sortIds(ids).join(", "));
      }
    }
    return lines.join("\n");
  }
  function buildMessage() {
    return [
      "Добрый день! Предлагаю обмен:",
      "",
      formatSideMessage("fromMe", "От меня"),
      "",
      formatSideMessage("fromYou", "От Вас"),
      "",
      "Предложение составлено при помощи " + PRODUCT_NAME + " (" + PROJECT_LINK + ")."
    ].join("\n");
  }
  function findMessageField() {
    const documents = [];
    try { if (window.opener && !window.opener.closed) documents.push(window.opener.document); } catch { /* Cross-origin window access may be blocked. */ }
    try { if (window.parent && window.parent !== window) documents.push(window.parent.document); } catch { /* Cross-origin window access may be blocked. */ }
    documents.push(document);
    for (const doc of documents) {
      const fields = [...doc.querySelectorAll("textarea:not([disabled]):not([readonly])")]
        .filter((field) => field.getClientRects().length > 0);
      if (!fields.length) continue;
      const named = fields.find((field) => /message|comment|text|msg|сообщ/i.test(field.name + " " + field.id + " " + field.placeholder));
      return named || fields.at(-1);
    }
    return null;
  }
  function prepareMessage() {
    const field = findMessageField();
    const status = document.getElementById("lspe-message-status");
    if (!field) {
      if (status) status.textContent = "Не нашёл поле сообщения в окне диалога. Откройте диалог рядом и повторите.";
      return;
    }
    const message = buildMessage();
    field.value = field.value.trim()
      ? field.value.trimEnd() + "\n\n" + message
      : message;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    field.focus();
    if (status) status.textContent = "Шаблон добавлен в поле сообщения. Проверьте и отправьте его вручную.";
    selected.fromMe.clear();
    selected.fromYou.clear();
    for (const anchor of document.querySelectorAll("a")) {
      if (!anchor.__lspeAddAllEntries) continue;
      anchor.__lspeAddAllEntries.clear();
      delete anchor.__lspeAddAllEntries;
      if (anchor.nextElementSibling?.classList.contains("lspe-add-all")) anchor.nextElementSibling.remove();
    }
    if (field.ownerDocument !== document && window.opener && !window.opener.closed) {
      window.close();
      return;
    }
    renderProposalTable();
    refreshSelectedStates();
  }
  async function enhanceVisibleExchange() {
    const exchangeTable = locateExchangeTable();
    if (!exchangeTable) return true;
    const controller = new AbortController();
    const stopWhenHidden = () => {
      if (document.visibilityState !== "visible") controller.abort();
    };
    const stopOnNavigation = () => controller.abort();
    document.addEventListener("visibilitychange", stopWhenHidden);
    window.addEventListener("pagehide", stopOnNavigation, { once: true });
    try {
      const cells = locateExchangeCells(exchangeTable);
      const cellData = cells.map(({ cell, side }) => collectCellSegments(cell, side));
      const urls = [...new Set(cellData.flatMap(({ segments, cardLinks }) => [
        ...segments.map((segment) => segment.collection),
        ...cardLinks.map((link) => link.collection)
      ]))];
      const maps = new Map();
      for (const url of urls) {
        if (controller.signal.aborted) return false;
        maps.set(url, await getChecklist(url, controller.signal));
      }
      if (controller.signal.aborted || document.visibilityState !== "visible") return false;
      for (const { segments, cardLinks } of cellData) {
        for (const segment of segments) decorateTextNode(segment, maps.get(segment.collection) || new Map());
        for (const cardLink of cardLinks) decorateCardLink(cardLink, maps.get(cardLink.collection) || new Map());
      }
      createProposalUI(exchangeTable);
      return true;
    } finally {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      window.removeEventListener("pagehide", stopOnNavigation);
    }
  }
  async function enhanceExchange() {
    let leaving = false;
    const onPageHide = () => { leaving = true; };
    window.addEventListener("pagehide", onPageHide);
    try {
      while (!leaving) {
        if (document.visibilityState !== "visible") {
          await new Promise((resolve) => {
            const finish = () => {
              document.removeEventListener("visibilitychange", onVisibility);
              window.removeEventListener("pagehide", finish);
              resolve();
            };
            const onVisibility = () => {
              if (document.visibilityState === "visible") finish();
            };
            document.addEventListener("visibilitychange", onVisibility);
            window.addEventListener("pagehide", finish, { once: true });
          });
        }
        if (leaving || await enhanceVisibleExchange()) return;
      }
    } finally {
      window.removeEventListener("pagehide", onPageHide);
    }
  }
  enhanceExchange();
})();

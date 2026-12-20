(() => {
  const logo = document.querySelector('#logo img[src="/i/ls-logo-hd.png"]');
  if (!logo || document.querySelector(".lspe-header-brand")) return;

  const brand = document.createElement("span");
  brand.className = "lspe-header-brand";
  brand.style.cssText = "display:inline-block;vertical-align:top;margin-left:6px;width:111px;text-align:center;";

  const project = document.createElement("a");
  project.href = "https://github.com/das1204/LS-PRO-exchanger";
  project.target = "_blank";
  project.rel = "noopener noreferrer";
  project.setAttribute("aria-label", "LS-PRO-exchanger на GitHub");
  const mark = document.createElement("img");
  mark.className = "lspe-header-mark";
  mark.src = chrome.runtime.getURL("imgs/pro-mark.png");
  mark.alt = "LS PRO";
  mark.width = 111;
  mark.height = 62;
  mark.style.cssText = "display:block;object-fit:contain;border:0;";
  project.append(mark);

  const forum = document.createElement("a");
  forum.className = "lspe-header-forum";
  forum.href = "https://www.laststicker.ru/blog/post1129881/";
  forum.textContent = "Тема на форуме";
  forum.target = "_blank";
  forum.rel = "noopener noreferrer";
  forum.style.cssText = "display:block;margin-top:10px;font-size:.9em;color:#666;text-decoration:underline;white-space:nowrap;";

  brand.append(project, forum);
  (logo.closest("a") || logo).insertAdjacentElement("afterend", brand);
})();
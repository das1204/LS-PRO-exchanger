const { test, expect, chromium } = require("@playwright/test");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

test("proposal preserves separators, gray types and source typography", async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "lspe-test-"));
  const extension = path.resolve(".");
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension]
    });
    await context.route("https://www.laststicker.ru/**", async (route) => {
      const url = new URL(route.request().url());
      const body = url.pathname.includes("/exchange/")
        ? '<style>td, th { font: 16px Arial; } .list { font: 12px Georgia; }</style><table id="exchange" width="90%" align="center"><tr><th>Нужно от вас (4)</th><th>Вам нужно (0)</th></tr><tr><td class="swap_numbers"><a href="/cards/panini_fantastic_beasts/">PANINI</a><br><span class="list">79, 90<br><u>Gold foil</u>: <span style="background-color:#ddd">55</span><br><u>Metal</u>: <span style="background-color:#ccc">3</span></span></td><td class="swap_numbers">Нечего предложить</td></tr></table><textarea name="message"></textarea>'
        : '<table id="checklist"><tr><th>№</th><th>Тип</th><th>Рейт.</th></tr><tr><td>79</td><td>Metal</td><td>0,14</td></tr><tr><td>90</td><td>-</td><td>0,20</td></tr><tr><td>55</td><td>блестящая</td><td>4,53</td></tr><tr><td>3</td><td>Metal</td><td>3,10</td></tr></table>';
      await route.fulfill({ contentType: "text/html; charset=utf-8", body });
    });
    const page = await context.newPage();
    await page.goto("https://www.laststicker.ru/users/123/exchange/");
    for (const id of ["79", "90", "55", "3"]) await page.locator('[data-lspe-id="' + id + '"]').click();
    const proposal = page.locator("#lspe-proposal-table");
    await expect(proposal.locator(".lspe-card-type")).toHaveCount(2);
    await expect(proposal.locator(".lspe-card-type").first()).toHaveCSS("display", "inline");
    await expect(proposal).toContainText("Gold foil:");
    await expect(proposal).not.toContainText("блестящая");
    await expect(proposal).toContainText(/79.*?,\s*90/);
    const item = (id) => proposal.locator(".lspe-proposal-item").filter({ hasText: new RegExp("^" + id + "\\b") });
    await expect(item("79")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(item("55")).toHaveCSS("background-color", "rgb(221, 221, 221)");
    await expect(item("3")).toHaveCSS("background-color", "rgb(204, 204, 204)");
    await expect(item("79")).toHaveCSS("font-size", "12px");
    await expect(item("79")).toHaveCSS("font-family", "Georgia");
    for (const width of [1200, 650, 400]) {
      await page.setViewportSize({ width, height: 800 });
      const original = await page.locator("#exchange").boundingBox();
      const added = await proposal.boundingBox();
      expect(Math.abs(original.width - added.width)).toBeLessThanOrEqual(1);
    }
    await page.getByText("Подготовить сообщение", { exact: true }).click();
    await expect(page.locator("textarea")).toHaveValue(/79, 90/);
    await expect(page.locator("textarea")).toHaveValue(/- Gold foil: 55/);
    await expect(page.locator("textarea")).toHaveValue(/- 79, 90/);
    await expect(page.locator("textarea")).not.toHaveValue(/4,53/);

    await expect(proposal).toContainText("Пока ничего не выбрано");
  } finally {
    if (context) await context.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
});


test("collection pages stay untouched with an exchange open", async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "lspe-scope-"));
  const extension = path.resolve(".");
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension]
    });
    let checklistFetches = 0;
    await context.route("https://www.laststicker.ru/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.resourceType() === "fetch") checklistFetches++;
      const body = url.pathname.includes("/exchange/")
        ? '<table><tr><th>Нужно от вас (1)</th><th>Вам нужно (0)</th></tr><tr><td class="swap_numbers"><a href="/cards/demo/">Demo</a><br>79</td><td class="swap_numbers">Нечего предложить</td></tr></table>'
        : '<table id="checklist"><tr><th>№</th><th>Рейт.</th></tr><tr><td>79</td><td>0,14</td></tr></table>';
      await route.fulfill({ contentType: "text/html; charset=utf-8", body });
    });
    const exchange = await context.newPage();
    await exchange.goto("https://www.laststicker.ru/users/123/exchange/");
    await expect(exchange.locator("#lspe-proposal-table")).toBeVisible();
    expect(checklistFetches).toBe(1);

    const browsing = await context.newPage();
    for (const pathname of ["/cards/", "/cards/demo/", "/cards/demo/79/"]) {
      await browsing.goto("https://www.laststicker.ru" + pathname);
      await expect(browsing.locator("#lspe-proposal-table, .lspe-sticker, .lspe-rating")).toHaveCount(0);
    }
    await browsing.waitForTimeout(200);
    expect(checklistFetches).toBe(1);
    await expect(exchange.locator("#lspe-proposal-table")).toBeAttached();
  } finally {
    if (context) await context.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
});


test("preparing a message closes the exchange popup and preserves the draft", async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "lspe-popup-"));
  const extension = path.resolve(".");
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension]
    });
    await context.route("https://www.laststicker.ru/**", async (route) => {
      const url = new URL(route.request().url());
      let body;
      if (url.pathname === "/users/123/") {
        body = '<textarea name="message">Existing draft</textarea><button onclick="window.open(\'/users/123/exchange/\')">Exchange</button>';
      } else if (url.pathname.includes("/exchange/")) {
        body = '<table><tr><th>Нужно от вас (1)</th><th>Вам нужно (0)</th></tr><tr><td class="swap_numbers"><a href="/cards/demo/">Demo</a><br>79</td><td class="swap_numbers">Нечего предложить</td></tr></table>';
      } else {
        body = '<table id="checklist"><tr><th>№</th><th>Рейт.</th></tr><tr><td>79</td><td>0,14</td></tr></table>';
      }
      await route.fulfill({ contentType: "text/html; charset=utf-8", body });
    });
    const chat = await context.newPage();
    await chat.goto("https://www.laststicker.ru/users/123/");
    const [popup] = await Promise.all([
      chat.waitForEvent("popup"),
      chat.getByRole("button", { name: "Exchange" }).click()
    ]);
    await popup.locator('[data-lspe-id="79"]').click();
    await Promise.all([
      popup.waitForEvent("close"),
      popup.getByText("Подготовить сообщение", { exact: true }).click()
    ]);
    await expect(chat.locator("textarea")).toHaveValue(/Existing draft[\s\S]*- 79/);
  } finally {
    if (context) await context.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
});

test("brand sits beside the site logo and skips collection pages", async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "lspe-brand-test-"));
  const extension = path.resolve(".");
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      args: ["--disable-extensions-except=" + extension, "--load-extension=" + extension]
    });
    await context.route("https://www.laststicker.ru/**", async (route) => {
      if (new URL(route.request().url()).pathname === "/i/ls-logo-hd.png") {
        await route.fulfill({ contentType: "image/png", body: await fs.readFile(path.join(extension, "imgs/pro-mark.png")) });
      } else {
        await route.fulfill({ contentType: "text/html", body: '<div id="logo"><img src="/i/ls-logo-hd.png" width="334" height="62"><div>Header</div></div>' });
      }
    });
    const page = await context.newPage();
    await page.goto("https://www.laststicker.ru/");
    const mark = page.locator(".lspe-header-mark");
    await expect(mark).toHaveCount(1);
    await expect.poll(() => mark.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
    const original = await page.locator("#logo img").first().boundingBox();
    const added = await mark.boundingBox();
    expect(added.x).toBeGreaterThan(original.x + original.width);
    expect(added.y).toBe(original.y);
    await expect(mark.locator("..")).toHaveAttribute("href", "https://github.com/das1204/LS-PRO-exchanger");
    const forum = page.getByText("Тема на форуме", { exact: true });
    await expect(forum).toHaveAttribute("href", "https://www.laststicker.ru/blog/post1129881/");
    expect((await forum.boundingBox()).y).toBeGreaterThan(added.y + added.height);
    const [topic] = await Promise.all([page.waitForEvent("popup"), forum.click()]);
    await expect(topic).toHaveURL("https://www.laststicker.ru/blog/post1129881/");
    await topic.close();
    expect(page.url()).toBe("https://www.laststicker.ru/");
    await page.goto("https://www.laststicker.ru/cards/demo/");
    await expect(mark).toHaveCount(0);
  } finally {
    if (context) await context.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
});
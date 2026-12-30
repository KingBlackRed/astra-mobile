"use strict";
(() => {
  const $ = (s) => document.querySelector(s),
    box = $("#promptBox"),
    modal = $("#settingsDialog"),
    msg = $("#notice"),
    send = $("#send"),
    arrow = send.innerHTML;
  const c = $("canvas").getContext("2d");
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  for (let [x, y] of [
    [28, 39],
    [51, 19],
    [109, 8],
    [139, 35],
    [156, 57],
    [44, 59],
    [128, 65],
    [72, 7],
    [21, 63],
    [99, 24],
    [122, 42],
  ]) {
    rect(x, y, 2, 2, "#c7afff");
    if (x % 2) {
      rect(x - 2, y, 6, 1, "#ffdf99");
      rect(x, y - 2, 1, 6, "#ffdf99");
    }
  }
  for (let j = -9; j <= 9; j++)
    for (let i = -9; i <= 9; i++)
      if (i * i + j * j < 83 && (i - 4) ** 2 + (j + 3) ** 2 > 66)
        rect(129 + i, 15 + j, 1, 1, "#ffe4a4");
  rect(39, 73, 104, 2, "#695695");
  rect(54, 75, 76, 2, "#41345d");
  const colors = {
    o: "#ed884c",
    y: "#ffb65f",
    p: "#ff9386",
    w: "#fff0cc",
    b: "#271931",
  };
  [
    "..o.........o..",
    "..oyo.....oyo..",
    "..opyyyyyyypo..",
    "..oyyooyoyyyo..",
    ".oyyyyyyyyyyyo.",
    ".oyybyyyyybyyo.",
    ".oyybyybyybyyo.",
    ".oyppwwwwwppyo.",
    "..oywwwwwwwyo..",
    "...oyyyyyyyo...",
    "..oyywwwwwyyo..",
    "..ooywwwwwyyo..",
    "..oyywwwwwyyo..",
    "..oywwyywwyyo..",
  ].forEach((r, y) =>
    [...r].forEach((v, x) => {
      if (colors[v]) rect(58 + x * 3, 31 + y * 3, 3, 3, colors[v]);
    }),
  );
  rect(47, 67, 19, 6, colors.o);
  rect(44, 57, 6, 13, colors.y);
  rect(44, 55, 6, 5, colors.w);
  rect(53, 67, 4, 6, colors.y);
  for (let i = 0; i < 20; i++) {
    let x = 85 - Math.floor(i / 6);
    rect(x, 51 + i, 34, 1, "#d0baff");
    rect(x + 2, 51 + i, 32, 1, "#9177d8");
  }
  rect(98, 58, 3, 7, "#eee4ff");
  rect(96, 60, 7, 3, "#eee4ff");
  rect(71, 70, 46, 3, "#baa5f5");
  const relay = "https://astra-mobile-relay.astra-kingblackred.workers.dev";
  // Only the configured Xingchi provider uses the dedicated Cloudflare relay.
  const provider = "https://api.xingchiapi.com";
  const throughRelay = (url) => new URL(url).origin === provider;
  let pausedUntil = 0;
  const pauseMessage =
    "Đã hết lượt Workers Free. Thử lại sau 07:00 giờ Việt Nam khi hạn mức được đặt lại.";
  async function providerFetch(url, options) {
    if (!throughRelay(url)) return fetch(url, options);
    if (Date.now() < pausedUntil) throw new Error(pauseMessage);
    const r = await fetch(relay + new URL(url).pathname, {
      ...options,
      cache: "no-store",
    });
    if (
      !r.ok &&
      (r.headers.get("cf-error-code") === "1027" ||
        /(?:Error|code["']?[: ])\s*1027\b/i.test(
          (await r.clone().text()).slice(0, 8000),
        ))
    ) {
      pausedUntil = (Math.floor(Date.now() / 86400000) + 1) * 86400000;
      throw new Error(pauseMessage);
    }
    return r;
  }
  let endpoint = "",
    token = "",
    items = [],
    running,
    model = "",
    mode = "";
  const effortButton = $("#effort"),
    picker = $("#effortDialog");
  const labels = {
    "": "Tự động",
    none: "Tắt",
    minimal: "Tối thiểu",
    low: "Thấp",
    medium: "Vừa",
    high: "Cao",
    xhigh: "Rất cao",
    max: "Max",
    ultra: "Ultra",
  };
  let effort = "";
  const levelsByModel = new Map();
  function levels() {
    const supported = levelsByModel.get(model);
    const fallback = /^gpt-6[.](1-sol|3-astra)(-|$)/i.test(model)
      ? ["low", "medium", "high", "xhigh", "max", "ultra"]
      : ["low", "medium", "high", "xhigh"];
    return Object.keys(labels).filter(
      (k) => !k || (supported ?? fallback).includes(k),
    );
  }
  function refreshEffort() {
    const available = levels();
    if (!available.includes(effort) && (token || levelsByModel.has(model)))
      effort = "";
    if (!available.includes(effort)) available.push(effort);
    $("#effortLabel").textContent = effort ? labels[effort] : "Nỗ lực";
    effortButton.setAttribute(
      "aria-label",
      "Mức nỗ lực suy luận, " + labels[effort],
    );
    effortButton.title = "Nỗ lực suy luận · " + labels[effort];
    $("#effortChoices").replaceChildren(
      ...available.map((k) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.level = k;
        button.setAttribute("aria-pressed", String(k === effort));
        const name = document.createElement("span");
        name.textContent = labels[k];
        const value = document.createElement("small");
        value.textContent = k || "Theo model";
        button.append(name, value);
        button.onclick = () => {
          effort = k;
          saveThread();
          picker.close();
          refreshEffort();
        };
        return button;
      }),
    );
    $("#effortHelp").textContent =
      available.length === 1
        ? "Model này không có mức tùy chỉnh."
        : (levelsByModel.has(model) ? "" : "Các mức có thể khác tùy model. ") +
          "Mức cao hơn có thể tốn thêm thời gian và token. Chọn Tự động để dùng mặc định của model.";
  }
  effortButton.onclick = () => {
    refreshEffort();
    picker.showModal();
    picker.querySelector("[aria-pressed=true]").focus();
  };
  $("#closeEffort").onclick = () => picker.close();
  refreshEffort();
  function explainFailure(r, url) {
    if (
      !throughRelay(url) ||
      !r.headers.get("X-Astra-Status")?.startsWith("upstream-")
    )
      return "";
    const tip = {
      effort: "Kiểm tra mức nỗ lực. Chọn Tự động rồi gửi lại.",
      key: "Kiểm tra lại API key và trạng thái của khóa.",
      expired: "Khóa hoặc gói dịch vụ đã hết hạn. Kiểm tra tài khoản Xingchi.",
      client:
        "Gói API giới hạn ứng dụng được phép sử dụng. Kiểm tra quyền dùng web bên thứ ba.",
      model:
        "Model không khả dụng với khóa này. Chọn model khác trong danh sách.",
      balance: "Kiểm tra số dư hoặc hạn mức còn lại của tài khoản Xingchi.",
      plan: "Kiểm tra gói dịch vụ và quyền truy cập API của bạn.",
      region: "Nhà cung cấp giới hạn khu vực truy cập.",
      network: "Nhà cung cấp giới hạn địa chỉ IP được phép kết nối.",
      endpoint: "Kiểm tra định dạng API trong Cài đặt nâng cao.",
      quota: "Đã chạm giới hạn của nhà cung cấp. Kiểm tra hạn mức Xingchi.",
    }[r.headers.get("X-Astra-Reason")];
    if (tip) return "Xingchi " + r.status + " • " + tip;
    if (
      r.status === 403 &&
      list.selectedOptions[0]?.dataset.manual &&
      new URL(url).pathname.endsWith("/models") === false
    )
      return "Xingchi 403 • Model này không có trong danh sách API. Hãy chọn model khác ở dưới.";
    if (r.status === 403)
      return "Xingchi 403 • Yêu cầu bị từ chối. Kiểm tra quyền dùng model và ứng dụng bên thứ ba với Xingchi.";
    if (r.status === 400 && effort)
      return "Xingchi 400 • Hãy thử chọn Nỗ lực → Tự động rồi gửi lại.";
    return "";
  }

  function settings() {
    $("#error").textContent = "";
    $("#pass").value = "";
    $("#pass").required = !token;
    $("#cancel").textContent = token ? "Đóng" : "Xem giao diện";
    $("#off").hidden = !token;
    $("#pass").placeholder = token
      ? "Để trống để giữ khóa cùng máy chủ"
      : "Chỉ giữ trong tab này";
    $("#settingsDialog h2").textContent = token
      ? "Cài đặt API"
      : "Đăng nhập Astra";
    $("#save").textContent = token ? "Áp dụng" : "Đăng nhập";
    $("details").open = !!token;
    modal.showModal();
  }
  $("#connect").onclick = settings;
  $("#cancel").onclick = () => modal.close();
  modal.onclose = () => ($("#pass").value = "");
  function update() {
    $("#state").textContent = token ? "Đã thiết lập" : "Kết nối API";
    $("i").style.background = token ? "#b89aff" : "";
    $("#model").textContent = model || "Trợ lý lập trình";
    modal.close();
  }
  $("#off").onclick = () => {
    resetConnection();
    model = mode = effort = "";
    newThread();
    update();
    settings();
  };
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const err = $("#error");
    try {
      const u = new URL($("#url").value.trim()),
        k = getKey(u),
        m = $("#name").value.trim();
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.search ||
        u.hash ||
        !k ||
        !m
      )
        throw Error();
      const path = u.pathname.replace(/[/]+$/, "");
      const opt = $("#mode").value;
      const base = path.replace(/[/](responses|chat[/]completions)$/, "");
      const target = u.origin + (base || "/v1") + "/" + opt;
      if (
        (items.length || box.value) &&
        homeOrigin &&
        u.origin !== homeOrigin &&
        !confirm(
          "Chuyển từ " +
            new URL(homeOrigin).host +
            " sang " +
            u.host +
            "? Lần gửi tiếp theo sẽ chia sẻ ngữ cảnh của cuộc trò chuyện với máy chủ mới.",
        )
      )
        return;
      msg.textContent = "";
      if (!list.options.length) {
        $("#save").disabled = true;
        const ok = await $("#load").onclick();
        $("#save").disabled = false;
        if (
          !modal.open ||
          k !== getKey(new URL($("#url").value)) ||
          u.href !== new URL($("#url").value).href ||
          ok === false
        )
          return;
        if (!ok)
          msg.textContent =
            "Chưa xác minh được khóa. Nếu gửi thất bại, kiểm tra Base URL và quyền CORS của nhà cung cấp.";
      }
      homeOrigin = u.origin;
      if (token && (target !== endpoint || token !== k)) effort = "";
      endpoint = target;
      mode = opt;
      model = m;
      if (list.options.length) {
        if (!Array.from(list.options).some((o) => o.value === m)) {
          const manual = new Option(m + " (nhập tay)", m);
          manual.dataset.manual = "true";
          list.add(manual);
        }
        list.value = m;
        if (list.selectedOptions[0]?.dataset.manual)
          msg.textContent =
            "Model này không có trong danh sách API. Bạn có thể chọn model khác ở dưới.";
        list.hidden = false;
        $("#model").hidden = true;
      }
      refreshEffort();
      token = k;
      saveThread();
      update();
      if (matchMedia("(pointer:fine)").matches) box.focus();
    } catch {
      err.textContent = "Nhập URL HTTPS không chứa khóa, tên model và API key.";
    }
  };
  async function api(url, key, { input }, signal) {
    const body =
      mode === "responses"
        ? { model, input, store: false, stream: false }
        : { model, messages: input, stream: false };
    if (effort) {
      if (mode === "responses") body.reasoning = { effort };
      else body.reasoning_effort = effort;
    }
    let r;
    try {
      r = await providerFetch(url, {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if (err.message === pauseMessage || err.name === "AbortError") throw err;
      throw Error(
        throughRelay(url)
          ? "Không kết nối được Worker. Kiểm tra mạng hoặc hạn mức Cloudflare."
          : "Không gọi được API. Kiểm tra mạng, Base URL và quyền CORS của nhà cung cấp.",
      );
    }
    if (!r.ok)
      throw Error(
        explainFailure(r, url) ||
          "HTTP " +
            r.status +
            " • " +
            ({
              401: "Kiểm tra API key.",
              403: "Kiểm tra quyền truy cập.",
              404: "Kiểm tra URL, định dạng và tên model.",
              429: "Đã chạm hạn mức. Thử lại sau.",
            }[r.status] || "Kiểm tra cấu hình API và tên model."),
      );
    const a = await r.json().catch(() => null);
    if (!a) throw Error("Cần API trả JSON, hỗ trợ stream: false.");
    const choice = a.choices?.[0];
    let text =
      choice?.message?.content ??
      a.output_text ??
      a.output
        ?.flatMap((o) => o.content || [])
        .map((p) => p.text || p.refusal)
        .join("");
    if (Array.isArray(text)) text = text.map((p) => p.text).join("");
    if (typeof text !== "string" || !text)
      throw Error("Không đọc được phản hồi. Kiểm tra định dạng API.");
    $("#state").textContent = "Đã kết nối";
    $("i").style.background = "#72e7ba";
    return {
      text,
      partial: a.status === "incomplete" || choice?.finish_reason === "length",
    };
  }
  function resize() {
    box.style.height = "auto";
    box.style.height = box.scrollHeight + "px";
  }
  box.oninput = () => {
    resize();
    saveThread(true);
  };
  const viewport = window.visualViewport;
  function fitKeyboard() {
    if (!viewport || viewport.scale !== 1) return;
    const root = document.documentElement;
    root.style.setProperty("--screen", Math.floor(viewport.height) + "px");
    root.style.setProperty("--top", Math.round(viewport.offsetTop) + "px");
    root.classList.toggle("compact", viewport.height < 525);
  }
  viewport?.addEventListener("resize", fitKeyboard);
  viewport?.addEventListener("scroll", fitKeyboard);
  fitKeyboard();
  document.querySelectorAll("#ideas button").forEach(
    (b, i) =>
      (b.onclick = () => {
        box.value =
          [
            "Viết giúp tôi ",
            "Tìm và sửa lỗi trong đoạn code sau:\n",
            "Giải thích từng bước đoạn code sau:\n",
          ][i] + box.value;
        resize();
        saveThread(true);
        box.focus();
      }),
  );
  $("#attach").onclick = () => $("#file").click();
  $("#file").onchange = async (e) => {
    const selectedThread = activeId;
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    try {
      if (f.size > 96000) throw Error();
      let s = box.value + "\n" + f.name + "\n" + (await f.text());
      if (activeId !== selectedThread || running) return;
      if (s.length > 24000 || /[\x00\uFFFD]/.test(s)) throw Error();
      box.value = s;
      saveThread(true);
      resize();
      msg.textContent = "Kiểm tra và xóa thông tin bí mật trước khi gửi.";
    } catch {
      msg.textContent = "Chọn tệp UTF-8, tổng tối đa 24.000 ký tự.";
    }
  };
  function show(role, value, scroll = true) {
    let el = document.createElement("article");
    el.className = role;
    value.split(String.fromCharCode(96).repeat(3)).forEach((s, i) => {
      if (i % 2 === 0) {
        el.append(s);
        return;
      }
      let pre = document.createElement("pre"),
        btn = document.createElement("button");
      btn.textContent = "Sao chép";
      let code = s.replace(/^[\w.+#-]*\n/, "");
      btn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(code);
          btn.textContent = "Đã sao chép";
        } catch {
          btn.textContent = "Hãy chọn mã để sao chép";
        }
      };
      pre.append(btn, code);
      el.append(pre);
    });
    $("#log").append(el);
    if (scroll) el.scrollIntoView();
    return el;
  }
  box.onkeydown = (e) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.isComposing &&
      matchMedia("(pointer:fine)").matches
    ) {
      e.preventDefault();
      if (!running) send.click();
    }
  };
  send.onclick = async () => {
    if (running) {
      running.abort();
      return;
    }
    if (!token) return settings();
    const content = box.value.trim();
    if (!content) return;
    if (content.length > 24000) return (msg.textContent = "Tin nhắn quá dài.");
    const userMessage = { role: "user", content };
    const input = [userMessage];
    let chars = content.length;
    for (let i = items.length - 2; i >= 0; i -= 2) {
      const pair = items[i].content.length + items[i + 1].content.length;
      if (chars + pair > 48000) break;
      input.unshift(items[i], items[i + 1]);
      chars += pair;
    }
    pendingDraft = box.value;
    homeOrigin = new URL(endpoint).origin;
    saveThread();
    $("#welcome").hidden = true;
    const item = show("user", content);
    box.value = "";
    resize();
    running = new AbortController();
    send.textContent = "■";
    send.ariaLabel = "Dừng";
    msg.textContent = "Astra đang viết…";
    const controls = document.querySelectorAll(
      "header button,#attach,textarea,#models,#effort",
    );
    controls.forEach((b) => (b.disabled = true));
    try {
      let a = await api(endpoint, token, { input }, running.signal);
      if (!a.text) throw Error("Không có câu trả lời");
      items = [...items, userMessage, { role: "assistant", content: a.text }];
      pendingDraft = null;
      saveThread();
      show("assistant", a.text);
      msg.textContent = a.partial
        ? "Đã tới giới hạn. Gửi “Tiếp tục” để viết tiếp."
        : "";
    } catch (err) {
      item.remove();
      $("#welcome").hidden = !!items.length;
      box.value = pendingDraft ?? content;
      pendingDraft = null;
      saveThread();
      resize();
      msg.textContent = running.signal.aborted ? "Đã dừng." : err.message;
    } finally {
      running = null;
      controls.forEach((b) => (b.disabled = false));
      send.innerHTML = arrow;
      send.ariaLabel = "Gửi";
    }
  };

  function getKey(u) {
    return (
      $("#pass").value.trim() ||
      (endpoint && u.origin === new URL(endpoint).origin ? token : "")
    );
  }
  const list = $("#models");
  function clearModels() {
    levelsByModel.clear();
    list.replaceChildren();
    list.hidden = true;
    $("#model").hidden = false;
  }
  $("#url").oninput = () => {
    $("#pass").value = "";
    clearModels();
    try {
      $("#host").textContent = new URL($("#url").value).host;
    } catch {
      $("#host").textContent = "URL không hợp lệ";
    }
    $("#corsNote").hidden = $("#host").textContent !== "api.xingchiapi.com";
  };
  $("#pass").oninput = clearModels;
  list.onchange = () => {
    if (list.value) {
      model = $("#name").value = list.value;
      $("#model").textContent = model;
      refreshEffort();
      saveThread();
      msg.textContent = "";
    }
  };
  $("#load").onclick = async () => {
    const err = $("#error"),
      btn = $("#load");
    clearModels();
    btn.disabled = true;
    err.textContent = "Đang tải…";
    try {
      const u = new URL($("#url").value.trim()),
        key = getKey(u);
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.search ||
        u.hash ||
        !key
      )
        throw Error("Nhập Base URL HTTPS và API key trước.");
      const path =
        u.pathname
          .replace(/[/]+$/, "")
          .replace(/[/](responses|chat[/]completions)$/, "") || "/v1";
      const r = await providerFetch(u.origin + path + "/models", {
        headers: { Authorization: "Bearer " + key },
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) {
        const reason = explainFailure(r, u.href);
        if (reason) {
          err.textContent = reason;
          return false;
        }
        throw Error("HTTP " + r.status);
      }
      const a = await r.json();
      const ids = [
        ...new Set(
          (a.data || a.models || a)
            .map((x) => (typeof x === "string" ? x : x?.id || x?.slug))
            .filter(Boolean),
        ),
      ].sort();
      if (
        u.href !== new URL($("#url").value).href ||
        key !== getKey(u) ||
        !modal.open
      )
        return false;
      if (!ids.length) throw Error("Danh sách trống.");

      for (const entry of a.data || a.models || a) {
        const supported =
          entry?.supported_reasoning_levels ??
          entry?.supported_reasoning_efforts ??
          entry?.reasoning_efforts;
        if (Array.isArray(supported))
          levelsByModel.set(
            entry.id || entry.slug,
            supported.map((v) =>
              typeof v === "string" ? v : (v?.effort ?? v?.value),
            ),
          );
      }
      for (const id of ids) list.add(new Option(id, id));
      err.textContent = "";
      return true;
    } catch (e) {
      if (e.message === pauseMessage || e.message === "HTTP 429") {
        err.textContent =
          e.message === pauseMessage
            ? pauseMessage
            : "Nhà cung cấp đã giới hạn yêu cầu. Hãy thử lại sau.";
        return false;
      }
      if (
        $("#host").textContent === "api.xingchiapi.com" &&
        (e instanceof TypeError ||
          e.name === "TimeoutError" ||
          /^HTTP 5/.test(e.message))
      ) {
        err.textContent =
          "Chưa tải được danh sách model. Kiểm tra mạng, hạn mức Worker hoặc thử lại sau.";
        return false;
      }
      err.textContent =
        (e instanceof TypeError ? "Kiểm tra URL và quyền CORS." : e.message) +
        " Bạn vẫn có thể nhập model thủ công.";
      if (e.message === "HTTP 401" || e.message === "HTTP 403") {
        err.textContent =
          "Nhà cung cấp từ chối truy cập. Hãy kiểm tra khóa và quyền sử dụng API.";
        return false;
      }
    } finally {
      btn.disabled = false;
    }
  };

  window.addEventListener("pagehide", () => {
    running?.abort();
    token = "";
    $("#pass").value = "";
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });

  // Message history is local. Never persist credentials, request headers or a user-entered URL.
  const drawer = $("#history"),
    threads = new Map(),
    actions = $("#threadOptions");
  let db,
    activeId = crypto.randomUUID(),
    editingId,
    pendingDraft = null;
  let homeOrigin = "",
    ready = false;
  const localWarning = () => {
    $("#storageWarning").textContent =
      "Không lưu được vào trình duyệt. Hãy sao chép nội dung quan trọng trước khi đóng tab.";
    $("#storageText").textContent =
      "Bộ nhớ trình duyệt không khả dụng hoặc đã đầy. Thay đổi có thể mất sau khi tải lại.";
  };
  function persist(change) {
    if (!db) return;
    try {
      const tx = db.transaction(["threads", "meta", "drafts"], "readwrite");
      tx.onabort = localWarning;
      change(
        tx.objectStore("threads"),
        tx.objectStore("meta"),
        tx.objectStore("drafts"),
      );
    } catch {
      localWarning();
    }
  }
  function rememberActive() {
    persist((_, meta) => meta.put(activeId, "active"));
  }
  function displayName(t) {
    return (
      t?.title ||
      (t?.items[0]?.content || t?.draft || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 70) ||
      "Chat mới"
    );
  }
  function heading() {
    const brand = $("#brand"),
      t = threads.get(activeId);
    brand.classList.toggle("chatName", Boolean(t?.items.length || t?.title));
    if (t?.items.length || t?.title) brand.textContent = displayName(t);
    else {
      const icon = document.createElement("span");
      icon.textContent = "</>";
      brand.replaceChildren(icon, " Astra");
    }
    document.title =
      t?.items.length || t?.title
        ? displayName(t) + " · Astra"
        : "Astra • Trợ lý lập trình";
  }
  function saveThread(draftOnly = false) {
    if (!ready) return;
    const draft = pendingDraft ?? box.value,
      previous = threads.get(activeId);
    if (!items.length && !draft.trim() && !previous?.title) {
      if (previous) {
        threads.delete(activeId);
        persist((store, _, drafts) => {
          store.delete(activeId);
          drafts.delete(activeId);
        });
        heading();
      }
      return;
    }
    const t = {
      id: activeId,
      title: previous?.title || "",
      items,
      draft,
      model,
      mode,
      effort,
      origin: homeOrigin,
      updated: Date.now(),
    };
    threads.set(activeId, t);
    heading();
    persist((store, meta, drafts) => {
      if (!draftOnly || !previous) store.put({ ...t, draft: "" });
      if (t.draft) drafts.put({ id: t.id, draft: t.draft, updated: t.updated });
      else drafts.delete(t.id);
      meta.put(t.id, "active");
    });
  }
  function resetConnection() {
    token = endpoint = "";
    clearModels();
    $("form").reset();
    $("#host").textContent = "api.xingchiapi.com";
    $("#corsNote").hidden = false;
  }
  function openThread(id) {
    if (running) return;
    drawer.close();
    const t = threads.get(id);
    activeId = t?.id || crypto.randomUUID();
    homeOrigin = t?.origin || (endpoint ? new URL(endpoint).origin : "");
    if (t && homeOrigin && endpoint && homeOrigin !== new URL(endpoint).origin)
      resetConnection();
    items = t?.items || [];
    model = t?.model || model || $("#name").value;
    mode = t?.mode || mode || $("#mode").value;
    if (t) effort = t.effort || "";
    if (endpoint) {
      const base = endpoint.replace(/\/(responses|chat\/completions)$/, "");
      endpoint = base + "/" + mode;
      $("#url").value = base;
      $("#host").textContent = new URL(base).host;
      $("#corsNote").hidden = !throughRelay(base);
    }
    $("#name").value = model;
    $("#mode").value = mode;
    if (list.options.length) {
      if (!Array.from(list.options).some((o) => o.value === model)) {
        const extra = new Option(model + " (nhập tay)", model);
        extra.dataset.manual = "true";
        list.add(extra);
      }
      list.value = model;
      list.hidden = false;
      $("#model").hidden = true;
    }
    msg.textContent = "";
    box.value = t?.draft || "";
    $("#log").replaceChildren();
    $("#welcome").hidden = Boolean(items.length);
    for (const entry of items) show(entry.role, entry.content, false);
    heading();
    refreshEffort();
    update();
    resize();
    rememberActive();
    $("main").scrollTop = $("main").scrollHeight;
    if (!token && homeOrigin && homeOrigin !== provider)
      msg.textContent =
        "Lịch sử này dùng " +
        new URL(homeOrigin).host +
        ". Kiểm tra Base URL trước khi kết nối.";
  }
  function newThread() {
    openThread(null);
  }
  function renderThreads() {
    const node = $("#threadList");
    node.replaceChildren();
    const query = $("#findThread").value.trim().toLocaleLowerCase("vi");
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    const yesterday = new Date(day);
    yesterday.setDate(day.getDate() - 1);
    let group = "";
    for (const t of [...threads.values()].sort(
      (a, b) => b.updated - a.updated,
    )) {
      if (
        query &&
        ![t.title, t.draft, t.model, ...t.items.map((m) => m.content)].some(
          (x) => x?.toLocaleLowerCase("vi").includes(query),
        )
      )
        continue;
      const current =
        t.updated >= day
          ? "Hôm nay"
          : t.updated >= yesterday
            ? "Hôm qua"
            : "Trước đó";
      if (current !== group) {
        const label = document.createElement("h3");
        label.textContent = group = current;
        node.append(label);
      }
      const row = document.createElement("div"),
        open = document.createElement("button"),
        more = document.createElement("button");
      row.className = "row thread" + (t.id === activeId ? " active" : "");
      const title = document.createElement("span"),
        info = document.createElement("small");
      title.textContent = displayName(t);
      const stamp = new Date(t.updated).toLocaleString(
        "vi-VN",
        current === "Trước đó"
          ? { day: "2-digit", month: "2-digit", year: "numeric" }
          : { hour: "2-digit", minute: "2-digit" },
      );
      info.textContent = [t.draft ? "Bản nháp" : "", t.model, stamp]
        .filter(Boolean)
        .join(" · ");
      open.append(title, info);
      open.onclick = () => openThread(t.id);
      more.textContent = "•••";
      more.setAttribute("aria-label", "Quản lý " + displayName(t));
      more.onclick = () => {
        editingId = t.id;
        $("#threadName").value = displayName(t);
        actions.showModal();
      };
      row.append(open, more);
      node.append(row);
    }
    if (!node.childElementCount) {
      const empty = document.createElement("p");
      empty.textContent = query
        ? "Không tìm thấy cuộc trò chuyện."
        : "Bạn chưa có cuộc trò chuyện nào.";
      node.append(empty);
    }
    $("#clearThreads").hidden = !threads.size;
  }
  $("#menu").onclick = () => {
    $("#findThread").value = "";
    renderThreads();
    drawer.showModal();
  };
  $("#closeHistory").onclick = () => drawer.close();
  $("#findThread").oninput = renderThreads;
  $("#fresh").onclick = $("#newThread").onclick = newThread;
  $("#cancelRename").onclick = () => actions.close();
  $("#renameThread").onclick = () => {
    const t = threads.get(editingId);
    if (!t) return;
    t.title = $("#threadName").value.trim();
    persist((store) => store.put({ ...t, draft: "" }));
    actions.close();
    renderThreads();
    heading();
  };
  $("#threadName").onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) $("#renameThread").click();
  };
  $("#removeThread").onclick = () => {
    if (!confirm("Xóa cuộc trò chuyện và bản nháp này khỏi trình duyệt?"))
      return;
    threads.delete(editingId);
    persist((store, _, drafts) => {
      store.delete(editingId);
      drafts.delete(editingId);
    });
    actions.close();
    if (editingId === activeId) newThread();
    renderThreads();
  };
  $("#clearThreads").onclick = () => {
    if (
      !confirm(
        "Xóa toàn bộ lịch sử và bản nháp Astra trong trình duyệt này? Không thể hoàn tác.",
      )
    )
      return;
    threads.clear();
    persist((store, meta, drafts) => {
      drafts.clear();
      store.clear();
      meta.clear();
    });
    newThread();
    renderThreads();
  };
  async function start() {
    let last;
    document.body.inert = true;
    try {
      db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("astra-mobile-history-v1", 2);
        req.onupgradeneeded = (event) => {
          req.result.createObjectStore("drafts", { keyPath: "id" });
          if (event.oldVersion >= 1) return;
          req.result.createObjectStore("threads", { keyPath: "id" });
          req.result.createObjectStore("meta");
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = reject;
      });
      const tx = db.transaction(["threads", "meta", "drafts"]);
      const all = tx.objectStore("threads").getAll(),
        drafts = tx.objectStore("drafts").getAll(),
        active = tx.objectStore("meta").get("active");
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = reject;
      });
      for (const t of all.result) threads.set(t.id, t);
      for (const draft of drafts.result) {
        const t = threads.get(draft.id);
        if (t) Object.assign(t, draft);
      }
      last = active.result;
    } catch {
      localWarning();
    } finally {
      ready = true;
      document.body.inert = false;
    }
    if (last && threads.has(last)) openThread(last);
    else if (!threads.size) settings();
  }
  start();
})();

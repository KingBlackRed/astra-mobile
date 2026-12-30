"use strict";
(() => {
  const $ = (s) => document.querySelector(s),
    box = $("#promptBox"),
    modal = $("dialog"),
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
  function settings() {
    $("#error").textContent = "";
    $("#pass").value = "";
    $("#pass").required = !token;
    $("#cancel").textContent = token ? "Đóng" : "Xem giao diện";
    $("#off").hidden = !token;
    $("#pass").placeholder = token
      ? "Để trống để giữ khóa cùng máy chủ"
      : "Chỉ giữ trong tab này";
    $("h2").textContent = token ? "Cài đặt API" : "Đăng nhập Astra";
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
    token = endpoint = model = "";
    $("form").reset();
    $("#host").textContent = "api.xingchiapi.com";
    $("#corsNote").hidden = false;
    items = [];
    $("#log").replaceChildren();
    $("#welcome").hidden = false;
    box.value = msg.textContent = "";
    clearModels();
    update();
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
        items.length &&
        target !== endpoint &&
        !confirm("Đổi địa chỉ API sẽ xóa cuộc trò chuyện hiện tại. Tiếp tục?")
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
      if (target !== endpoint) {
        items = [];
        $("#log").replaceChildren();
        $("#welcome").hidden = false;
      }
      endpoint = target;
      mode = opt;
      model = m;
      if (list.options.length) {
        if (!Array.from(list.options).some((o) => o.value === m))
          list.add(new Option(m, m));
        list.value = m;
        list.hidden = false;
        $("#model").hidden = true;
      }
      token = k;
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
  box.oninput = resize;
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
        box.focus();
      }),
  );
  $("#attach").onclick = () => $("#file").click();
  $("#file").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    try {
      if (f.size > 96000) throw Error();
      let s = box.value + "\n" + f.name + "\n" + (await f.text());
      if (s.length > 24000 || /[\x00\uFFFD]/.test(s)) throw Error();
      box.value = s;
      resize();
      msg.textContent = "Kiểm tra và xóa thông tin bí mật trước khi gửi.";
    } catch {
      msg.textContent = "Chọn tệp UTF-8, tổng tối đa 24.000 ký tự.";
    }
  };
  function show(role, value) {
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
    el.scrollIntoView();
    return el;
  }
  $("#fresh").onclick = () => {
    if (
      (items.length || box.value) &&
      !confirm("Xóa cuộc trò chuyện và bản nháp?")
    )
      return;
    items = [];
    $("#log").replaceChildren();
    $("#welcome").hidden = false;
    box.value = msg.textContent = "";
    resize();
  };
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
    const input = [...items, { role: "user", content }];
    while (
      input.length > 15 ||
      input.reduce((n, m) => n + m.content.length, 0) > 48000
    )
      input.splice(0, 2);
    $("#welcome").hidden = true;
    const item = show("user", content);
    box.value = "";
    resize();
    running = new AbortController();
    send.textContent = "■";
    send.ariaLabel = "Dừng";
    msg.textContent = "Astra đang viết…";
    const controls = document.querySelectorAll(
      "header button,#attach,textarea,#models",
    );
    controls.forEach((b) => (b.disabled = true));
    try {
      let a = await api(endpoint, token, { input }, running.signal);
      if (!a.text) throw Error("Không có câu trả lời");
      items = [...input, { role: "assistant", content: a.text }];
      show("assistant", a.text);
      msg.textContent = a.partial
        ? "Đã tới giới hạn. Gửi “Tiếp tục” để viết tiếp."
        : "";
    } catch (err) {
      item.remove();
      $("#welcome").hidden = !!items.length;
      box.value = content;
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
      if (!r.ok) throw Error("HTTP " + r.status);
      const a = await r.json();
      const ids = [
        ...new Set(
          (a.data || a.models || a)
            .map((x) => (typeof x === "string" ? x : x.id || x.slug))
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
  settings();
})();

(() => {
  const STORAGE_KEY = "ny2027_github_auth_v1";
  const DATA_PATH = "data/friends.json";

  const DEFAULT_STICKERS = [
    "./assets/stickers/01-xiyangyang.png",
    "./assets/stickers/05-huitailang.png",
    "./assets/stickers/02-lanyangyang.png",
    "./assets/stickers/07-meiyangyang.png",
    "./assets/stickers/04-xiaohuihui.png",
    "./assets/stickers/03-feiyangyang.png",
    "./assets/stickers/06-hongtailang.png",
    "./assets/stickers/08-nuanyangyang.png",
    "./assets/stickers/09-manyangyang.png"
  ];

  // 状态
  let auth = { token: "", owner: "tsuki1243", repo: "2027-newyear", branch: "main" };
  let isDemoMode = false;
  let configData = null;
  let isDirty = false;
  let editingIdx = -1;
  let editingFriend = null;

  // DOM
  const views = {
    login: document.getElementById("viewLogin"),
    dashboard: document.getElementById("viewDashboard"),
    editor: document.getElementById("viewEditor")
  };
  const logoutBtn = document.getElementById("logoutBtn");
  const loginError = document.getElementById("loginError");
  const localDemoBtn = document.getElementById("localDemoBtn");

  // 本地环境显示“体验后台界面”按钮
  const isLocal =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  if (isLocal) {
    localDemoBtn.classList.remove("hidden");
  }

  function showView(name) {
    Object.entries(views).forEach(([k, el]) => el.classList.toggle("active", k === name));
    logoutBtn.classList.toggle("hidden", name === "login");
    window.scrollTo({ top: 0 });
  }

  // 安全 UTF-8 <-> Base64（完美支持中文与 Emoji）
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const clean = b64.replace(/\s+/g, "");
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  // GitHub API 封装
  async function ghFetch(path, options = {}) {
    const url = `https://api.github.com/repos/${auth.owner}/${auth.repo}/${path}`;
    const headers = Object.assign(
      {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${auth.token}`,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      options.headers || {}
    );
    const res = await fetch(url, Object.assign({}, options, { headers, cache: "no-store" }));
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        if (j.message) msg = j.message;
      } catch (_) {}
      if (res.status === 401) throw new Error("Token 无效或已过期，请检查是否复制完整");
      if (res.status === 403) throw new Error("Token 权限不足，请确认勾选了 Contents: Read and write");
      if (res.status === 404) throw new Error("找不到仓库或 data/friends.json，请先完成首次代码推送");
      throw new Error(msg);
    }
    return res.json();
  }

  async function pullRemoteConfig() {
    const file = await ghFetch(`contents/${DATA_PATH}?ref=${encodeURIComponent(auth.branch)}`);
    const jsonText = base64ToUtf8(file.content);
    configData = JSON.parse(jsonText);
    if (!Array.isArray(configData.stickers) || !configData.stickers.length) {
      configData.stickers = DEFAULT_STICKERS.slice();
    }
    if (!Array.isArray(configData.friends)) configData.friends = [];
    setDirty(false);
  }

  async function putGitHubFile(repoPath, base64Content, commitMsg) {
    let sha = undefined;
    try {
      const existing = await ghFetch(`contents/${repoPath}?ref=${encodeURIComponent(auth.branch)}`);
      sha = existing.sha;
    } catch (_) {
      // 新文件无需 sha
    }
    return ghFetch(`contents/${repoPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: commitMsg,
        content: base64Content,
        branch: auth.branch,
        ...(sha ? { sha } : {})
      })
    });
  }

  // 手机图片自动等比压缩（最长边 1120px，JPEG 0.76，约 80~150KB，手机高清且微信秒开！）
  function compressPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("读取相册照片失败"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("无法解析该图片格式"));
        img.onload = () => {
          const maxSide = 1120;
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          if (w > maxSide || h > maxSide) {
            const ratio = Math.min(maxSide / w, maxSide / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const g = c.getContext("2d");
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, w, h);
          g.drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL("image/jpeg", 0.76);
          const base64 = dataUrl.split(",")[1];
          const sizeKb = Math.round((base64.length * 3) / 4 / 1024);
          resolve({ dataUrl, base64, sizeKb });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // 进度弹窗
  const progressOverlay = document.getElementById("progressOverlay");
  const progressSpinner = document.getElementById("progressSpinner");
  const progressTitle = document.getElementById("progressTitle");
  const progressDetail = document.getElementById("progressDetail");
  const progressCloseBtn = document.getElementById("progressCloseBtn");

  function openProgress(title, detail) {
    progressSpinner.classList.remove("hidden");
    progressCloseBtn.classList.add("hidden");
    progressTitle.textContent = title;
    progressDetail.textContent = detail;
    progressOverlay.classList.remove("hidden");
  }

  function finishProgress(title, detail) {
    progressSpinner.classList.add("hidden");
    progressTitle.textContent = title;
    progressDetail.textContent = detail;
    progressCloseBtn.classList.remove("hidden");
  }

  progressCloseBtn.addEventListener("click", () => {
    progressOverlay.classList.add("hidden");
  });

  // =========================================================================
  // 1. 登录与本地演示
  // =========================================================================
  const loginForm = document.getElementById("loginForm");
  const tokenInput = document.getElementById("tokenInput");
  const ownerInput = document.getElementById("ownerInput");
  const repoInput = document.getElementById("repoInput");
  const branchInput = document.getElementById("branchInput");
  const connectBtn = document.getElementById("connectBtn");

  function setDirty(val) {
    isDirty = val;
    const hint = document.getElementById("dirtyHint");
    hint.textContent = val ? "有尚未发布的改动，请点击下方一键发布" : "所有内容已与线上同步";
    hint.classList.toggle("dirty", val);
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    auth = {
      token: tokenInput.value.trim(),
      owner: ownerInput.value.trim() || "tsuki1243",
      repo: repoInput.value.trim() || "2027-newyear",
      branch: branchInput.value.trim() || "main"
    };
    if (!auth.token) return;

    connectBtn.disabled = true;
    connectBtn.textContent = "正在连接 GitHub…";
    try {
      await pullRemoteConfig();
      isDemoMode = false;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
      renderDashboard();
      showView("dashboard");
    } catch (err) {
      loginError.textContent = `连接失败：${err.message}（若手机访问 GitHub 较慢，请先检查网络/梯子）`;
      loginError.classList.remove("hidden");
    } finally {
      connectBtn.disabled = false;
      connectBtn.textContent = "连接仓库并读取数据";
    }
  });

  localDemoBtn.addEventListener("click", async () => {
    isDemoMode = true;
    try {
      const res = await fetch(`./data/friends.json?t=${Date.now()}`);
      if (res.ok) configData = await res.json();
    } catch (_) {}
    if (!configData) {
      configData = JSON.parse(JSON.stringify(window.NEWYEAR_CONFIG));
    }
    setDirty(false);
    renderDashboard();
    showView("dashboard");
  });

  logoutBtn.addEventListener("click", () => {
    if (!confirm("确定退出并清除本机保存的 Token 吗？")) return;
    localStorage.removeItem(STORAGE_KEY);
    tokenInput.value = "";
    isDemoMode = false;
    showView("login");
  });

  // =========================================================================
  // 2. 仪表盘渲染（全局设置 + 朋友列表）
  // =========================================================================
  const cfgDefaultSender = document.getElementById("cfgDefaultSender");
  const cfgUnlockTime = document.getElementById("cfgUnlockTime");
  const cfgHeadline = document.getElementById("cfgHeadline");
  const cfgMotto = document.getElementById("cfgMotto");

  function syncGlobalInputsFromData() {
    cfgDefaultSender.value = configData.defaultSender || "";
    cfgUnlockTime.value = configData.unlockTime || "2027-02-06T00:00:00+08:00";
    cfgHeadline.value = (configData.landing && configData.landing.headline) || "新年快乐！";
    cfgMotto.value = ((configData.landing && configData.landing.motto) || ["归零", "更新", "重启", "向上"]).join(" ");
  }

  function applyGlobalInputsToData() {
    configData.defaultSender = cfgDefaultSender.value.trim() || "你的朋友";
    configData.unlockTime = cfgUnlockTime.value.trim() || "2027-02-06T00:00:00+08:00";
    if (!configData.landing) configData.landing = {};
    configData.landing.headline = cfgHeadline.value.trim() || "新年快乐！";
    const mottoParts = cfgMotto.value.trim().split(/[\s·,，]+/).filter(Boolean);
    if (mottoParts.length) configData.landing.motto = mottoParts;
  }

  [cfgDefaultSender, cfgUnlockTime, cfgHeadline, cfgMotto].forEach((el) => {
    el.addEventListener("input", () => {
      applyGlobalInputsToData();
      setDirty(true);
    });
  });

  function renderDashboard() {
    const banner = document.getElementById("syncBanner");
    const statusText = document.getElementById("syncStatusText");
    if (isDemoMode) {
      banner.classList.add("demo");
      statusText.textContent = "本地演示模式（仅预览界面，不会真的写入 GitHub）";
    } else {
      banner.classList.remove("demo");
      statusText.textContent = `已连接 ${auth.owner}/${auth.repo}`;
    }

    syncGlobalInputsFromData();

    const listEl = document.getElementById("friendList");
    const friends = configData.friends || [];
    document.getElementById("friendCount").textContent = friends.length;
    listEl.innerHTML = "";

    if (friends.length === 0) {
      listEl.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);font-size:13px;">还没有添加朋友，点右上角「+ 新增朋友」开始吧！</div>`;
      return;
    }

    friends.forEach((f, idx) => {
      const card = document.createElement("div");
      card.className = "friend-item";
      const photoCount = Array.isArray(f.photos) ? f.photos.length : 0;
      const pendingCount = (f.photos || []).filter((p) => p._pendingBase64).length;
      const voucherLabel = f.voucher ? f.voucher.title : "无兑换券";
      const keysStr = (f.keys || []).join(" / ");
      card.innerHTML = `
        <div class="friend-main">
          <div class="friend-name">${escapeHtml(f.displayName || "未命名")}</div>
          <div class="friend-meta">解锁词：${escapeHtml(keysStr || f.displayName)}</div>
          <div class="friend-meta">${photoCount} 张照片${pendingCount ? `（${pendingCount} 张待上传）` : ""} · ${escapeHtml(voucherLabel)}</div>
        </div>
        <div class="friend-btns">
          <button type="button" class="chip-btn edit-btn">编辑</button>
          <button type="button" class="chip-btn danger-text del-btn">删</button>
        </div>
      `;
      card.querySelector(".edit-btn").addEventListener("click", () => openFriendEditor(idx));
      card.querySelector(".del-btn").addEventListener("click", () => {
        if (!confirm(`确定删除「${f.displayName}」吗？（删除后需点一键发布才会同步到线上）`)) return;
        configData.friends.splice(idx, 1);
        setDirty(true);
        renderDashboard();
      });
      listEl.appendChild(card);
    });
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.getElementById("reloadRemoteBtn").addEventListener("click", async () => {
    if (isDemoMode) return;
    if (isDirty && !confirm("当前有未发布的修改，刷新云端会覆盖本地草稿，继续吗？")) return;
    openProgress("正在拉取云端最新数据…", "请稍候");
    try {
      await pullRemoteConfig();
      renderDashboard();
      progressOverlay.classList.add("hidden");
    } catch (err) {
      finishProgress("拉取失败", err.message);
    }
  });

  document.getElementById("addFriendBtn").addEventListener("click", () => {
    openFriendEditor(-1);
  });

  // =========================================================================
  // 3. 单个朋友编辑器（相册选图压缩 + 排序 + 贴纸点选 + 写信 + 定制兑换券）
  // =========================================================================
  const fDisplayName = document.getElementById("fDisplayName");
  const fKeys = document.getElementById("fKeys");
  const fSender = document.getElementById("fSender");
  const fLetter = document.getElementById("fLetter");
  const fVoucherEnable = document.getElementById("fVoucherEnable");
  const voucherFields = document.getElementById("voucherFields");
  const fVoucherTitle = document.getElementById("fVoucherTitle");
  const fVoucherDesc = document.getElementById("fVoucherDesc");
  const fVoucherOnly = document.getElementById("fVoucherOnly");
  const photoEditorList = document.getElementById("photoEditorList");
  const photoFileInput = document.getElementById("photoFileInput");

  fVoucherEnable.addEventListener("change", () => {
    voucherFields.classList.toggle("hidden", !fVoucherEnable.checked);
  });

  function openFriendEditor(idx) {
    editingIdx = idx;
    if (idx === -1) {
      const nextNum = String((configData.friends.length || 0) + 1).padStart(2, "0");
      editingFriend = {
        id: nextNum,
        keys: [],
        displayName: "",
        sender: "",
        photos: [],
        letter: "",
        voucher: { title: "", desc: "", onlyFor: "" }
      };
      document.getElementById("editorTitle").textContent = "新增一位朋友";
      document.getElementById("deleteFriendBtn").classList.add("hidden");
    } else {
      editingFriend = JSON.parse(JSON.stringify(configData.friends[idx]));
      if (!Array.isArray(editingFriend.photos)) editingFriend.photos = [];
      document.getElementById("editorTitle").textContent = `编辑：${editingFriend.displayName}`;
      document.getElementById("deleteFriendBtn").classList.remove("hidden");
    }

    fDisplayName.value = editingFriend.displayName || "";
    fKeys.value = (editingFriend.keys || []).join(" ");
    fSender.value = editingFriend.sender || "";
    fLetter.value = editingFriend.letter || "";

    const hasVoucher = Boolean(editingFriend.voucher);
    fVoucherEnable.checked = hasVoucher;
    voucherFields.classList.toggle("hidden", !hasVoucher);
    fVoucherTitle.value = hasVoucher ? (editingFriend.voucher.title || "") : "";
    fVoucherDesc.value = hasVoucher ? (editingFriend.voucher.desc || "") : "";
    fVoucherOnly.value = hasVoucher ? (editingFriend.voucher.onlyFor || "") : "";

    renderPhotoEditorList();
    showView("editor");
  }

  function renderPhotoEditorList() {
    const photos = editingFriend.photos || [];
    document.getElementById("editorPhotoCount").textContent = photos.length;
    photoEditorList.innerHTML = "";

    if (photos.length === 0) {
      photoEditorList.innerHTML = `<div style="text-align:center;padding:16px 8px;color:var(--muted);font-size:12.5px;border:1px dashed rgba(255,255,255,0.12);border-radius:12px;">当前 0 张照片（解锁后会直接进入 2027 专属信）</div>`;
      return;
    }

    const stickers = (configData.stickers && configData.stickers.length) ? configData.stickers : DEFAULT_STICKERS;

    photos.forEach((p, idx) => {
      const box = document.createElement("div");
      box.className = "photo-item";
      const previewSrc = p._previewUrl || encodeURI(p.src);
      const isPending = Boolean(p._pendingBase64);
      const badgeHtml = isPending
        ? `<span class="photo-badge">待上传 ${p._sizeKb || ""}KB</span>`
        : `<span class="photo-badge synced">已上线</span>`;

      box.innerHTML = `
        <div class="photo-item-top">
          <div class="photo-thumb-box">
            <img src="${previewSrc}" alt="照片预览" />
            ${badgeHtml}
          </div>
          <div class="photo-tools">
            <div class="photo-order-row">
              <span class="photo-num">第 ${idx + 1} 张</span>
              <div class="mini-actions">
                <button type="button" class="mini-btn up-btn" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="mini-btn down-btn" ${idx === photos.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="mini-btn del del-photo-btn">删除</button>
              </div>
            </div>
            <div class="field">
              <input type="text" class="p-front" placeholder="正面配字（留空则纯图片无字）" value="${escapeHtml(p.frontText || "")}" />
            </div>
          </div>
        </div>
        <div class="field">
          <textarea class="p-back" rows="2" placeholder="背面悄悄话（轻点照片翻面看到，留空则不翻面）">${escapeHtml(p.backNote || "")}</textarea>
        </div>
        <div>
          <div class="sticker-picker-label">拍立得白边小贴纸（可左右滑动选全部 9 位角色）：</div>
          <div class="sticker-strip"></div>
        </div>
      `;

      box.querySelector(".p-front").addEventListener("input", (e) => { p.frontText = e.target.value; });
      box.querySelector(".p-back").addEventListener("input", (e) => { p.backNote = e.target.value; });
      box.querySelector(".up-btn").addEventListener("click", () => {
        if (idx === 0) return;
        [photos[idx - 1], photos[idx]] = [photos[idx], photos[idx - 1]];
        renderPhotoEditorList();
      });
      box.querySelector(".down-btn").addEventListener("click", () => {
        if (idx === photos.length - 1) return;
        [photos[idx + 1], photos[idx]] = [photos[idx], photos[idx + 1]];
        renderPhotoEditorList();
      });
      box.querySelector(".del-photo-btn").addEventListener("click", () => {
        photos.splice(idx, 1);
        renderPhotoEditorList();
      });

      // 渲染贴纸选择条（自动 / 不显示 / 9 位角色）
      const strip = box.querySelector(".sticker-strip");
      const currentSticker = typeof p.sticker === "string" ? p.sticker : "__AUTO__";

      const addOpt = (val, labelHtml) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sticker-opt" + (currentSticker === val ? " selected" : "");
        btn.innerHTML = labelHtml;
        btn.addEventListener("click", () => {
          if (val === "__AUTO__") delete p.sticker;
          else p.sticker = val;
          renderPhotoEditorList();
        });
        strip.appendChild(btn);
      };

      addOpt("__AUTO__", "自动");
      addOpt("", "无");
      stickers.forEach((stPath) => {
        addOpt(stPath, `<img src="${encodeURI(stPath)}" alt="贴纸" />`);
      });

      photoEditorList.appendChild(box);
    });
  }

  // 从手机相册多选照片并自动压缩
  photoFileInput.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    openProgress("正在压缩处理照片…", `共 ${files.length} 张，正在优化适合微信秒开的尺寸`);
    try {
      for (let i = 0; i < files.length; i++) {
        progressDetail.textContent = `正在处理第 ${i + 1} / ${files.length} 张…`;
        const { dataUrl, base64, sizeKb } = await compressPhotoFile(files[i]);
        const uniq = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
        editingFriend.photos.push({
          src: `./assets/photos/${uniq}`,
          frontText: "",
          backNote: "",
          _pendingBase64: base64,
          _previewUrl: dataUrl,
          _sizeKb: sizeKb,
          _repoPath: `assets/photos/${uniq}`
        });
      }
      renderPhotoEditorList();
      progressOverlay.classList.add("hidden");
    } catch (err) {
      finishProgress("图片处理失败", err.message);
    } finally {
      photoFileInput.value = "";
    }
  });

  function collectEditorIntoConfig() {
    const name = fDisplayName.value.trim();
    if (!name) {
      alert("请先填写「页面上显示的称呼」哦");
      fDisplayName.focus();
      return false;
    }

    const rawKeys = fKeys.value.trim();
    const keys = rawKeys
      ? rawKeys.split(/[\s,，、/]+/).map((s) => s.trim()).filter(Boolean)
      : [name];
    if (!keys.includes(name)) keys.unshift(name);

    editingFriend.displayName = name;
    editingFriend.keys = keys;
    editingFriend.sender = fSender.value.trim() || undefined;
    editingFriend.letter = fLetter.value;

    if (fVoucherEnable.checked && (fVoucherTitle.value.trim() || fVoucherDesc.value.trim())) {
      editingFriend.voucher = {
        title: fVoucherTitle.value.trim() || "2027 专属兑换券",
        desc: fVoucherDesc.value.trim() || "2027 年随时有效，凭此券随时召唤我。",
        onlyFor: fVoucherOnly.value.trim() || `仅限${name}使用`
      };
    } else {
      editingFriend.voucher = null;
    }

    if (editingIdx === -1) {
      configData.friends.push(editingFriend);
      editingIdx = configData.friends.length - 1;
    } else {
      configData.friends[editingIdx] = editingFriend;
    }
    setDirty(true);
    return true;
  }

  document.getElementById("backToListBtn").addEventListener("click", () => {
    renderDashboard();
    showView("dashboard");
  });

  document.getElementById("deleteFriendBtn").addEventListener("click", () => {
    if (editingIdx < 0) return;
    if (!confirm(`确定删除「${editingFriend.displayName}」吗？`)) return;
    configData.friends.splice(editingIdx, 1);
    setDirty(true);
    renderDashboard();
    showView("dashboard");
  });

  document.getElementById("saveDraftBtn").addEventListener("click", () => {
    if (!collectEditorIntoConfig()) return;
    renderDashboard();
    showView("dashboard");
  });

  document.getElementById("saveAndPublishBtn").addEventListener("click", async () => {
    if (!collectEditorIntoConfig()) return;
    await publishAllToGitHub();
    renderDashboard();
    showView("dashboard");
  });

  document.getElementById("publishBtn").addEventListener("click", async () => {
    applyGlobalInputsToData();
    await publishAllToGitHub();
    renderDashboard();
  });

  // =========================================================================
  // 4. 一键合并单次提交到 GitHub（Git Data API：无论多少张照片只产生 1 次提交 = 仅消耗 1 次 Netlify 部署！）
  // =========================================================================
  async function publishAllToGitHub() {
    if (isDemoMode) {
      openProgress("本地演示模式", "");
      finishProgress(
        "演示保存成功",
        "当前为本地演示模式，未真正提交到 GitHub。\n上线后在手机浏览器打开 admin.html 并粘贴你的 Token，就能一键合并上传照片并发布生效！"
      );
      setDirty(false);
      return;
    }

    // 收集所有待上传的新照片
    const pendingList = [];
    for (const f of configData.friends) {
      for (const p of f.photos || []) {
        if (p._pendingBase64 && p._repoPath) {
          pendingList.push({ friendName: f.displayName, photo: p });
        }
      }
    }

    openProgress(
      "正在合并打包发布…",
      pendingList.length
        ? `共 ${pendingList.length} 张新照片，将合并为 1 次提交（大幅节省部署额度）`
        : "正在同步朋友数据…"
    );

    try {
      const treeEntries = [];

      // 步骤 1：把每张新照片作为 Git Blob 上传（不触发任何提交或部署！）
      for (let i = 0; i < pendingList.length; i++) {
        const item = pendingList[i];
        progressDetail.textContent = `正在打包上传照片 ${i + 1} / ${pendingList.length}（${item.friendName}）…`;
        const blob = await ghFetch("git/blobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: item.photo._pendingBase64,
            encoding: "base64"
          })
        });
        treeEntries.push({
          path: item.photo._repoPath,
          mode: "100644",
          type: "blob",
          sha: blob.sha
        });
      }

      // 步骤 2：把 data/friends.json 也打包为一个 Blob
      progressDetail.textContent = "正在生成合并提交（所有改动仅计 1 次部署）…";
      const cleanPayload = JSON.parse(
        JSON.stringify(configData, (k, v) => (k.startsWith("_") ? undefined : v))
      );
      const jsonStr = JSON.stringify(cleanPayload, null, 2) + "\n";
      const jsonBlob = await ghFetch("git/blobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: utf8ToBase64(jsonStr),
          encoding: "base64"
        })
      });
      treeEntries.push({
        path: DATA_PATH,
        mode: "100644",
        type: "blob",
        sha: jsonBlob.sha
      });

      // 步骤 3：读取当前分支最新 commit & tree
      const ref = await ghFetch(`git/ref/heads/${encodeURIComponent(auth.branch)}`);
      const parentSha = ref.object.sha;
      const parentCommit = await ghFetch(`git/commits/${parentSha}`);
      const baseTreeSha = parentCommit.tree.sha;

      // 步骤 4：创建包含全部照片 + friends.json 的单一新 Tree
      const newTree = await ghFetch("git/trees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeEntries
        })
      });

      // 步骤 5：创建唯一 1 个 Commit 并更新分支指向
      const commitMsg = pendingList.length
        ? `Batch update friends & ${pendingList.length} photos via mobile admin`
        : "Update friends content via mobile admin";
      const newCommit = await ghFetch("git/commits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: commitMsg,
          tree: newTree.sha,
          parents: [parentSha]
        })
      });

      await ghFetch(`git/refs/heads/${encodeURIComponent(auth.branch)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sha: newCommit.sha,
          force: false
        })
      });

      // 全部成功后再清理临时预览缓存字段
      for (const item of pendingList) {
        delete item.photo._pendingBase64;
        delete item.photo._previewUrl;
        delete item.photo._sizeKb;
        delete item.photo._repoPath;
      }

      setDirty(false);
      finishProgress(
        "合并发布成功！",
        `所有照片与文字已打包为「单次提交」推送到 ${auth.owner}/${auth.repo}（仅消耗 1 次部署额度）。\n请等约 30 秒，再点右上角「预览主站」查看最新效果！`
      );
    } catch (err) {
      finishProgress("发布遇到问题", `${err.message}\n\n草稿仍保留在当前页面，检查网络或 Token 后再点一次发布即可。`);
    }
  }

  // =========================================================================
  // 5. 自动恢复本机已存的 Token 登录态
  // =========================================================================
  async function autoRestore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.token) {
        auth = Object.assign(auth, saved);
        tokenInput.value = auth.token;
        ownerInput.value = auth.owner;
        repoInput.value = auth.repo;
        branchInput.value = auth.branch;
        openProgress("正在自动连接仓库…", `读取 ${auth.owner}/${auth.repo} 最新数据`);
        await pullRemoteConfig();
        progressOverlay.classList.add("hidden");
        renderDashboard();
        showView("dashboard");
        return;
      }
    } catch (err) {
      progressOverlay.classList.add("hidden");
      loginError.textContent = `自动登录失败：${err.message}`;
      loginError.classList.remove("hidden");
    }
    showView("login");
  }

  autoRestore();
})();

(() => {
  let CFG = window.NEWYEAR_CONFIG;
  let unlockTimestamp = new Date(CFG.unlockTime).getTime();

  // 是否处于作者预览模式（本地 file:// / localhost 或 URL 带 ?preview=1）
  const params = new URLSearchParams(window.location.search);
  const isLocalEnv =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  const isAuthorPreview = isLocalEnv || params.get("preview") === "1";

  // DOM 引用
  const phoneFrame = document.getElementById("phoneFrame");
  const darkroomGlow = document.getElementById("darkroomGlow");
  const topStatus = document.getElementById("topStatus");
  const musicBtn = document.getElementById("musicBtn");
  const bgmAudio = document.getElementById("bgmAudio");

  const scenes = {
    countdown: document.getElementById("sceneCountdown"),
    landing: document.getElementById("sceneLanding"),
    album: document.getElementById("sceneAlbum"),
    letter: document.getElementById("sceneLetter")
  };

  // =========================================================================
  // 1. 夜空星辰 & 物理粒子烟花引擎（支持随机绽放「喜羊羊」「灰太狼」形状烟花！）
  // =========================================================================
  const SkyFX = (() => {
    const canvas = document.getElementById("skyCanvas");
    const ctx = canvas.getContext("2d");
    let w = 400, h = 800;
    let stars = [], rockets = [], sparks = [];
    let autoTimer = null;
    let currentMode = "calm";
    let launchCounter = 0;

    const palettes = [
      ["#fff6df", "#f4d692", "#e2bf79"],
      ["#fff0e8", "#f3c3b0", "#e69a7c"],
      ["#eef4ff", "#d4e3ff", "#e2bf79"],
      ["#fff9ea", "#f6c978", "#d9924c"]
    ];

    // 直接使用从真实喜羊羊与灰太狼素材提取的高精度轮廓点阵（js/firework-shapes.js）
    const RAW_SHAPES = window.FIREWORK_SHAPES || { xyy: [], htl: [] };
    const XYY_POINTS = RAW_SHAPES.xyy.map(([dx, dy, color]) => ({ dx, dy, color }));
    const HTL_POINTS = RAW_SHAPES.htl.map(([dx, dy, color]) => ({ dx, dy, color }));

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: 72 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.78,
        r: 0.45 + Math.random() * 1.25,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.018
      }));
    }

    function launch(tx, ty, shapeOverride = null) {
      if (rockets.length > 7) return;
      launchCounter++;
      let shape = shapeOverride;
      if (!shape && currentMode === "celebrate") {
        // 开场夜空里大约每 3 发随机炸出一朵喜羊羊或灰太狼形状烟花
        if (launchCounter % 3 === 0 || Math.random() < 0.24) {
          shape = Math.random() < 0.5 ? "xyy" : "htl";
        }
      }
      const startX = tx + (Math.random() - 0.5) * 44;
      rockets.push({
        x: startX,
        y: h + 8,
        tx,
        ty,
        vy: -(6.8 + Math.random() * 2.4),
        palette: palettes[Math.floor(Math.random() * palettes.length)],
        shape: shape || "normal",
        trail: []
      });
    }

    function burstShape(x, y, shapeType) {
      const pts = shapeType === "xyy" ? XYY_POINTS : HTL_POINTS;
      if (!pts.length) {
        burstAt(x, y, 50);
        return;
      }
      if (sparks.length > 520) sparks.splice(0, sparks.length - 340);
      const radiusScale = Math.min(w * 0.215, 80);
      // 高空气阻力让喜羊羊/灰太狼轮廓快速精准撑开并悬停闪烁约 1.8 秒后缓缓飘落
      const velocityFactor = 0.094;
      for (const pt of pts) {
        const jitterX = (Math.random() - 0.5) * 0.025;
        const jitterY = (Math.random() - 0.5) * 0.025;
        sparks.push({
          x,
          y,
          vx: (pt.dx + jitterX) * radiusScale * velocityFactor,
          vy: (pt.dy + jitterY) * radiusScale * velocityFactor,
          alpha: 1,
          decay: 0.0072 + Math.random() * 0.0038,
          size: 1.55 + Math.random() * 0.75,
          color: pt.color,
          drag: 0.908,
          gravity: 0.007,
          twinkle: Math.random() * Math.PI * 2,
          trail: []
        });
      }
    }

    function burstAt(x, y, count = 48, palette) {
      if (sparks.length > 460) sparks.splice(0, sparks.length - 320);
      const pal = palette || palettes[Math.floor(Math.random() * palettes.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = 1.1 + Math.random() * 3.2;
        sparks.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.013,
          size: 1.1 + Math.random() * 1.8,
          color: pal[i % pal.length],
          drag: 0.976,
          gravity: 0.038,
          twinkle: 0,
          trail: []
        });
      }
    }

    function salvo() {
      launch(w * 0.26, h * 0.22, "normal");
      setTimeout(() => launch(w * 0.72, h * 0.19, "xyy"), 380);
      setTimeout(() => launch(w * 0.48, h * 0.16, "normal"), 820);
      setTimeout(() => launch(w * 0.28, h * 0.28, "htl"), 1380);
    }

    function setMode(mode) {
      currentMode = mode;
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
      if (mode === "celebrate") {
        salvo();
        autoTimer = setInterval(() => {
          if (document.hidden || currentMode !== "celebrate") return;
          launch(w * (0.2 + Math.random() * 0.6), h * (0.14 + Math.random() * 0.22));
        }, 1750);
      }
    }

    function loop() {
      ctx.clearRect(0, 0, w, h);

      const starMult = currentMode === "darkroom" ? 0.24 : 1;
      for (const s of stars) {
        s.phase += s.speed;
        const alpha = (0.2 + (Math.sin(s.phase) + 1) * 0.34) * starMult;
        ctx.fillStyle = `rgba(242, 236, 224, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rockets = rockets.filter(r => {
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();
        r.x += (r.tx - r.x) * 0.065;
        r.y += r.vy;
        r.vy *= 0.985;

        for (let i = 0; i < r.trail.length; i++) {
          const pt = r.trail[i];
          ctx.fillStyle = `rgba(246, 222, 168, ${(i / r.trail.length) * 0.55})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        if (r.y <= r.ty || r.vy > -1.4) {
          if (r.shape === "xyy" || r.shape === "htl") {
            burstShape(r.x, r.y, r.shape);
          } else {
            burstAt(r.x, r.y, 50, r.palette);
          }
          return false;
        }
        return true;
      });

      sparks = sparks.filter(p => {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 4) p.trail.shift();
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.alpha -= p.decay;
        if (p.alpha <= 0) return false;

        let flicker = 1;
        if (p.twinkle) {
          p.twinkle += 0.25;
          flicker = 0.78 + Math.sin(p.twinkle) * 0.22;
        }

        for (let i = 0; i < p.trail.length; i++) {
          const pt = p.trail[i];
          ctx.globalAlpha = p.alpha * (i / p.trail.length) * 0.35;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, p.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * flicker));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return true;
      });

      requestAnimationFrame(loop);
    }

    resize();
    window.addEventListener("resize", resize);
    loop();

    return { setMode, launch, burstAt, salvo };
  })();

  // =========================================================================
  // 2. 音频管理器（支持中文/空格文件名 + 平滑淡入 + 微信兼容）
  // =========================================================================
  const AudioMgr = (() => {
    let mode = "none";
    let playing = false;
    let currentSrc = "";
    let fadeTimer = null;

    let ac = null, synthTimer = null, noteStep = 0;
    const notes = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 739.99, 880.0, 659.25, 523.25, 659.25, 440.0, 523.25, 659.25, 783.99];

    function updateUi() {
      musicBtn.classList.toggle("playing", playing);
      musicBtn.classList.toggle("muted", !playing);
    }

    function playSynthNote(freq) {
      if (!ac) return;
      const now = ac.currentTime;
      const o1 = ac.createOscillator();
      const o2 = ac.createOscillator();
      const g = ac.createGain();
      o1.type = "sine";
      o2.type = "triangle";
      o1.frequency.setValueAtTime(freq, now);
      o2.frequency.setValueAtTime(freq * 0.5, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.04, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      o1.connect(g);
      o2.connect(g);
      g.connect(ac.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 2.3);
      o2.stop(now + 2.3);
    }

    function startSynthFallback() {
      stopAll(false);
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ac) ac = new AC();
      if (ac.state === "suspended") ac.resume();
      mode = "synth";
      playing = true;
      updateUi();
      playSynthNote(notes[noteStep++ % notes.length]);
      synthTimer = setInterval(() => {
        if (playing && mode === "synth") {
          playSynthNote(notes[noteStep++ % notes.length]);
        }
      }, 980);
    }

    function fadeInAudio(targetVol = 0.78) {
      clearInterval(fadeTimer);
      bgmAudio.volume = 0.06;
      fadeTimer = setInterval(() => {
        if (bgmAudio.volume + 0.05 >= targetVol) {
          bgmAudio.volume = targetVol;
          clearInterval(fadeTimer);
        } else {
          bgmAudio.volume = +(bgmAudio.volume + 0.05).toFixed(2);
        }
      }, 100);
    }

    function stopAll(resetUi = true) {
      clearInterval(fadeTimer);
      clearInterval(synthTimer);
      synthTimer = null;
      bgmAudio.pause();
      playing = false;
      if (resetUi) updateUi();
    }

    function start(src) {
      const targetSrc = src || CFG.defaultBgm;
      if (!targetSrc) {
        startSynthFallback();
        return;
      }

      const encodedSrc = encodeURI(targetSrc);
      if (mode === "audio" && playing && currentSrc === encodedSrc) return;

      stopAll(false);
      currentSrc = encodedSrc;
      bgmAudio.src = encodedSrc;
      bgmAudio.load();

      const tryPlay = bgmAudio.play();
      if (tryPlay && typeof tryPlay.then === "function") {
        tryPlay
          .then(() => {
            mode = "audio";
            playing = true;
            fadeInAudio(0.78);
            updateUi();
          })
          .catch(() => {
            startSynthFallback();
          });
      }
    }

    function toggle() {
      if (playing) {
        stopAll(true);
      } else if (mode === "audio" && currentSrc) {
        bgmAudio.play().then(() => {
          playing = true;
          updateUi();
        }).catch(() => startSynthFallback());
      } else {
        start(currentSrc || CFG.defaultBgm);
      }
    }

    document.addEventListener("WeixinJSBridgeReady", () => {
      if (playing && mode === "audio") {
        bgmAudio.play().catch(() => {});
      }
    }, false);

    updateUi();
    return { start, toggle, stopAll };
  })();

  musicBtn.addEventListener("click", () => AudioMgr.toggle());

  // =========================================================================
  // 3. 场景切换管理
  // =========================================================================
  let activeScene = "";

  function showScene(name) {
    activeScene = name;
    Object.entries(scenes).forEach(([k, el]) => {
      el.classList.toggle("active", k === name);
    });

    const isDarkroom = name === "album" || name === "letter";
    phoneFrame.classList.toggle("in-darkroom", isDarkroom);
    darkroomGlow.classList.toggle("on", isDarkroom);

    if (name === "countdown") {
      topStatus.textContent = formatUnlockShort();
      SkyFX.setMode("calm");
    } else if (name === "landing") {
      topStatus.textContent = "";
      SkyFX.setMode("celebrate");
    } else if (name === "album" || name === "letter") {
      // 去掉 DARKROOM，只保留简洁的 2026 → 2027
      topStatus.textContent = "2026 → 2027";
      SkyFX.setMode("darkroom");
    }
  }

  // =========================================================================
  // 4. 零点前倒计时逻辑
  // =========================================================================
  let countdownTimer = null;
  let manuallyBypassed = false;

  const skipCountdownBtn = document.getElementById("skipCountdownBtn");
  const viewCountdownBtn = document.getElementById("viewCountdownBtn");

  if (isAuthorPreview) {
    skipCountdownBtn.classList.remove("hidden");
    viewCountdownBtn.classList.remove("hidden");
  }

  function updateCountdownDisplay() {
    const diff = unlockTimestamp - Date.now();
    if (diff <= 0) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      if (activeScene === "countdown") {
        showScene("landing");
      }
      return false;
    }

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    document.getElementById("cdDayCell").classList.toggle("hidden", days === 0);
    document.getElementById("cdDays").textContent = String(days).padStart(2, "0");
    document.getElementById("cdHours").textContent = String(hours).padStart(2, "0");
    document.getElementById("cdMins").textContent = String(mins).padStart(2, "0");
    document.getElementById("cdSecs").textContent = String(secs).padStart(2, "0");
    return true;
  }

  function startCountdownClock() {
    clearInterval(countdownTimer);
    if (updateCountdownDisplay()) {
      countdownTimer = setInterval(updateCountdownDisplay, 1000);
    }
  }

  skipCountdownBtn.addEventListener("click", () => {
    manuallyBypassed = true;
    showScene("landing");
  });

  viewCountdownBtn.addEventListener("click", () => {
    manuallyBypassed = false;
    startCountdownClock();
    showScene("countdown");
  });

  // 格式化解锁时间（从 CFG.unlockTime 自动提取日期，方便后台修改时间后同步展示）
  function parseUnlockParts() {
    const m = String(CFG.unlockTime || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (m) return { y: m[1], mo: m[2], d: m[3], h: m[4], mi: m[5] };
    return { y: "2027", mo: "02", d: "06", h: "00", mi: "00" };
  }
  function formatUnlockShort() {
    const p = parseUnlockParts();
    return `${p.y}.${p.mo}.${p.d} ${p.h}:${p.mi}`;
  }
  function formatUnlockCn() {
    const p = parseUnlockParts();
    return `${p.y} 年 ${Number(p.mo)} 月 ${Number(p.d)} 日 ${p.h}:${p.mi}`;
  }

  // =========================================================================
  // 5. 开场烟花页文案填充 & 名字解锁匹配
  // =========================================================================
  function applyLandingCopy() {
    const cdLbl = document.getElementById("cdUnlockLabel");
    if (cdLbl) cdLbl.textContent = formatUnlockCn();
    document.getElementById("heroYear").textContent = CFG.landing.yearBadge;
    document.getElementById("heroTitle").textContent = CFG.landing.headline;
    document.title = `2027 · ${CFG.landing.headline}`;
    document.getElementById("heroMotto").innerHTML = CFG.landing.motto
      .map(w => `<span>${w}</span>`)
      .join('<i class="motto-dot">·</i>');
    document.getElementById("unlockLabel").textContent = CFG.landing.inputLabel;
    document.getElementById("nameInput").placeholder = CFG.landing.inputPlaceholder;
    document.getElementById("unlockBtn").textContent = CFG.landing.unlockBtnText;
    document.querySelector("#soundReminder span:last-child").textContent = CFG.landing.soundHint;
  }
  applyLandingCopy();

  scenes.landing.addEventListener("click", (e) => {
    if (e.target.closest("form") || e.target.closest("button") || e.target.closest("input")) return;
    const rect = phoneFrame.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = Math.min(e.clientY - rect.top, rect.height * 0.48);
    SkyFX.launch(x, Math.max(50, y));
  });

  const unlockForm = document.getElementById("unlockForm");
  const nameInput = document.getElementById("nameInput");
  const unlockError = document.getElementById("unlockError");

  function findFriendByInput(raw) {
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned) return null;
    return CFG.friends.find(f =>
      f.keys.some(k => k.trim().toLowerCase() === cleaned) ||
      f.displayName.trim().toLowerCase() === cleaned
    );
  }

  let currentFriend = null;

  unlockForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = nameInput.value;
    const matched = findFriendByInput(raw);

    if (!matched) {
      unlockError.textContent = raw.trim()
        ? CFG.landing.notFoundHint
        : "先输入你的名字吧";
      unlockForm.classList.remove("shake");
      void unlockForm.offsetWidth;
      unlockForm.classList.add("shake");
      return;
    }

    unlockError.textContent = "";
    nameInput.blur();
    enterFriendJourney(matched);
  });

  nameInput.addEventListener("input", () => {
    if (unlockError.textContent) unlockError.textContent = "";
  });

  // =========================================================================
  // 6. 拍立得相册（纯净无冗余文案 + 横竖图自适应 + 左右滑动 + 3D 翻面）
  // =========================================================================
  const polaroidStage = document.getElementById("polaroidStage");
  const polaroidCard = document.getElementById("polaroidCard");
  const photoRecess = document.getElementById("photoRecess");
  const photoImg = document.getElementById("photoImg");
  const polaroidChin = document.getElementById("polaroidChin");
  const frontCaption = document.getElementById("frontCaption");
  const frontMetaRow = document.getElementById("frontMetaRow");
  const polaroidSticker = document.getElementById("polaroidSticker");
  const flipHintPill = document.getElementById("flipHintPill");
  const backNote = document.getElementById("backNote");
  const prevPhotoBtn = document.getElementById("prevPhotoBtn");
  const nextPhotoBtn = document.getElementById("nextPhotoBtn");
  const albumKicker = document.getElementById("albumKicker");
  const albumCount = document.getElementById("albumCount");
  const albumBarFill = document.getElementById("albumBarFill");
  const albumSubHint = document.getElementById("albumSubHint");
  const swipeTip = document.getElementById("swipeTip");

  let photoIdx = 0;
  let currentHasBack = false;
  let isTransitioning = false;
  let photoRenderSeq = 0;
  const preloadedUrls = new Set();

  function preloadNeighborPhotos(photos, centerIdx) {
    if (!Array.isArray(photos) || !photos.length) return;
    [centerIdx, centerIdx + 1, centerIdx + 2, centerIdx - 1].forEach((i) => {
      if (i < 0 || i >= photos.length) return;
      const url = encodeURI(photos[i].src);
      if (preloadedUrls.has(url)) return;
      preloadedUrls.add(url);
      const im = new Image();
      im.decoding = "async";
      im.src = url;
    });
  }

  function enterFriendJourney(friend) {
    currentFriend = friend;
    const photos = Array.isArray(friend.photos) ? friend.photos : [];
    // 解锁瞬间优先预加载前 3 张照片，抢占网络带宽，不等转场结束就开始下！
    preloadNeighborPhotos(photos, 0);
    AudioMgr.start(friend.bgm || CFG.defaultBgm);

    populateLetterScene(friend);

    const rect = phoneFrame.getBoundingClientRect();
    SkyFX.burstAt(rect.width * 0.5, rect.height * 0.44, 46);

    document.getElementById("letterFooterActions").classList.toggle("hidden", photos.length === 0);

    setTimeout(() => {
      if (photos.length === 0) {
        openLetterScene();
      } else {
        albumKicker.textContent = `致 ${friend.displayName} · 2026 关于你`;
        showScene("album");
        renderPhoto(0, "none");
      }
    }, 280);
  }

  function renderPhoto(idx, direction = "none") {
    if (!currentFriend) return;
    const photos = currentFriend.photos;
    const total = photos.length;
    if (idx < 0 || idx >= total) return;

    photoIdx = idx;
    const item = photos[idx];
    const photoLoader = document.getElementById("photoLoader");

    const applyData = () => {
      const seq = ++photoRenderSeq;
      polaroidCard.classList.remove("flipped");
      photoRecess.classList.remove("developed", "developing");
      photoRecess.classList.add("loading");
      if (photoLoader) photoLoader.textContent = "正在显影…";

      // 顺便后台静默预加载接下来的两张照片，滑动切图 0 延迟
      preloadNeighborPhotos(photos, idx);

      let retried = false;
      const baseSrc = encodeURI(item.src);

      const revealNow = () => {
        if (seq !== photoRenderSeq) return;
        photoRecess.classList.remove("loading");
        photoRecess.classList.add("developing");
        requestAnimationFrame(() => {
          setTimeout(() => {
            if (seq !== photoRenderSeq) return;
            photoRecess.classList.remove("developing");
            photoRecess.classList.add("developed");
          }, 50);
        });
      };

      photoImg.onload = revealNow;
      photoImg.onerror = () => {
        if (seq !== photoRenderSeq) return;
        if (!retried) {
          retried = true;
          if (photoLoader) photoLoader.textContent = "网络稍慢，正在重试加载…";
          setTimeout(() => {
            if (seq !== photoRenderSeq) return;
            photoImg.src = `${baseSrc}${baseSrc.includes("?") ? "&" : "?"}r=${Date.now()}`;
          }, 900);
        } else {
          if (photoLoader) photoLoader.textContent = "这张照片加载较慢，请稍后刷新或切换下一张";
        }
      };

      // 避免切换瞬间闪过上一张图，先赋新 src；若已缓存且有尺寸则立即显影
      photoImg.src = baseSrc;
      if (photoImg.complete && photoImg.naturalWidth > 0) {
        revealNow();
      }

      const hasFrontText = Boolean(item.frontText && item.frontText.trim());
      currentHasBack = Boolean(item.backNote && item.backNote.trim());

      // 解析本张照片的拍立得小头像贴纸（默认自动轮换九宫格角色，也支持单张指定或 "" 关闭）
      const stickerPool = Array.isArray(CFG.stickers) ? CFG.stickers : [];
      let stickerSrc = "";
      if (typeof item.sticker === "string") {
        stickerSrc = item.sticker;
      } else if (stickerPool.length > 0) {
        stickerSrc = stickerPool[idx % stickerPool.length];
      }
      const hasSticker = Boolean(stickerSrc);
      if (hasSticker) {
        polaroidSticker.src = encodeURI(stickerSrc);
        polaroidSticker.classList.remove("hidden");
      } else {
        polaroidSticker.classList.add("hidden");
      }

      frontCaption.textContent = hasFrontText ? item.frontText : "";
      frontCaption.classList.toggle("hidden", !hasFrontText);
      frontMetaRow.classList.toggle("hidden", !currentHasBack && !hasSticker);
      frontMetaRow.classList.toggle("no-divider", !hasFrontText);
      polaroidChin.classList.toggle("pure-empty", !hasFrontText && !currentHasBack && !hasSticker);
      flipHintPill.classList.toggle("hidden", !currentHasBack);
      polaroidCard.style.cursor = currentHasBack ? "pointer" : "default";

      if (currentHasBack) {
        backNote.textContent = item.backNote;
      } else {
        backNote.textContent = "";
      }

      const curStr = String(idx + 1).padStart(2, "0");
      const totStr = String(total).padStart(2, "0");
      albumCount.textContent = `${curStr} / ${totStr}`;
      albumBarFill.style.width = `${((idx + 1) / total) * 100}%`;

      albumSubHint.textContent = currentHasBack
        ? (total > 1 ? "左右滑动切换 · 轻点相纸可翻看背面悄悄话" : "轻点相纸可翻看背面悄悄话")
        : (total > 1 ? "左右滑动切换照片 · 点右上角可看原图" : "点照片右上角可查看完整原图");

      swipeTip.classList.toggle("hidden", total <= 1);
      prevPhotoBtn.classList.toggle("hidden", total <= 1);
      prevPhotoBtn.disabled = idx === 0;
      nextPhotoBtn.textContent =
        idx === total - 1 ? "展信：迎接 2027 →" : "下一张 →";
    };

    if (direction === "none") {
      applyData();
      return;
    }

    isTransitioning = true;
    const cls = direction === "next" ? "slide-out-left" : "slide-out-right";
    polaroidCard.classList.add(cls);
    setTimeout(() => {
      applyData();
      polaroidCard.classList.remove(cls);
      isTransitioning = false;
    }, 220);
  }

  function stepNext() {
    if (isTransitioning || !currentFriend) return;
    if (photoIdx < currentFriend.photos.length - 1) {
      renderPhoto(photoIdx + 1, "next");
    } else {
      openLetterScene();
    }
  }

  function stepPrev() {
    if (isTransitioning || !currentFriend) return;
    if (photoIdx > 0) {
      renderPhoto(photoIdx - 1, "prev");
    }
  }

  prevPhotoBtn.addEventListener("click", stepPrev);
  nextPhotoBtn.addEventListener("click", stepNext);

  // 轻点拍立得小头像贴纸给一个小弹跳彩蛋（不误触发翻面）
  polaroidSticker.addEventListener("click", (e) => {
    e.stopPropagation();
    polaroidSticker.classList.remove("pop");
    void polaroidSticker.offsetWidth;
    polaroidSticker.classList.add("pop");
    setTimeout(() => polaroidSticker.classList.remove("pop"), 280);
  });

  let justDragged = false;
  polaroidCard.addEventListener("click", (e) => {
    if (e.target.closest(".zoom-btn") || e.target.closest(".polaroid-sticker") || justDragged) return;
    if (!currentHasBack) return;
    polaroidCard.classList.toggle("flipped");
  });

  // 触摸 & 鼠标左右滑动
  let dragStartX = 0, dragStartY = 0, dragDx = 0, isDragging = false, dragLockedHorizontal = false;

  function onDragStart(clientX, clientY, target) {
    if (isTransitioning || target.closest(".zoom-btn")) return;
    if (!currentFriend || currentFriend.photos.length <= 1) return;
    dragStartX = clientX;
    dragStartY = clientY;
    dragDx = 0;
    isDragging = true;
    dragLockedHorizontal = false;
    justDragged = false;
  }

  function onDragMove(clientX, clientY) {
    if (!isDragging) return;
    const dx = clientX - dragStartX;
    const dy = clientY - dragStartY;
    if (!dragLockedHorizontal) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        dragLockedHorizontal = true;
        polaroidCard.classList.add("dragging");
      } else if (Math.abs(dy) > 14) {
        isDragging = false;
        return;
      } else {
        return;
      }
    }
    dragDx = dx;
    const baseRot = polaroidCard.classList.contains("flipped") ? "rotateY(180deg) " : "";
    polaroidCard.style.transform = `${baseRot}translateX(${dx * 0.65}px) rotate(${dx * 0.03}deg)`;
  }

  function onDragEnd() {
    if (!isDragging) return;
    isDragging = false;
    polaroidCard.classList.remove("dragging");
    polaroidCard.style.transform = "";

    if (dragLockedHorizontal && Math.abs(dragDx) > 48) {
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 160);
      if (dragDx < 0) stepNext();
      else stepPrev();
    } else if (dragLockedHorizontal && Math.abs(dragDx) > 8) {
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 120);
    }
  }

  polaroidStage.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    onDragStart(t.clientX, t.clientY, e.target);
  }, { passive: true });
  polaroidStage.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    onDragMove(t.clientX, t.clientY);
  }, { passive: true });
  polaroidStage.addEventListener("touchend", onDragEnd);

  polaroidStage.addEventListener("mousedown", (e) => {
    onDragStart(e.clientX, e.clientY, e.target);
  });
  window.addEventListener("mousemove", (e) => onDragMove(e.clientX, e.clientY));
  window.addEventListener("mouseup", onDragEnd);

  window.addEventListener("keydown", (e) => {
    if (activeScene !== "album") return;
    if (e.key === "ArrowRight") stepNext();
    if (e.key === "ArrowLeft") stepPrev();
  });

  // 查看原图灯箱
  const lightboxModal = document.getElementById("lightboxModal");
  const lightboxImg = document.getElementById("lightboxImg");
  document.getElementById("zoomPhotoBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!currentFriend || !currentFriend.photos[photoIdx]) return;
    lightboxImg.src = encodeURI(currentFriend.photos[photoIdx].src);
    lightboxModal.classList.add("open");
  });
  lightboxModal.addEventListener("click", () => {
    lightboxModal.classList.remove("open");
  });

  // =========================================================================
  // 7. 专属 2027 书信 & 极简定制兑换券（支持喜羊羊与灰太狼背景图 + 导出）
  // =========================================================================
  let loadedVoucherBgImg = null;

  function loadVoucherBg(bgPath) {
    const bgLayer = document.getElementById("voucherBgLayer");
    bgLayer.classList.remove("loaded");
    bgLayer.style.backgroundImage = "";
    loadedVoucherBgImg = null;
    if (!bgPath) return;

    const encoded = encodeURI(bgPath);
    const probe = new Image();
    probe.onload = () => {
      loadedVoucherBgImg = probe;
      bgLayer.style.backgroundImage = `url("${encoded}")`;
      bgLayer.classList.add("loaded");
    };
    probe.onerror = () => {
      loadedVoucherBgImg = null;
    };
    probe.src = encoded;
  }

  function populateLetterScene(friend) {
    const sender = friend.sender || CFG.defaultSender;
    document.getElementById("letterSalutation").textContent = `${friend.displayName}：`;
    document.getElementById("letterBody").textContent = friend.letter;
    document.getElementById("letterSign").innerHTML = `—— ${sender}<br>${formatUnlockShort()}`;

    const voucherBox = document.getElementById("voucherBox");
    if (friend.voucher) {
      voucherBox.classList.remove("hidden");
      document.getElementById("voucherTitle").textContent = friend.voucher.title;
      document.getElementById("voucherDesc").textContent = friend.voucher.desc;
      document.getElementById("voucherOnly").textContent =
        friend.voucher.onlyFor || `仅限${friend.displayName}使用`;
      loadVoucherBg(friend.voucher.bg || CFG.defaultVoucherBg);
    } else {
      voucherBox.classList.add("hidden");
      loadedVoucherBgImg = null;
    }
  }

  function openLetterScene() {
    showScene("letter");
    document.getElementById("letterScrollBody").scrollTop = 0;
    const r = phoneFrame.getBoundingClientRect();
    setTimeout(() => SkyFX.burstAt(r.width * 0.28, r.height * 0.2, 42), 180);
    setTimeout(() => SkyFX.burstAt(r.width * 0.72, r.height * 0.24, 42), 520);
    setTimeout(() => SkyFX.burstAt(r.width * 0.5, r.height * 0.14, 52), 860);
  }

  document.getElementById("replayAlbumBtn").addEventListener("click", () => {
    if (!currentFriend || !currentFriend.photos.length) return;
    showScene("album");
    renderPhoto(0, "none");
  });

  function wrapText(ctx, text, maxWidth) {
    const lines = [];
    const noLineStart = /[，。！？、；：）》】”’,.!?;:)]/;
    for (const para of String(text).split("\n")) {
      let cur = "";
      for (const ch of para) {
        if (ctx.measureText(cur + ch).width > maxWidth && cur) {
          // 避免标点符号单独掉到下一行行首
          if (noLineStart.test(ch) && cur.length > 1) {
            const last = cur.slice(-1);
            lines.push(cur.slice(0, -1));
            cur = last + ch;
          } else {
            lines.push(cur);
            cur = ch;
          }
        } else {
          cur += ch;
        }
      }
      if (cur) lines.push(cur);
    }
    return lines;
  }

  function drawVoucherBase(g, w, h, withPhotoBg) {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#2b2019");
    bg.addColorStop(1, "#16100c");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    if (withPhotoBg && loadedVoucherBgImg && loadedVoucherBgImg.naturalWidth > 0) {
      const iw = loadedVoucherBgImg.naturalWidth;
      const ih = loadedVoucherBgImg.naturalHeight;
      // 完整呈现大合照（宽度铺满，略微下移露出完整九人合影，同时上空留给文字）
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) * 0.65;
      g.drawImage(loadedVoucherBgImg, dx, dy, dw, dh);

      // 智能上下压暗、中段透亮遮罩：上方白金字清晰，中下层喜羊羊与灰太狼全家福明亮完整！
      const scrim = g.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, "rgba(12, 16, 26, 0.80)");
      scrim.addColorStop(0.36, "rgba(12, 16, 26, 0.56)");
      scrim.addColorStop(0.54, "rgba(12, 16, 26, 0.05)");
      scrim.addColorStop(0.78, "rgba(12, 16, 26, 0.14)");
      scrim.addColorStop(1, "rgba(14, 10, 8, 0.78)");
      g.fillStyle = scrim;
      g.fillRect(0, 0, w, h);
    }

    // 金色细框
    g.strokeStyle = "rgba(226, 191, 121, 0.82)";
    g.lineWidth = 3;
    g.strokeRect(20, 20, w - 40, h - 40);
    g.setLineDash([7, 6]);
    g.strokeStyle = "rgba(226, 191, 121, 0.36)";
    g.strokeRect(32, 32, w - 64, h - 64);
    g.setLineDash([]);
  }

  function renderCustomVoucherPng(friend) {
    const v = friend.voucher;
    // 16:9 黄金宽幅比例，与大合照完全贴合，左右两位角色绝不被裁切
    const w = 880, h = 500;

    function build(useBg) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      drawVoucherBase(g, w, h, useBg);

      // 1. 券名（位于上方蓝天暗金遮罩区，不遮挡人物）
      g.shadowColor = "rgba(0, 0, 0, 0.72)";
      g.shadowBlur = 10;
      g.fillStyle = "#fff7e8";
      g.font = 'bold 40px "Songti SC", "SimSun", serif';
      const titleLines = wrapText(g, v.title, 620).slice(0, 2);
      titleLines.forEach((line, i) => g.fillText(line, 56, 94 + i * 46));

      const afterTitleY = 94 + (titleLines.length - 1) * 46;

      // 2. 一行字解释
      g.fillStyle = "rgba(255, 250, 240, 0.95)";
      g.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
      const descLines = wrapText(g, v.desc, 680).slice(0, 2);
      descLines.forEach((line, i) => g.fillText(line, 56, afterTitleY + 42 + i * 32));
      g.shadowBlur = 0;

      // 3. 左下角「仅限谁使用」精致胶囊标签（压在草地最底边，不挡人物脚）
      const onlyText = v.onlyFor || `仅限${friend.displayName}使用`;
      g.font = '21px "KaiTi", "STKaiti", serif';
      const pillW = g.measureText(onlyText).width + 36;
      g.fillStyle = "rgba(16, 12, 10, 0.68)";
      g.beginPath();
      g.roundRect(54, h - 82, pillW, 40, 20);
      g.fill();
      g.strokeStyle = "rgba(226, 191, 121, 0.55)";
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = "#ffe29e";
      g.fillText(onlyText, 72, h - 54);

      // 右上角 2027 羊年红蜡印章
      g.save();
      g.translate(w - 98, 98);
      g.rotate(-0.16);
      g.beginPath();
      g.arc(0, 0, 46, 0, Math.PI * 2);
      g.fillStyle = "rgba(166, 50, 38, 0.92)";
      g.fill();
      g.strokeStyle = "rgba(248, 228, 200, 0.72)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 37, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#fcebd2";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "bold 19px Consolas, monospace";
      g.fillText("2027", 0, -9);
      g.font = 'bold 17px "Songti SC", serif';
      g.fillText("羊年", 0, 13);
      g.restore();

      return c.toDataURL("image/png");
    }

    try {
      return build(true);
    } catch (err) {
      return build(false);
    }
  }

  const voucherModal = document.getElementById("voucherModal");
  document.getElementById("saveVoucherBtn").addEventListener("click", () => {
    if (!currentFriend || !currentFriend.voucher) return;
    const url = renderCustomVoucherPng(currentFriend);
    document.getElementById("voucherPreviewImg").src = url;
    const dl = document.getElementById("downloadVoucherLink");
    dl.href = url;
    dl.download = `2027-${currentFriend.voucher.title}.png`;
    voucherModal.classList.add("open");
  });
  document.getElementById("closeVoucherModalBtn").addEventListener("click", () => {
    voucherModal.classList.remove("open");
  });

  // =========================================================================
  // 8. 启动入口：优先拉取防缓存的 data/friends.json（手机后台更新实时生效），file:// 本地打开自动兜底 friends.js
  // =========================================================================
  async function loadLatestConfig() {
    if (window.location.protocol === "file:") return;
    try {
      const res = await fetch(`./data/friends.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const remote = await res.json();
        if (remote && Array.isArray(remote.friends)) {
          CFG = Object.assign({}, CFG, remote);
          unlockTimestamp = new Date(CFG.unlockTime).getTime();
          applyLandingCopy();
        }
      }
    } catch (_) {
      // 网络异常或本地环境自动使用 friends.js 兜底
    }
  }

  async function boot() {
    await loadLatestConfig();
    const isBeforeUnlock = Date.now() < unlockTimestamp;
    if (isBeforeUnlock && params.get("preview") !== "1" && !manuallyBypassed) {
      startCountdownClock();
      showScene("countdown");
    } else {
      showScene("landing");
    }
  }

  boot();
})();

window.addEventListener("DOMContentLoaded", () => {
  const COLS = 5;
  const ROWS = 3;

  const SYMBOLS = [
    { id: "BAMBOO", name: "Bambu", glyph: "🎋", mult5: 6, mult4: 3, mult3: 1.5, bgTop: "#dcfce7", bgBot: "#86efac", accent: "#15803d" },
    { id: "COIN", name: "Koin Emas", glyph: "🪙", mult5: 10, mult4: 5, mult3: 2.5, bgTop: "#fef9c3", bgBot: "#fde047", accent: "#b45309" },
    { id: "CHAR", name: "Karakter", glyph: "🀄", mult5: 16, mult4: 8, mult3: 4, bgTop: "#fee2e2", bgBot: "#fca5a5", accent: "#dc2626" },
    { id: "JADE", name: "Naga Giok", glyph: "💠", mult5: 25, mult4: 12, mult3: 6, bgTop: "#e0f2fe", bgBot: "#7dd3fc", accent: "#0284c7" },
    { id: "DRAGON", name: "Naga Emas", glyph: "🐉", mult5: 60, mult4: 30, mult3: 15, bgTop: "#f3e8ff", bgBot: "#d8b4fe", accent: "#7e22ce" },
    { id: "LANTERN", name: "Lentera Naga", glyph: "🏮", mult5: 0, mult4: 0, mult3: 0, bgTop: "#ffedd5", bgBot: "#fdba74", accent: "#ea580c" }
  ];

  const WEIGHTS = [26, 22, 18, 14, 11, 9];
  const BETS = [10, 25, 50, 100, 200];
  const STREAK_MULTS = [1, 1.5, 2, 3, 5];

  const BGM_NOTES = [
    293.66, 369.99, 440.00, 587.33,
    440.00, 369.99, 329.63, 392.00,
    493.88, 392.00, 329.63, 293.66,
    369.99, 440.00, 587.33, 659.25
  ];

  let balance = 1000;
  let betIdx = 1;
  let winStreak = 0;
  let freeSpins = 0;
  let isSpinning = false;
  let isAuto = false;
  let soundOn = true;
  let musicOn = true;
  let selectedTopup = 1000;
  let audioCtx = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let historyList = [];

  let reels = [
    [SYMBOLS[0], SYMBOLS[4], SYMBOLS[1]],
    [SYMBOLS[1], SYMBOLS[4], SYMBOLS[2]],
    [SYMBOLS[2], SYMBOLS[4], SYMBOLS[3]],
    [SYMBOLS[3], SYMBOLS[1], SYMBOLS[0]],
    [SYMBOLS[4], SYMBOLS[2], SYMBOLS[5]]
  ];
  let colSpinning = [false, false, false, false, false];
  let winCols = [];
  let particles = [];
  let animTime = 0;

  const canvas = document.getElementById("realmCanvas");
  const ctx = canvas.getContext("2d");

  const balanceVal = document.getElementById("balanceVal");
  const lastWinVal = document.getElementById("lastWinVal");
  const multVal = document.getElementById("multVal");
  const freeSpinsVal = document.getElementById("freeSpinsVal");
  const betVal = document.getElementById("betVal");
  const bannerMsg = document.getElementById("bannerMsg");
  const historyBox = document.getElementById("historyBox");

  const spinBtn = document.getElementById("spinBtn");
  const autoBtn = document.getElementById("autoBtn");
  const betMinus = document.getElementById("betMinus");
  const betPlus = document.getElementById("betPlus");
  const musicBtn = document.getElementById("musicBtn");
  const soundBtn = document.getElementById("soundBtn");

  const topupModal = document.getElementById("topupModal");
  const openTopupBtn = document.getElementById("openTopupBtn");
  const closeTopupBtn = document.getElementById("closeTopupBtn");
  const bankSelect = document.getElementById("bankSelect");
  const pkgGrid = document.getElementById("pkgGrid");
  const vaInfo = document.getElementById("vaInfo");
  const confirmTopupBtn = document.getElementById("confirmTopupBtn");

  function pushHistory(text) {
    historyList.unshift(text);
    if (historyList.length > 3) historyList.pop();
    historyBox.innerHTML = historyList.map((item) => `<div>• ${item}</div>`).join("");
  }

  function pickSymbol() {
    const sum = WEIGHTS.reduce((a, b) => a + b, 0);
    let roll = Math.random() * sum;
    for (let i = 0; i < SYMBOLS.length; i++) {
      roll -= WEIGHTS[i];
      if (roll <= 0) return SYMBOLS[i];
    }
    return SYMBOLS[0];
  }

  function currentBet() {
    return BETS[betIdx];
  }

  function currentMult() {
    return STREAK_MULTS[Math.min(winStreak, STREAK_MULTS.length - 1)];
  }

  function ensureAudio() {
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume();
      }
    } catch (_) {}
  }

  function playTone(freq, dur = 0.08, type = "triangle", vol = 0.07) {
    if (!soundOn) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = vol;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  function playBgmStep() {
    if (!musicOn || !audioCtx) return;
    try {
      const freq = BGM_NOTES[bgmStep % BGM_NOTES.length];
      bgmStep++;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.024, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    } catch (_) {}
  }

  function startBgmLoop() {
    if (bgmTimer || !musicOn) return;
    ensureAudio();
    playBgmStep();
    bgmTimer = setInterval(playBgmStep, 270);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function playWinFanfare(big = false) {
    const seq = big ? [587.33, 739.99, 880.0, 1174.66] : [587.33, 739.99, 880.0];
    seq.forEach((f, idx) => setTimeout(() => playTone(f, 0.14, "sine", 0.09), idx * 90));
  }

  function setBanner(msg, mode = "") {
    bannerMsg.textContent = msg;
    bannerMsg.className = mode ? `banner-msg ${mode}` : "banner-msg";
  }

  function updateHUD() {
    balanceVal.textContent = balance.toLocaleString("id-ID");
    betVal.textContent = currentBet().toLocaleString("id-ID");
    multVal.textContent = `${currentMult()}x`;
    freeSpinsVal.textContent = freeSpins;

    betMinus.disabled = isSpinning || freeSpins > 0 || betIdx === 0;
    betPlus.disabled = isSpinning || freeSpins > 0 || betIdx === BETS.length - 1;
    spinBtn.disabled = isSpinning || (freeSpins === 0 && balance < currentBet());
    autoBtn.textContent = isAuto ? "AUTO: ON" : "AUTO: OFF";
    autoBtn.classList.toggle("active", isAuto);
    musicBtn.textContent = musicOn ? "🎵 Musik: ON" : "🎵 Musik: OFF";
    soundBtn.textContent = soundOn ? "🔊 Efek: ON" : "🔇 Efek: OFF";
  }

  function spawnDragonBurst() {
    const palette = ["#facc15", "#fb923c", "#f43f5e", "#38bdf8", "#c084fc"];
    for (let i = 0; i < 70; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 480,
        y: canvas.height / 2,
        vx: (Math.random() - 0.5) * 11,
        vy: -Math.random() * 8 - 2,
        size: 5 + Math.random() * 5,
        color: palette[i % palette.length],
        life: 65
      });
    }
  }

  // Gambar siluet & kilau Naga berdimensi di latar kanvas
  function drawBackgroundDragon(W, H) {
    const waveY = H * 0.24 + Math.sin(animTime * 0.035) * 12;
    const waveX = W * 0.5 + Math.cos(animTime * 0.025) * 28;

    const skyGrad = ctx.createRadialGradient(waveX, waveY, 20, W / 2, H / 2, W * 0.65);
    skyGrad.addColorStop(0, winCols.length > 0 ? "rgba(250, 204, 21, 0.28)" : "rgba(249, 115, 22, 0.16)");
    skyGrad.addColorStop(0.55, "rgba(126, 34, 206, 0.18)");
    skyGrad.addColorStop(1, "rgba(10, 6, 28, 0.85)");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Tubuh naga meliuk di lapisan belakang
    ctx.save();
    ctx.strokeStyle = winCols.length > 0 ? "rgba(253, 224, 71, 0.34)" : "rgba(251, 146, 60, 0.18)";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(60, waveY + 25);
    ctx.bezierCurveTo(230, waveY - 55, 420, waveY + 65, 650, waveY - 25);
    ctx.stroke();

    // Kepala naga & tanduk emas di sisi kanan atas
    const hx = 675;
    const hy = waveY - 25;
    ctx.fillStyle = winCols.length > 0 ? "rgba(250, 204, 21, 0.42)" : "rgba(251, 191, 36, 0.22)";
    ctx.beginPath();
    ctx.ellipse(hx, hy, 28, 16, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = winCols.length > 0 ? "rgba(254, 240, 138, 0.65)" : "rgba(250, 204, 21, 0.32)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 10);
    ctx.lineTo(hx - 24, hy - 34);
    ctx.moveTo(hx + 4, hy - 12);
    ctx.lineTo(hx - 10, hy - 38);
    ctx.stroke();
    ctx.restore();
  }

  function drawTile(sym, x, y, w, h, isMid, isWin, isSpinCol) {
    ctx.save();

    const jitterY = isSpinCol ? Math.sin(animTime * 0.95 + x) * 5.5 : 0;
    const scaleBoost = isWin ? 1 + Math.sin(animTime * 0.2) * 0.04 : 1;
    const cx = x + w / 2;
    const cy = y + h / 2 + jitterY;

    ctx.translate(cx, cy);
    ctx.scale(scaleBoost, scaleBoost);
    ctx.translate(-cx, -cy);

    // Tebal sisi bawah ubin (efek 3D)
    ctx.fillStyle = "rgba(12, 6, 30, 0.92)";
    ctx.beginPath();
    ctx.roundRect(x, y + 5 + jitterY, w, h, 12);
    ctx.fill();

    // Bingkai ubin
    ctx.fillStyle = isWin ? "#fef08a" : "#fffbeb";
    ctx.beginPath();
    ctx.roundRect(x, y + jitterY, w, h, 12);
    ctx.fill();

    ctx.lineWidth = isWin ? 3.5 : isMid ? 2.5 : 1.3;
    ctx.strokeStyle = isWin ? "#ef4444" : isMid ? "#f59e0b" : "#cbd5e1";
    ctx.stroke();

    // Permukaan gradasi 3D di dalam ubin
    const innerGrad = ctx.createLinearGradient(x, y + jitterY, x, y + h + jitterY);
    innerGrad.addColorStop(0, sym.bgTop);
    innerGrad.addColorStop(1, sym.bgBot);
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 6 + jitterY, w - 12, h - 12, 8);
    ctx.fill();

    // Kilau highlight atas
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(x + 10, y + 8 + jitterY, w - 20, 6);

    // Bayangan ikon
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = sym.accent;
    ctx.font = isSpinCol ? "900 26px system-ui, sans-serif" : "900 30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sym.glyph, cx, cy + 2);

    ctx.shadowColor = "transparent";

    // Redupkan baris atas & bawah saat diam agar garis tengah menonjol
    if (!isMid && !isSpinCol) {
      ctx.fillStyle = "rgba(12, 7, 28, 0.38)";
      ctx.beginPath();
      ctx.roundRect(x, y + jitterY, w, h + 5, 12);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderLoop() {
    animTime++;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    drawBackgroundDragon(W, H);

    const padX = 14;
    const padY = 14;
    const gapX = 12;
    const gapY = 10;

    const colW = (W - padX * 2 - gapX * (COLS - 1)) / COLS;
    const cellH = (H - padY * 2 - gapY * (ROWS - 1)) / ROWS;

    for (let c = 0; c < COLS; c++) {
      const rx = padX + c * (colW + gapX);
      ctx.fillStyle = colSpinning[c] ? "rgba(88, 28, 135, 0.72)" : "rgba(15, 10, 35, 0.56)";
      ctx.beginPath();
      ctx.roundRect(rx - 3, 6, colW + 6, H - 12, 15);
      ctx.fill();

      for (let r = 0; r < ROWS; r++) {
        const cy = padY + r * (cellH + gapY);
        const isMid = r === 1;
        const isWin = isMid && winCols.includes(c);
        drawTile(reels[c][r], rx + 6, cy, colW - 12, cellH - 4, isMid, isWin, colSpinning[c]);
      }
    }

    // Bingkai Garis Tengah
    const midY = padY + cellH + gapY - 3;
    ctx.strokeStyle = winCols.length > 0 ? "#4ade80" : "rgba(250, 204, 21, 0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, midY, W - 16, cellH + 2, 14);
    ctx.stroke();

    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.roundRect(W - 134, midY - 11, 118, 20, 10);
    ctx.fill();
    ctx.fillStyle = "#450a0a";
    ctx.font = "900 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("JALUR NAGA TENGAH", W - 75, midY + 3);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25;
      p.life--;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
      if (p.life <= 0) particles.splice(i, 1);
    }

    requestAnimationFrame(renderLoop);
  }

  function evaluateMidLine(bet) {
    const mid = [reels[0][1], reels[1][1], reels[2][1], reels[3][1], reels[4][1]];
    winCols = [];

    const bonusIndices = [];
    mid.forEach((sym, i) => {
      if (sym.id === "LANTERN") bonusIndices.push(i);
    });
    let addedFS = 0;
    if (bonusIndices.length >= 3) {
      addedFS = 3;
      freeSpins += addedFS;
      winCols.push(...bonusIndices);
    }

    const first = mid[0];
    let runCount = 0;
    if (first.id !== "LANTERN") {
      for (let i = 0; i < mid.length; i++) {
        if (mid[i].id === first.id) {
          runCount++;
        } else {
          break;
        }
      }
    }

    if (runCount >= 3) {
      for (let i = 0; i < runCount; i++) winCols.push(i);
      const baseMult = runCount === 5 ? first.mult5 : runCount === 4 ? first.mult4 : first.mult3;
      winStreak++;
      const mult = currentMult();
      const gain = Math.round(bet * baseMult * mult);
      balance += gain;
      lastWinVal.textContent = `+${gain.toLocaleString("id-ID")}`;
      spawnDragonBurst();
      playWinFanfare(baseMult >= 15);
      const fsNote = addedFS > 0 ? ` + ${addedFS} FREE SPIN!` : "";
      setBanner(`🐉 NAGA MERESTUI! ${runCount}x ${first.name} (${mult}x) = +${gain} koin${fsNote}`, "win");
      pushHistory(`${runCount}x ${first.name} (${mult}x) → +${gain} koin`);
      return;
    }

    if (addedFS > 0) {
      lastWinVal.textContent = "FREE SPIN";
      spawnDragonBurst();
      playWinFanfare(true);
      setBanner(`🏮 ${bonusIndices.length} Lentera Naga menyala! Dapat +${addedFS} FREE SPIN!`, "win");
      pushHistory(`${bonusIndices.length} Lentera → +${addedFS} Free Spin`);
      return;
    }

    winStreak = 0;
    lastWinVal.textContent = "0";
    setBanner("Belum ada 3+ simbol kembar beruntun di jalur tengah. Streak kembali 1x — tekan SPIN lagi!");
    pushHistory(`Taruhan ${bet} → 0 koin`);
  }

  function spinOnce() {
    startBgmLoop();
    if (isSpinning) return;

    const usingFreeSpin = freeSpins > 0;
    const bet = currentBet();

    if (!usingFreeSpin && balance < bet) {
      isAuto = false;
      winStreak = 0;
      updateHUD();
      setBanner("Saldo koin virtual habis! Isi saldo simulasi dulu ya.", "warn");
      openTopupModal();
      return;
    }

    isSpinning = true;
    winCols = [];
    colSpinning = [true, true, true, true, true];

    if (usingFreeSpin) {
      freeSpins--;
    } else {
      balance -= bet;
    }

    lastWinVal.textContent = "0";
    setBanner(usingFreeSpin ? "🏮 FREE SPIN NAGA sedang berputar..." : "🐉 5 gulungan kuil naga sedang berputar...");
    updateHUD();

    const targets = [];
    for (let c = 0; c < COLS; c++) {
      targets.push([pickSymbol(), pickSymbol(), pickSymbol()]);
    }

    let stopped = 0;
    for (let col = 0; col < COLS; col++) {
      const timer = setInterval(() => {
        reels[col] = [pickSymbol(), pickSymbol(), pickSymbol()];
        playTone(250 + col * 45, 0.02, "square", 0.015);
      }, 65);

      setTimeout(() => {
        clearInterval(timer);
        reels[col] = targets[col];
        colSpinning[col] = false;
        playTone(420 + col * 75, 0.07, "triangle", 0.05);

        stopped++;
        if (stopped === COLS) {
          isSpinning = false;
          evaluateMidLine(bet);
          updateHUD();

          if (freeSpins > 0 || isAuto) {
            if (freeSpins > 0 || balance >= currentBet()) {
              setTimeout(() => {
                if ((freeSpins > 0 || isAuto) && !isSpinning) spinOnce();
              }, 750);
            } else {
              isAuto = false;
              winStreak = 0;
              updateHUD();
              setBanner("AUTO berhenti karena saldo koin virtual habis.", "warn");
              openTopupModal();
            }
          }
        }
      }, 500 + col * 140);
    }
  }

  function updateVAInfo() {
    const map = {
      "BCA Simulasi": "8801-0926-1201-77",
      "Mandiri Simulasi": "8802-0926-1201-88",
      "BRI Simulasi": "8803-0926-1201-99"
    };
    const code = map[bankSelect.value] || "8801-0926-1201-77";
    vaInfo.innerHTML = `No. Rekening Simulasi: <strong>${code}</strong> · Status: Siap Konfirmasi`;
    confirmTopupBtn.textContent = `Konfirmasi Isi Saldo (+${selectedTopup.toLocaleString("id-ID")} Koin)`;
  }

  function openTopupModal() {
    startBgmLoop();
    updateVAInfo();
    topupModal.classList.add("open");
  }

  function closeTopupModal() {
    topupModal.classList.remove("open");
  }

  betMinus.addEventListener("click", () => {
    startBgmLoop();
    if (betIdx > 0 && !isSpinning && freeSpins === 0) {
      betIdx--;
      playTone(360, 0.05, "sine", 0.04);
      updateHUD();
    }
  });

  betPlus.addEventListener("click", () => {
    startBgmLoop();
    if (betIdx < BETS.length - 1 && !isSpinning && freeSpins === 0) {
      betIdx++;
      playTone(420, 0.05, "sine", 0.04);
      updateHUD();
    }
  });

  spinBtn.addEventListener("click", spinOnce);

  autoBtn.addEventListener("click", () => {
    startBgmLoop();
    isAuto = !isAuto;
    updateHUD();
    if (isAuto && !isSpinning) spinOnce();
  });

  musicBtn.addEventListener("click", () => {
    musicOn = !musicOn;
    if (musicOn) startBgmLoop();
    else stopBgmLoop();
    updateHUD();
  });

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    if (soundOn) {
      ensureAudio();
      playTone(520, 0.07, "sine", 0.06);
    }
    updateHUD();
  });

  openTopupBtn.addEventListener("click", openTopupModal);
  closeTopupBtn.addEventListener("click", closeTopupModal);
  bankSelect.addEventListener("change", updateVAInfo);

  pkgGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".pkg-btn");
    if (!btn) return;
    pkgGrid.querySelectorAll(".pkg-btn").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedTopup = Number(btn.dataset.coins) || 1000;
    updateVAInfo();
  });

  confirmTopupBtn.addEventListener("click", () => {
    balance += selectedTopup;
    closeTopupModal();
    playWinFanfare(false);
    spawnDragonBurst();
    setBanner(
      `✅ Saldo simulasi masuk: +${selectedTopup.toLocaleString("id-ID")} koin via ${bankSelect.value}!`,
      "win"
    );
    pushHistory(`Top-up +${selectedTopup} koin`);
    updateHUD();
  });

  updateHUD();
  requestAnimationFrame(renderLoop);
});
import { HALF_ROAD } from '../world/Track.js';

const HIGHSCORE_KEY = 'golf_plus_kart_highscore_v1';

const RANKS = [
  { min: 0, title: 'FAHRANFÄNGER (ZU SCHNELL!)' },
  { min: 1500, title: 'MITTELSPUR-TALENT' },
  { min: 3500, title: 'ECHTER SONNTAGSFAHRER' },
  { min: 6500, title: 'STAU-KÖNIG VON SONNTAGSHAUSEN' },
  { min: 10000, title: 'OBER-GOLF-PLUS-LEGENDE 🏆' },
];

export class HudController {
  constructor() {
    this.hud = document.getElementById('hud');
    this.overlayStart = document.getElementById('overlay-start');
    this.overlayResults = document.getElementById('overlay-results');

    this.elScore = document.getElementById('hud-score');
    this.elMultiplier = document.getElementById('hud-multiplier');
    this.elStau = document.getElementById('hud-stau');
    this.elTimer = document.getElementById('hud-timer');
    this.elSpeed = document.getElementById('hud-speed');
    this.elSpeedBar = document.getElementById('hud-speed-bar');
    this.elBlinkLeft = document.getElementById('hud-blink-left');
    this.elBlinkRight = document.getElementById('hud-blink-right');
    this.elUmbrella = document.getElementById('hud-umbrella');
    this.elPopupFeed = document.getElementById('popup-feed');
    this.elCountdown = document.getElementById('countdown-overlay');
    this.elZoneBanner = document.getElementById('zone-banner');
    this.elZoneBannerText = document.getElementById('zone-banner-text');
    this.elZoneProgressTrack = document.getElementById('zone-progress-track');
    this.elZoneProgressFill = document.getElementById('zone-progress-fill');
    this.elDriverWrap = document.getElementById('driver-avatar-wrap');
    this.elDriverMood = document.getElementById('driver-mood');
    this.elStatusChips = document.getElementById('status-chips');

    this.elStartHighscore = document.getElementById('start-highscore');
    this.elResRank = document.getElementById('res-rank');
    this.elResScore = document.getElementById('res-score');
    this.elResHighscore = document.getElementById('res-highscore');
    this.elResStats = document.getElementById('res-stats');

    this.btnStart = document.getElementById('btn-start');
    this.btnRestart = document.getElementById('btn-restart');
    this.btnMute = document.getElementById('btn-mute');

    this.rearviewCanvas = document.getElementById('rearview-canvas');
    this.rvCtx = this.rearviewCanvas.getContext('2d');

    this.moodTimer = 0;
    this.refreshStartHighscore();
  }

  getHighscore() {
    try {
      return Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
    } catch {
      return 0;
    }
  }

  saveHighscore(score) {
    const prev = this.getHighscore();
    const isNew = score > prev;
    if (isNew) {
      try {
        localStorage.setItem(HIGHSCORE_KEY, String(Math.floor(score)));
      } catch {
        // ignore storage errors
      }
    }
    return { isNew, best: Math.max(prev, Math.floor(score)) };
  }

  refreshStartHighscore() {
    const best = this.getHighscore();
    this.elStartHighscore.textContent = `Bestwert: ${best.toLocaleString('de-DE')} Punkte`;
  }

  showStart() {
    this.refreshStartHighscore();
    this.overlayStart.classList.remove('hidden');
    this.overlayResults.classList.add('hidden');
    this.hud.classList.add('hidden');
  }

  showHud() {
    this.overlayStart.classList.add('hidden');
    this.overlayResults.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.elPopupFeed.innerHTML = '';
  }

  showCountdown(text) {
    if (!text) {
      this.elCountdown.classList.add('hidden');
      return;
    }
    this.elCountdown.textContent = text;
    this.elCountdown.classList.remove('hidden');
    // Restart animation
    this.elCountdown.style.animation = 'none';
    void this.elCountdown.offsetWidth;
    this.elCountdown.style.animation = '';
  }

  setMuteLabel(muted) {
    this.btnMute.textContent = muted ? '🔇 Stumm' : '🔊 Ton';
  }

  addPopup(text, colorClass = '', mood = '😏') {
    const el = document.createElement('div');
    el.className = `popup-item ${colorClass}`.trim();
    el.textContent = text;
    this.elPopupFeed.prepend(el);

    while (this.elPopupFeed.children.length > 4) {
      this.elPopupFeed.lastElementChild.remove();
    }

    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 1500);

    // Bounce driver portrait with happy/smug mood
    this.elDriverMood.textContent = mood;
    this.moodTimer = 1.4;
    this.elDriverWrap.classList.add('bounce');
    setTimeout(() => this.elDriverWrap.classList.remove('bounce'), 220);
  }

  setZoneBanner(text, progress = null, barClass = '') {
    if (!text) {
      this.elZoneBanner.classList.add('hidden');
      this.elZoneProgressTrack.classList.add('hidden');
      return;
    }
    this.elZoneBannerText.textContent = text;
    this.elZoneBanner.classList.remove('hidden');

    if (progress === null || progress === undefined) {
      this.elZoneProgressTrack.classList.add('hidden');
    } else {
      const pct = Math.max(0, Math.min(1, progress)) * 100;
      this.elZoneProgressTrack.classList.remove('hidden');
      this.elZoneProgressFill.style.width = `${pct.toFixed(1)}%`;
      this.elZoneProgressFill.className = `zone-progress-fill ${barClass}`.trim();
    }
  }

  update(dt, state) {
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) {
        this.elDriverMood.textContent = state.hazardActive ? '🤩' : state.trappedCount >= 3 ? '😎' : '😌';
      }
    }

    this.elScore.textContent = Math.floor(state.score).toLocaleString('de-DE');
    const multLabel = state.hazardActive
      ? `⚠️ FIEBER ×${state.effectiveMultiplier}`
      : `STAU ×${state.multiplier}`;
    this.elMultiplier.textContent = multLabel;
    this.elMultiplier.classList.toggle('hot', state.effectiveMultiplier >= 3 || state.hazardActive);

    const carWord = state.trappedCount === 1 ? 'Auto' : 'Autos';
    this.elStau.textContent =
      state.trappedCount > 0 && state.stauLengthMeters > 0
        ? `Stau: ${state.trappedCount} ${carWord} • ${state.stauLengthMeters} m`
        : `Stau: 0 Autos`;

    const secs = Math.max(0, Math.ceil(state.timeLeft));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    this.elTimer.textContent = `${mm}:${ss}`;
    this.elTimer.classList.toggle('urgent', secs <= 15);

    const spd = Math.round(state.speedKmh);
    this.elSpeed.textContent = String(spd);
    this.elSpeedBar.style.width = `${Math.min(100, (spd / 60) * 100)}%`;

    const leftLit = (state.hazardActive && state.hazardFlashOn) || (state.blinker === 'left' && state.blinkPhaseOn);
    const rightLit = (state.hazardActive && state.hazardFlashOn) || (state.blinker === 'right' && state.blinkPhaseOn);
    this.elBlinkLeft.classList.toggle('lit', leftLit);
    this.elBlinkRight.classList.toggle('lit', rightLit);
    this.elUmbrella.classList.toggle('active', state.umbrellaActive);

    // Active status chips
    const chips = [];
    if (state.hazardActive) {
      chips.push({ text: `⚠️ Warnblinker-Fieber (${Math.ceil(state.hazardFeverTimer)}s)`, cls: 'fever' });
    }
    if (state.isCenterLine) chips.push({ text: '🛣️ Mittelspur-Schleicher', cls: '' });
    if (state.isDauerblinker) chips.push({ text: '💡 Dauerblinker aktiv', cls: '' });
    if (state.inSnailZone) chips.push({ text: '🐌 Schleich-Kurve (<15 km/h)', cls: '' });
    if (state.umbrellaActive) chips.push({ text: '☂️ Regenschirm-Bremse!', cls: '' });

    this.elStatusChips.innerHTML = chips
      .map((c) => `<div class="status-chip ${c.cls}">${c.text}</div>`)
      .join('');

    this.drawRearviewMirror(state.player, state.trafficCars, state.track, state.stauLengthMeters || 0);
  }

  drawRearviewMirror(player, cars, track, stauLengthMeters = 0) {
    const ctx = this.rvCtx;
    const w = this.rearviewCanvas.width;
    const h = this.rearviewCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Road background inside rearview mirror (65m sightline so full 6-car Stau is visible!)
    const maxDist = 65;
    const topY = 18;
    const roadLeft = 30;
    const roadRight = w - 34;
    const roadW = roadRight - roadLeft;

    ctx.fillStyle = '#256029';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#334155';
    ctx.fillRect(roadLeft, 0, roadW, h);

    // Edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(roadLeft + 2, 0, 2, h);
    ctx.fillRect(roadRight - 4, 0, 2, h);

    // Dashed center line
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(roadLeft + roadW / 2, 0);
    ctx.lineTo(roadLeft + roadW / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    const mapX = (d) => roadLeft + ((d + HALF_ROAD) / (HALF_ROAD * 2)) * roadW;
    const mapY = (dist) => topY + (dist / maxDist) * (h - topY - 4);

    // Crisp distance scale ticks (20m, 40m, 60m) on the right edge
    ctx.font = '700 9px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const m of [20, 40, 60]) {
      const ty = mapY(m);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(roadLeft + 4, ty, roadW - 8, 1);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`${m}m`, roadRight + 4, ty);
    }

    // Visual Stau-length bracket bar on the left side of the mirror!
    if (stauLengthMeters > 0) {
      const yEnd = Math.min(h - 3, mapY(Math.min(stauLengthMeters, maxDist)));
      ctx.fillStyle = 'rgba(255, 212, 38, 0.92)';
      ctx.fillRect(10, topY - 2, 5, Math.max(4, yEnd - topY + 2));
      // Top & bottom bracket caps
      ctx.fillRect(8, topY - 2, 12, 2);
      ctx.fillRect(8, yEnd, 12, 2);
    }

    // Player Golf Plus icon near top edge (facing up/away, cars queue downward)
    const px = mapX(player.d);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px - 9, 4, 18, 12);
    ctx.fillStyle = '#ffd426'; // Yellow umbrella dot!
    ctx.beginPath();
    ctx.arc(px, 10, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Draw NPC cars behind the player (0m .. 65m behind)
    for (const car of cars) {
      const distBehind = track.signedDistanceS(car.s, player.s);
      if (distBehind < -4 || distBehind > maxDist) continue;

      const cx = mapX(car.d);
      const cy = mapY(Math.max(0, distBehind));

      // Flashing headlight cones when tailgating!
      if (car.isFlashing) {
        ctx.fillStyle = 'rgba(255, 240, 120, 0.55)';
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 4);
        ctx.lineTo(cx - 12, cy - 14);
        ctx.lineTo(cx + 12, cy - 14);
        ctx.lineTo(cx + 5, cy - 4);
        ctx.closePath();
        ctx.fill();
      }

      // Car rectangle (sized cleanly so 6 queued cars never visually overlap in the mirror!)
      ctx.fillStyle = `#${car.style.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(cx - 7, cy - 4.5, 14, 9);
      ctx.strokeStyle = car.isBlocked ? '#ffd426' : '#0f172a';
      ctx.lineWidth = car.isBlocked ? 2 : 1;
      ctx.strokeRect(cx - 7, cy - 4.5, 14, 9);
    }
  }

  showResults(score, stats) {
    this.hud.classList.add('hidden');
    this.overlayResults.classList.remove('hidden');

    const finalScore = Math.floor(score);
    let rank = RANKS[0].title;
    for (const r of RANKS) {
      if (finalScore >= r.min) rank = r.title;
    }

    const { isNew, best } = this.saveHighscore(finalScore);
    this.elResRank.textContent = rank;
    this.elResScore.textContent = `${finalScore.toLocaleString('de-DE')} Punkte`;
    this.elResHighscore.textContent = isNew
      ? `🎉 NEUER BESTWERT! (${best.toLocaleString('de-DE')} Punkte)`
      : `Bestwert: ${best.toLocaleString('de-DE')} Punkte`;

    const statItems = [
      ['Max. Stau hinter dir', `${stats.maxStau} Autos`],
      ['Überholer blockiert', `${stats.blocks}×`],
      ['Überholt worden', `${stats.overtaken}×`],
      ['Rote Ampeln ignoriert', `${stats.redLights}×`],
      ['Grüne Ampeln abgewartet', `${stats.greenWaits}×`],
      ['Schleich-Kurven gemeistert', `${stats.snailCorners}×`],
      ['Regenschirm-Schocks', `${stats.umbrellaShocks}×`],
      ['Knapp daneben (Gegenverkehr)', `${stats.nearMisses}×`],
      ['Pickups gesammelt', `${stats.pickups}×`],
    ];

    this.elResStats.innerHTML = statItems
      .map(
        ([k, v]) =>
          `<div class="stat-box"><div class="stat-k">${k}</div><div class="stat-v">${v}</div></div>`
      )
      .join('');
  }
}

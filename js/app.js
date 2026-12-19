(function () {
  "use strict";

  const config = window.DRAMA_CONFIG;
  if (!config || !Array.isArray(config.dramas)) {
    return;
  }

  const FADE_SECONDS = 2.0;

  const state = {
    currentDramaId: config.defaultDramaId || config.dramas[0].id,
    noticeTimerId: null
  };

  const dom = {
    dramaTabs: document.getElementById("drama-tabs"),
    dramaHeading: document.getElementById("drama-heading"),
    dramaSubtitle: document.getElementById("drama-subtitle"),
    btnResetProgress: document.getElementById("btn-reset-progress"),
    cueGrid: document.getElementById("cue-grid"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDesc: document.getElementById("empty-desc"),
    btnBackToReady: document.getElementById("btn-back-to-ready"),
    statusBar: document.getElementById("status-bar"),
    statusMain: document.getElementById("status-main"),
    statusNotice: document.getElementById("status-notice"),
    btnStopActive: document.getElementById("btn-stop-active"),
    btnInstallApp: document.getElementById("btn-install-app"),
    offlineStatus: document.getElementById("offline-status")
  };

  const cardRefs = new Map();

  const ICONS = {
    play:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.8-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14z"></path>' +
      '</svg>',
    stop:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<rect x="6" y="6" width="12" height="12" rx="2"></rect>' +
      '</svg>'
  };

  const engine = new window.SoundboardAudioEngine(function onTrackUpdate() {
    refreshAllCards();
    updateStatusBar();
  });

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "00:00";
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function getCurrentDrama() {
    return (
      config.dramas.find(function (d) {
        return d.id === state.currentDramaId;
      }) || config.dramas[0]
    );
  }

  function getActiveTrack() {
    const active = engine.getActiveTracks();
    if (active.length === 0) {
      return null;
    }
    return (
      active.find(function (t) {
        return t.state === "playing";
      }) || active[0]
    );
  }

  function showNotice(message) {
    if (state.noticeTimerId !== null) {
      clearTimeout(state.noticeTimerId);
    }
    dom.statusNotice.textContent = message;
    dom.statusNotice.hidden = false;
    state.noticeTimerId = setTimeout(function () {
      dom.statusNotice.hidden = true;
      dom.statusNotice.textContent = "";
      state.noticeTimerId = null;
    }, 4000);
  }

  function clearNotice() {
    if (state.noticeTimerId !== null) {
      clearTimeout(state.noticeTimerId);
      state.noticeTimerId = null;
    }
    dom.statusNotice.hidden = true;
    dom.statusNotice.textContent = "";
  }

  function renderDramaTabs() {
    dom.dramaTabs.innerHTML = "";
    config.dramas.forEach(function (drama) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drama-tab" + (drama.id === state.currentDramaId ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", drama.id === state.currentDramaId ? "true" : "false");

      const labelSpan = document.createElement("span");
      labelSpan.textContent = drama.label;
      btn.appendChild(labelSpan);

      const tagSpan = document.createElement("span");
      tagSpan.className = "drama-tab-tag";
      tagSpan.textContent =
        drama.status === "ready" ? drama.cues.length + " lagu" : "Menyusul";
      btn.appendChild(tagSpan);

      btn.addEventListener("click", function () {
        selectDrama(drama.id);
      });

      dom.dramaTabs.appendChild(btn);
    });
  }

  function selectDrama(dramaId) {
    if (state.currentDramaId === dramaId) {
      return;
    }

    engine.fadeOutAll(FADE_SECONDS);
    clearNotice();
    state.currentDramaId = dramaId;
    renderDramaTabs();
    renderCurrentDrama();
  }

  function renderCurrentDrama() {
    const drama = getCurrentDrama();
    dom.dramaHeading.textContent = drama.label;

    cardRefs.clear();
    dom.cueGrid.innerHTML = "";

    if (drama.status !== "ready" || !drama.cues || drama.cues.length === 0) {
      dom.cueGrid.hidden = true;
      dom.emptyState.hidden = false;
      dom.btnResetProgress.hidden = true;
      dom.dramaSubtitle.textContent = drama.subtitle;
      dom.emptyTitle.textContent = drama.label + " belum ditambahkan";
      dom.emptyDesc.textContent =
        "Daftar lagu untuk " +
        drama.label +
        " akan menyusul. Silakan buka Drama 2 yang sudah siap digunakan.";
      updateStatusBar();
      return;
    }

    dom.cueGrid.hidden = false;
    dom.emptyState.hidden = true;
    dom.btnResetProgress.hidden = false;
    dom.dramaSubtitle.textContent =
      "Tekan kartu sekali untuk memutar. Tekan lagi kartu yang sama untuk berhenti perlahan.";

    drama.cues.forEach(function (cue) {
      engine.registerCue(cue);
      const card = buildSoundCard(cue);
      dom.cueGrid.appendChild(card);
    });

    refreshAllCards();
    updateStatusBar();
  }

  function buildSoundCard(cue) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sound-card";
    btn.dataset.cueId = cue.id;

    btn.innerHTML =
      '<div class="card-top">' +
        '<div class="card-order-wrap">' +
          '<span class="card-number">' + cue.order + '</span>' +
          '<span class="card-badge"></span>' +
        '</div>' +
        '<span class="card-icon"></span>' +
      '</div>' +
      '<div class="card-body">' +
        '<h3 class="card-title"></h3>' +
        '<p class="card-action-hint"></p>' +
      '</div>' +
      '<div class="card-progress" aria-hidden="true">' +
        '<div class="card-progress-fill"></div>' +
      '</div>';

    const refs = {
      card: btn,
      badge: btn.querySelector(".card-badge"),
      icon: btn.querySelector(".card-icon"),
      title: btn.querySelector(".card-title"),
      hint: btn.querySelector(".card-action-hint"),
      progressFill: btn.querySelector(".card-progress-fill")
    };

    refs.title.textContent = cue.title;

    btn.addEventListener("click", function () {
      handleCardPress(cue.id);
    });

    cardRefs.set(cue.id, refs);
    return btn;
  }

  function handleCardPress(cueId) {
    const track = engine.getTrack(cueId);
    if (!track) {
      return;
    }

    // Jika file sempat gagal dimuat, tekan ulang akan mencoba memuat kembali
    if (track.state === "error") {
      clearNotice();
      engine.retry(cueId);
      return;
    }

    // Jika lagu ini sedang berjalan, tekan lagi langsung Fade-Out & Stop
    if (track.state === "playing") {
      clearNotice();
      engine.fadeOutAndStop(cueId, FADE_SECONDS);
      return;
    }

    // Otomatis Fade-Out lagu lain yang masih berjalan, lalu langsung putar lagu ini
    clearNotice();
    engine.fadeOutOthers(cueId, FADE_SECONDS);
    engine.play(cueId, { fadeSeconds: FADE_SECONDS, fromStart: true });
  }

  function getNextCueId(drama) {
    if (!drama || !drama.cues) {
      return null;
    }
    for (let i = 0; i < drama.cues.length; i += 1) {
      const cue = drama.cues[i];
      const track = engine.getTrack(cue.id);
      if (track && !track.playedOnce && track.state !== "playing" && track.state !== "fading-out") {
        return cue.id;
      }
    }
    return null;
  }

  function refreshAllCards() {
    const drama = getCurrentDrama();
    if (!drama || drama.status !== "ready") {
      return;
    }

    const nextCueId = getNextCueId(drama);

    drama.cues.forEach(function (cue) {
      const track = engine.getTrack(cue.id);
      const refs = cardRefs.get(cue.id);
      if (!track || !refs) {
        return;
      }

      const isPlaying = track.state === "playing";
      const isFading = track.state === "fading-out";
      const isError = track.state === "error";
      const isNext = !isPlaying && !isFading && cue.id === nextCueId;

      refs.card.classList.toggle("is-playing", isPlaying);
      refs.card.classList.toggle("is-fading", isFading);
      refs.card.classList.remove("is-locked");
      refs.card.classList.toggle("is-done", track.playedOnce);
      refs.card.classList.toggle("is-next", isNext);
      refs.card.setAttribute("aria-disabled", "false");
      refs.card.setAttribute("aria-pressed", isPlaying || isFading ? "true" : "false");

      if (isPlaying) {
        refs.badge.textContent = "Sedang Diputar";
        refs.icon.innerHTML = ICONS.stop;
        refs.hint.textContent =
          "Tekan lagi untuk Stop (" +
          formatTime(track.currentTime) +
          " / " +
          formatTime(track.duration) +
          ")";
      } else if (isFading) {
        refs.badge.textContent = "Memelankan...";
        refs.icon.innerHTML = ICONS.stop;
        refs.hint.textContent = "Suara sedang dipelankan hingga berhenti";
      } else if (isError) {
        refs.badge.textContent = "Gagal Memuat";
        refs.icon.innerHTML = ICONS.play;
        refs.hint.textContent = "Tekan untuk mencoba muat ulang file audio";
      } else if (isNext) {
        refs.badge.textContent = "Berikutnya";
        refs.icon.innerHTML = ICONS.play;
        refs.hint.textContent = "Tekan untuk Putar";
      } else if (track.playedOnce) {
        refs.badge.textContent = "Sudah Diputar";
        refs.icon.innerHTML = ICONS.play;
        refs.hint.textContent = "Tekan untuk Putar Ulang";
      } else {
        refs.badge.textContent = "Siap";
        refs.icon.innerHTML = ICONS.play;
        refs.hint.textContent = "Tekan untuk Putar";
      }

      const percent =
        track.duration > 0 ? Math.min(100, (track.currentTime / track.duration) * 100) : 0;
      refs.progressFill.style.width = (isPlaying || isFading ? percent : 0) + "%";
    });
  }

  function updateStatusBar() {
    const active = getActiveTrack();
    const isPlaying = Boolean(active);

    dom.statusBar.classList.toggle("is-playing", isPlaying);
    dom.btnStopActive.hidden = !isPlaying;

    if (!active) {
      dom.statusMain.textContent = "Siap digunakan. Tekan kartu lagu untuk memutar.";
      return;
    }

    if (active.state === "fading-out") {
      dom.statusMain.textContent =
        "Memelankan: " + active.cue.order + ". " + active.cue.title + "...";
      dom.btnStopActive.disabled = true;
      return;
    }

    dom.btnStopActive.disabled = false;
    dom.statusMain.textContent =
      "Sedang diputar: " +
      active.cue.order +
      ". " +
      active.cue.title +
      " (" +
      formatTime(active.currentTime) +
      " / " +
      formatTime(active.duration) +
      ")";
  }

  function bindGlobalControls() {
    dom.btnStopActive.addEventListener("click", function () {
      const active = getActiveTrack();
      if (active && active.state === "playing") {
        clearNotice();
        engine.fadeOutAndStop(active.id, FADE_SECONDS);
      }
    });

    dom.btnResetProgress.addEventListener("click", function () {
      engine.resetPlayedFlags();
      clearNotice();
      refreshAllCards();
    });

    dom.btnBackToReady.addEventListener("click", function () {
      const readyDrama = config.dramas.find(function (d) {
        return d.status === "ready";
      });
      if (readyDrama) {
        selectDrama(readyDrama.id);
      }
    });
  }

  function collectAllAudioUrls() {
    const urls = [];
    config.dramas.forEach(function (drama) {
      if (drama.status === "ready" && Array.isArray(drama.cues)) {
        drama.cues.forEach(function (cue) {
          const encoded = cue.file
            .split("/")
            .map(function (seg) {
              return encodeURIComponent(seg);
            })
            .join("/");
          urls.push(new URL(encoded, window.location.href).href);
        });
      }
    });
    return Array.from(new Set(urls));
  }

  function initPWA() {
    let deferredInstallPrompt = null;

    window.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (dom.btnInstallApp) {
        dom.btnInstallApp.hidden = false;
      }
    });

    window.addEventListener("appinstalled", function () {
      deferredInstallPrompt = null;
      if (dom.btnInstallApp) {
        dom.btnInstallApp.hidden = true;
      }
    });

    if (dom.btnInstallApp) {
      dom.btnInstallApp.addEventListener("click", async function () {
        if (!deferredInstallPrompt) {
          return;
        }
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        dom.btnInstallApp.hidden = true;
      });
    }

    if (
      !("serviceWorker" in navigator) ||
      (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1")
    ) {
      return;
    }

    navigator.serviceWorker.addEventListener("message", function (event) {
      const data = event.data;
      if (!data || data.type !== "AUDIO_CACHE_PROGRESS" || !dom.offlineStatus) {
        return;
      }
      if (data.done && data.cached === data.total) {
        dom.offlineStatus.textContent =
          "Semua audio (" + data.total + " file) tersimpan di perangkat. Siap digunakan offline.";
      } else if (data.done) {
        dom.offlineStatus.textContent =
          data.cached + " dari " + data.total + " audio tersimpan di perangkat.";
      } else {
        dom.offlineStatus.textContent =
          "Menyimpan audio untuk mode offline (" + data.cached + "/" + data.total + ")...";
      }
    });

    window.addEventListener("load", function () {
      navigator.serviceWorker
        .register("./sw.js")
        .then(function () {
          return navigator.serviceWorker.ready;
        })
        .then(function (registration) {
          const worker = registration.active || navigator.serviceWorker.controller;
          if (worker) {
            worker.postMessage({
              type: "CACHE_ALL_AUDIO",
              urls: collectAllAudioUrls()
            });
          }
        })
        .catch(function (err) {
          console.error("Pendaftaran Service Worker gagal:", err);
        });
    });
  }

  bindGlobalControls();
  renderDramaTabs();
  renderCurrentDrama();
  initPWA();
})();

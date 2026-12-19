/**
 * Mesin audio untuk Soundboard Drama Natal.
 * Mendukung fade-in dan fade-out halus, master volume, volume per lagu,
 * serta aman dijalankan baik lokal (file://) maupun di GitHub Pages (https://).
 */
(function (global) {
  "use strict";

  function encodeAudioPath(relativePath) {
    return relativePath
      .split("/")
      .map(function (segment) {
        return encodeURIComponent(segment);
      })
      .join("/");
  }

  class SoundboardAudioEngine {
    constructor(onTrackUpdate) {
      this.onTrackUpdate = onTrackUpdate;
      this.tracks = new Map();
      this.masterVolume = 1;
      this.audioCtx = null;
      this.useWebAudio =
        typeof global.AudioContext !== "undefined" ||
        typeof global.webkitAudioContext !== "undefined";

      // Hindari CORS error pada MediaElementAudioSource saat dibuka langsung lewat file://
      if (global.location && global.location.protocol === "file:") {
        this.useWebAudio = false;
      }
    }

    ensureAudioContext() {
      if (!this.useWebAudio) {
        return null;
      }
      if (!this.audioCtx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume().catch(function () {});
      }
      return this.audioCtx;
    }

    registerCue(cue) {
      if (this.tracks.has(cue.id)) {
        return this.tracks.get(cue.id);
      }

      const audio = new Audio();
      audio.preload = "metadata";
      audio.src = encodeAudioPath(cue.file);

      const track = {
        id: cue.id,
        cue: cue,
        audio: audio,
        gainNode: null,
        sourceNode: null,
        trackVolume: 1,
        fadeFactor: 1,
        fadeRafId: null,
        state: "loading", // loading | ready | playing | fading-out | paused | error
        errorMessage: "",
        duration: 0,
        currentTime: 0,
        playedOnce: false
      };

      audio.addEventListener("loadedmetadata", () => {
        track.duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        if (track.state === "loading" || track.state === "error") {
          track.state = "ready";
          track.errorMessage = "";
        }
        this.emit(track);
      });

      audio.addEventListener("canplay", () => {
        if (track.state === "loading" || track.state === "error") {
          track.state = "ready";
          track.errorMessage = "";
          this.emit(track);
        }
      });

      audio.addEventListener("timeupdate", () => {
        track.currentTime = audio.currentTime;
        this.emit(track);
      });

      audio.addEventListener("ended", () => {
        this.cancelFade(track);
        track.fadeFactor = 1;
        track.currentTime = 0;
        audio.currentTime = 0;
        track.state = "ready";
        track.playedOnce = true;
        this.applyVolume(track);
        this.emit(track);
      });

      audio.addEventListener("error", () => {
        this.cancelFade(track);
        track.state = "error";
        track.errorMessage =
          "File audio tidak dapat dimuat (" + cue.file + "). Pastikan file berada di folder yang sama.";
        this.emit(track);
      });

      this.tracks.set(cue.id, track);
      return track;
    }

    attachWebAudio(track) {
      if (!this.useWebAudio || track.gainNode) {
        return;
      }
      const ctx = this.ensureAudioContext();
      if (!ctx) {
        return;
      }
      try {
        track.sourceNode = ctx.createMediaElementSource(track.audio);
        track.gainNode = ctx.createGain();
        track.sourceNode.connect(track.gainNode);
        track.gainNode.connect(ctx.destination);
      } catch (_err) {
        // Fallback ke HTMLAudioElement.volume jika browser menolak koneksi node
        this.useWebAudio = false;
        track.gainNode = null;
        track.sourceNode = null;
      }
    }

    emit(track) {
      if (typeof this.onTrackUpdate === "function") {
        this.onTrackUpdate(track);
      }
    }

    applyVolume(track) {
      const target = Math.max(
        0,
        Math.min(1, this.masterVolume * track.trackVolume * track.fadeFactor)
      );
      if (track.gainNode && this.audioCtx) {
        track.gainNode.gain.setValueAtTime(target, this.audioCtx.currentTime);
        track.audio.volume = 1;
      } else {
        track.audio.volume = target;
      }
    }

    cancelFade(track) {
      if (track.fadeRafId !== null) {
        cancelAnimationFrame(track.fadeRafId);
        track.fadeRafId = null;
      }
    }

    animateFade(track, fromFactor, toFactor, durationSeconds, onDone) {
      this.cancelFade(track);

      if (!durationSeconds || durationSeconds <= 0) {
        track.fadeFactor = toFactor;
        this.applyVolume(track);
        if (typeof onDone === "function") {
          onDone();
        }
        return;
      }

      const startTime = performance.now();
      const durationMs = durationSeconds * 1000;
      track.fadeFactor = fromFactor;
      this.applyVolume(track);

      const step = (now) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        // Kurva smoothstep agar perubahan volume terasa natural di telinga
        const eased = progress * progress * (3 - 2 * progress);
        track.fadeFactor = fromFactor + (toFactor - fromFactor) * eased;
        this.applyVolume(track);

        if (progress < 1) {
          track.fadeRafId = requestAnimationFrame(step);
        } else {
          track.fadeRafId = null;
          track.fadeFactor = toFactor;
          this.applyVolume(track);
          if (typeof onDone === "function") {
            onDone();
          }
        }
      };

      track.fadeRafId = requestAnimationFrame(step);
    }

    async play(id, options) {
      const opts = options || {};
      const fadeSeconds = Number(opts.fadeSeconds) || 0;
      const fromStart = Boolean(opts.fromStart);
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }

      this.attachWebAudio(track);
      this.cancelFade(track);

      if (fromStart) {
        track.audio.currentTime = 0;
        track.currentTime = 0;
      }

      const startFactor = fadeSeconds > 0 ? 0 : 1;
      track.fadeFactor = startFactor;
      this.applyVolume(track);

      try {
        await track.audio.play();
        track.state = "playing";
        track.errorMessage = "";
        this.emit(track);

        if (fadeSeconds > 0) {
          this.animateFade(track, 0, 1, fadeSeconds);
        }
      } catch (err) {
        track.state = "error";
        track.errorMessage =
          "Audio gagal diputar. Periksa apakah file audio tersedia atau coba tekan lagi.";
        this.emit(track);
        console.error("Gagal memutar audio:", track.cue.file, err);
      }
    }

    pause(id) {
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }
      this.cancelFade(track);
      track.audio.pause();
      track.fadeFactor = 1;
      this.applyVolume(track);
      track.state = track.audio.currentTime > 0 ? "paused" : "ready";
      this.emit(track);
    }

    fadeOutAndStop(id, fadeSeconds) {
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }
      if (track.audio.paused) {
        this.stopImmediate(id);
        return;
      }

      const seconds = Number(fadeSeconds) || 0;
      if (seconds <= 0) {
        this.stopImmediate(id);
        return;
      }

      track.state = "fading-out";
      this.emit(track);

      this.animateFade(track, track.fadeFactor, 0, seconds, () => {
        track.audio.pause();
        track.audio.currentTime = 0;
        track.currentTime = 0;
        track.fadeFactor = 1;
        track.state = "ready";
        track.playedOnce = true;
        this.applyVolume(track);
        this.emit(track);
      });
    }

    stopImmediate(id) {
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }
      this.cancelFade(track);
      const wasPlaying = !track.audio.paused || track.currentTime > 0;
      track.audio.pause();
      track.audio.currentTime = 0;
      track.currentTime = 0;
      track.fadeFactor = 1;
      if (track.state !== "error") {
        track.state = "ready";
      }
      if (wasPlaying) {
        track.playedOnce = true;
      }
      this.applyVolume(track);
      this.emit(track);
    }

    fadeOutOthers(exceptId, fadeSeconds) {
      this.tracks.forEach((track, id) => {
        if (id !== exceptId && !track.audio.paused) {
          this.fadeOutAndStop(id, fadeSeconds);
        }
      });
    }

    fadeOutAll(fadeSeconds) {
      this.tracks.forEach((track, id) => {
        if (!track.audio.paused) {
          this.fadeOutAndStop(id, fadeSeconds);
        }
      });
    }

    stopAllImmediate() {
      this.tracks.forEach((track, id) => {
        if (!track.audio.paused || track.state === "paused" || track.state === "fading-out") {
          this.stopImmediate(id);
        }
      });
    }

    seek(id, seconds) {
      const track = this.tracks.get(id);
      if (!track || !Number.isFinite(seconds)) {
        return;
      }
      const clamped = Math.max(0, Math.min(track.duration || 0, seconds));
      track.audio.currentTime = clamped;
      track.currentTime = clamped;
      this.emit(track);
    }

    setMasterVolume(value) {
      this.masterVolume = Math.max(0, Math.min(1, value));
      this.tracks.forEach((track) => {
        this.applyVolume(track);
      });
    }

    setTrackVolume(id, value) {
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }
      track.trackVolume = Math.max(0, Math.min(1, value));
      this.applyVolume(track);
      this.emit(track);
    }

    retry(id) {
      const track = this.tracks.get(id);
      if (!track) {
        return;
      }
      track.state = "loading";
      track.errorMessage = "";
      track.audio.src = encodeAudioPath(track.cue.file);
      track.audio.load();
      this.emit(track);
    }

    resetPlayedFlags() {
      this.tracks.forEach((track) => {
        track.playedOnce = false;
        this.emit(track);
      });
    }

    getActiveTracks() {
      const active = [];
      this.tracks.forEach((track) => {
        if (track.state === "playing" || track.state === "fading-out") {
          active.push(track);
        }
      });
      return active;
    }

    getTrack(id) {
      return this.tracks.get(id);
    }
  }

  global.SoundboardAudioEngine = SoundboardAudioEngine;
})(window);

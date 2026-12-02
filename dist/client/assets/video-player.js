(() => {
  const faDigits = "۰۱۲۳۴۵۶۷۸۹";
  const toFa = (value) => String(value).replace(/\d/g, (digit) => faDigits[Number(digit)]);
  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "۰:۰۰";
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${toFa(minutes)}:${toFa(String(rest).padStart(2, "0"))}`;
  };

  const playIcon = '<svg class="bani-video-icon bani-video-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.8v12.4c0 .8.9 1.3 1.6.9l9.1-6.2a1 1 0 0 0 0-1.7L6.6 3c-.7-.5-1.6 0-1.6.8Z"/></svg>';
  const pauseIcon = '<svg class="bani-video-icon bani-video-pause" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 3.5h4v13h-4zm7 0h4v13h-4z"/></svg>';
  const volumeIcon = '<svg class="bani-video-icon bani-video-volume-on" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3.5v-11L6 8H3Zm9.3-.9a4 4 0 0 1 0 5.8l1.2 1.2a5.7 5.7 0 0 0 0-8.2l-1.2 1.2Z"/></svg>';
  const mutedIcon = '<svg class="bani-video-icon bani-video-volume-off" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4h3l4 3.5v-11L6 8H3Zm9.2-.7-1 1 1.7 1.7-1.7 1.7 1 1 1.7-1.7 1.7 1.7 1-1-1.7-1.7 1.7-1.7-1-1-1.7 1.7-1.7-1.7Z"/></svg>';
  const fullscreenIcon = '<svg class="bani-video-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h6v2H5v4H3V3Zm8 0h6v6h-2V5h-4V3ZM3 11h2v4h4v2H3v-6Zm12 0h2v6h-6v-2h4v-4Z"/></svg>';

  const enhance = (video) => {
    if (!(video instanceof HTMLVideoElement) || video.dataset.baniPlayer === "ready") return;
    video.dataset.baniPlayer = "ready";

    const wrapper = document.createElement("div");
    wrapper.className = "bani-video-player";
    wrapper.setAttribute("role", "group");
    wrapper.setAttribute("aria-label", video.getAttribute("aria-label") || "پخش ویدیو");
    video.parentNode.insertBefore(wrapper, video);
    wrapper.appendChild(video);

    const controls = document.createElement("div");
    controls.className = "bani-video-controls";
    controls.innerHTML = `
      <button class="bani-video-button bani-video-toggle" type="button" aria-label="پخش ویدیو">${playIcon}${pauseIcon}</button>
      <span class="bani-video-time" aria-live="off">۰:۰۰ / ۰:۰۰</span>
      <input class="bani-video-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="موقعیت پخش ویدیو">
      <button class="bani-video-button bani-video-mute" type="button" aria-label="قطع صدا">${volumeIcon}</button>
      <button class="bani-video-button bani-video-fullscreen" type="button" aria-label="نمایش تمام‌صفحه">${fullscreenIcon}</button>`;
    wrapper.appendChild(controls);

    const toggle = controls.querySelector(".bani-video-toggle");
    const time = controls.querySelector(".bani-video-time");
    const seek = controls.querySelector(".bani-video-seek");
    const mute = controls.querySelector(".bani-video-mute");
    const fullscreen = controls.querySelector(".bani-video-fullscreen");

    const sync = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const progress = duration ? Math.min(1000, Math.round((video.currentTime / duration) * 1000)) : 0;
      seek.value = String(progress);
      seek.style.setProperty("--progress", `${progress / 10}%`);
      time.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
      wrapper.classList.toggle("is-playing", !video.paused && !video.ended);
      toggle.setAttribute("aria-label", video.paused ? "پخش ویدیو" : "توقف ویدیو");
      mute.innerHTML = video.muted || video.volume === 0 ? mutedIcon : volumeIcon;
      mute.setAttribute("aria-label", video.muted || video.volume === 0 ? "وصل کردن صدا" : "قطع صدا");
    };

    const togglePlayback = () => {
      if (video.paused || video.ended) video.play().catch(() => {});
      else video.pause();
    };

    toggle.addEventListener("click", togglePlayback);
    video.addEventListener("click", togglePlayback);
    seek.addEventListener("input", () => {
      if (Number.isFinite(video.duration)) video.currentTime = (Number(seek.value) / 1000) * video.duration;
      sync();
    });
    mute.addEventListener("click", () => {
      video.muted = !video.muted;
      sync();
    });
    fullscreen.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else if (wrapper.requestFullscreen) wrapper.requestFullscreen();
      else video.webkitEnterFullscreen?.();
    });
    ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "volumechange"].forEach((event) => video.addEventListener(event, sync));
    video.controls = false;
    sync();
  };

  const enhanceAll = (root = document) => root.querySelectorAll?.("video[controls]").forEach(enhance);
  enhanceAll();
  new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches?.("video[controls]")) enhance(node);
    enhanceAll(node);
  }))).observe(document.body, { childList: true, subtree: true });
})();

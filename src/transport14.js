(action, fraction) => {
  const sources = [...document.querySelectorAll("video,audio")]
    .filter((x) => x.readyState > 0)
    .sort(
      (a, b) =>
        Number(a.paused) - Number(b.paused) || b.clientWidth - a.clientWidth,
    );
  if (action === "pip" && document.pictureInPictureElement) {
    document.exitPictureInPicture().catch(() => {});
    return "exit";
  }
  const item =
    action === "pip"
      ? sources.find(
          (x) =>
            x.tagName === "VIDEO" && x.videoWidth && !x.disablePictureInPicture,
        )
      : sources[0];
  if (!item) return "missing";
  if (action === "pip") {
    if (!document.pictureInPictureEnabled || !item.requestPictureInPicture)
      return "unsupported";
    item.requestPictureInPicture().catch(() => {});
  } else if (action === "seek") {
    if (!Number.isFinite(item.duration) || !item.duration) return "live";
    item.currentTime = item.duration * fraction;
  } else if (action === "play" || (action === "toggle" && item.paused)) {
    item.play().catch(() => {});
  } else item.pause();
  return "ok";
};

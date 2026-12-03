// Tiếng cười chọc quê (ghi âm của chủ repo) khi có người bị Kinh trong event.
const audio = new Audio('/sounds/cuoi.m4a');
audio.preload = 'auto';
let unlocked = false;

// iPhone chỉ cho phát tiếng nếu đã phát một lần ngay trong thao tác bấm.
export function unlockLaugh(): void {
  if (unlocked) return;
  audio.muted = true;
  audio
    .play()
    .then(() => {
      audio.pause();
      audio.currentTime = 0;
      unlocked = true;
    })
    .catch(() => undefined)
    .finally(() => {
      audio.muted = false;
    });
}

// Xong khi phát hết tiếng, hoặc ngay khi trình duyệt không cho phát.
export function playLaugh(): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      audio.removeEventListener('ended', done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 6000);
    audio.addEventListener('ended', done);
    audio.muted = false;
    audio.currentTime = 0;
    audio.play().catch(done);
  });
}

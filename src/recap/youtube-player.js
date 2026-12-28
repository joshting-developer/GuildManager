// 只有選擇 YouTube 配樂時才載入官方 IFrame API。
let api;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return api ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      api = null;
      reject(new Error('YouTube API unavailable'));
    };
    const timeout = setTimeout(fail, 10000);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      resolve(window.YT);
    };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.append(script);
  });
}

// 在 host 內建立看得見的官方播放器；載入完成前的操作會先記住。
export function youtubePlayer(host, videoId, { volume, onError }) {
  let player, ready = false, closed = false, playing = false, muted = false;
  function apply() {
    if (!ready || closed) return;
    muted ? player.mute() : player.unMute();
    playing ? player.playVideo() : player.pauseVideo();
  }
  function fail() {
    if (!closed) onError();
  }
  loadApi().then((YT) => {
    if (closed) return;
    const slot = document.createElement('div');
    host.replaceChildren(slot);
    player = new YT.Player(slot, {
      width: '100%',
      height: '100%',
      videoId,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: videoId, origin: location.origin },
      events: {
        onReady() {
          if (closed) return;
          ready = true;
          player.setVolume(volume);
          apply();
        },
        onError: fail,
      },
    });
  }).catch(fail);
  return {
    play() { playing = true; apply(); },
    pause() { playing = false; apply(); },
    setMuted(value) {
      muted = value;
      if (ready && !closed) muted ? player.mute() : player.unMute();
    },
    setVolume(value) {
      volume = value;
      if (ready && !closed) player.setVolume(volume);
    },
    restart() { if (ready && !closed) player.seekTo(0, true); },
    destroy() {
      closed = true;
      player?.destroy?.();
      host.replaceChildren();
    },
  };
}

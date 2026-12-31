(() => {
'use strict';
const {parts, engine: options} = window.gameInfo;
const status = document.querySelector('#message');
const bar = document.querySelector('#bar');
const splash = document.querySelector('#loading');
const canvas = document.querySelector('#canvas');
canvas.addEventListener('contextmenu', e => e.preventDefault());
const received = new Map();
const total = Object.values(parts).reduce((v, x) => v + x.bytes, 0);
const mb = value => (value / 1048576).toFixed(1);
function showProgress() {
  const n = [...received.values()].reduce((a, b) => a + b, 0);
  bar.value = n / total;
  status.textContent = n >= total ? '资源已就绪，正在布置场景…' :
    '正在加载　' + mb(n) + ' / ' + mb(total) + ' MiB';
}
async function part(name) {
  const response = await fetch(name);
  if (!response.ok) throw new Error('未能读取游戏数据 (' + response.status + ')');
  const reader = response.body.getReader(), chunks = [];
  let n = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.length;
    received.set(name,n);
    showProgress();
  }
  return new Blob(chunks);
}
window.gameFetch = async file => {
  const n = String(file).split('/').pop();
  const info = parts[n];
  if (!info) return fetch(file);
  const pack = new Blob(await Promise.all(info.files.map(part)));
  if (pack.size !== info.bytes) throw new Error('资源未完整下载，请刷新重试。');
  const body = pack.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(body, {headers:{'Content-Type': n.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});
};
async function run() {
  if (location.protocol === 'file:') throw new Error('请通过网站链接打开游戏，或使用本机预览脚本。');
  if (!window.DecompressionStream) throw new Error('请使用较新版本的 Chrome、Edge、Firefox 或 Safari。');
  if (!window.Engine) throw new Error('游戏引擎未加载，请刷新重试。');
  const unavailable = Engine.getMissingFeatures({threads:false});
  if (unavailable.length) throw new Error('需要 WebGL 2 和 WebAssembly。请启用浏览器硬件加速后再试。');
  const app = new Engine(options);
  await app.startGame({canvas, onExit: () => location.assign('../')});
  splash.hidden = true;
  canvas.focus();
  document.documentElement.dataset.running='true';
}
run().catch(e => {
  console.error(e);
  bar.hidden = true;
  status.textContent = e.message || '启动失败，请刷新重试。';
  document.documentElement.dataset.running='failed';
});
})();
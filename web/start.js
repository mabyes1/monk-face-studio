async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path + ' ' + response.status);
  return response;
}

try {
  const [config, buffer] = await Promise.all([
    load('controls.json').then(r => r.json()),
    load('head.glb.gz').then(r => r.arrayBuffer())
  ]);
  window.sessionData = {...config, raw: new Uint8Array(buffer), photoMode: true};
  await import('./atelier.js');
} catch (error) {
  document.getElementById('status').textContent = '載入失敗，請確認檔案完整並啟用 WebGL 2。' + error.message;
  console.error(error);
}

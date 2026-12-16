// Renders icon.svg into the PNG icons in public/icons:  node src/icon/render.js src/icon/icon.svg public/icons
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const svg = fs.readFileSync(process.argv[2], 'utf8');
  const out = process.argv[3];
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
  const job = [['icon-512.png',512,48],['icon-192.png',192,18],['maskable-512.png',512,0],['apple-touch-icon.png',180,0],['favicon-32.png',32,6]];
  for (const [name, s, r] of job) {
    // maskable: art scaled into the 80% safe zone over the same full-bleed sky
    const inner = svg; // boat already sits inside the maskable 80% safe circle
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${s}px;height:${s}px;border-radius:${r}px;overflow:hidden;position:relative">${inner.replace('<svg ','<svg width="100%" height="100%" ')}</div></body></html>`);
    await p.screenshot({ path: out + '/' + name, omitBackground: true });
  }
  await b.close();
})();

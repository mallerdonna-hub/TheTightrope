// Redraws the icons and share picture from public/brand.js. Needs Playwright: node tools/draw.cjs [android foreground path]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => { const { runner, track, logo } = await import('../public/brand.js'), out = path.join(__dirname, '../public/icons/'), b = await chromium.launch();
  const font = fs.readFileSync(path.join(__dirname, '../public/fonts/c800.woff2')).toString('base64');
  const sq = s => `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#C4402C"/>${track(512, 512, 372)}<g transform="translate(256 262) scale(${s}) translate(-114 -138)">${runner('happy')}</g></svg>`;
  const shot = async (html, w, h, file) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>@font-face{font-family:Bib;font-weight:800;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#C4402C}svg{display:block;width:100%}.logo b{display:inline-block;background:#FFCB3D;color:#161D3F;border-radius:.16em;padding:.04em .16em .06em;margin:0 .08em;transform:rotate(-7deg)}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: file }); await p.close() };
  await shot(sq(1.75), 192, 192, out + '192.png'); await shot(sq(1.75), 512, 512, out + '512.png'); await shot(sq(1.35), 512, 512, out + 'mask.png');
  if (process.argv[2]) await shot(sq(1.28), 432, 432, process.argv[2]);
  await shot(`<svg viewBox="0 0 1200 630" style="position:absolute">${track(1200, 630, 470)}<g transform="translate(720 60) scale(2.05)">${runner('happy')}</g></svg><div style="position:absolute;left:72px;top:110px;color:#fff;font:800 150px/1 Bib">${logo}<div style="font-size:50px;margin-top:34px;line-height:1.1">A kilometre for<br>every drink in 2027</div></div>`, 1200, 630, out + 'share.png');
  await b.close() })();

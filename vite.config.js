import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/* Counting visits and reporting errors. Both stay off until they are switched on in Vercel (README, "Visits and errors"): Vercel passes on its own settings when Web Analytics
   is on, and SENTRY_DSN is set by hand. Only then does the page load anything for them, and only then is there a privacy page and a link to it in Contact. */
const counts = (() => { try { return JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG || '{}').analytics; } catch { return null; } })();
const [, key, host, project] = /^https:\/\/(\w+)@([\w.-]+)\/(\d+)$/.exec(process.env.SENTRY_DSN || '') || [];
const watched = Boolean(counts || host), define = { __PRIVACY__: JSON.stringify(watched) };
const path = (url) => (/^(https?:\/)?\//.test(url) ? url : `/${url}`);
const watch = () => [
  // one page view for each visit: moving between the sections is not a new page
  counts && `<script>window.va=function(){(window.vaq=window.vaq||[]).push([].slice.call(arguments))};va('pageview',{route:'/',path:'/'})</script>\n    <script defer src="${path(counts.scriptSrc || '/_vercel/insights/script.js')}" data-disable-auto-track="1"${counts.viewEndpoint ? ` data-view-endpoint="${path(counts.viewEndpoint)}"` : ''}${counts.eventEndpoint ? ` data-event-endpoint="${path(counts.eventEndpoint)}"` : ''}></script>`,
  // at most five errors for each visit, in the form Sentry reads
  host && `<script>(function(url,sent){function tell(e){var err=e.reason||e.error;if(!err||sent++>4)return;var id=crypto.randomUUID().replace(/-/g,''),now=new Date().toISOString();fetch(url,{method:'POST',keepalive:true,body:[{event_id:id,sent_at:now},{type:'event'},{event_id:id,timestamp:now,platform:'javascript',level:'error',exception:{values:[{type:String(err.name||'Error'),value:String(err.message||err).slice(0,500)}]},extra:{stack:String(err.stack||'').slice(0,4000)},request:{url:location.origin+location.pathname+location.hash,headers:{'User-Agent':navigator.userAgent}}}].map(function(part){return JSON.stringify(part)}).join('\\n')}).catch(function(){})}addEventListener('error',tell);addEventListener('unhandledrejection',tell)})('https://${host}/api/${project}/envelope/?sentry_key=${key}&sentry_version=7',0)</script>`,
].filter(Boolean).join('\n    ');

/* After every build the page is drawn once here, without a browser, and its HTML goes into index.html. So the words, headings and links are there before any
   JavaScript runs, for search engines and for people on slow internet. The page also gets its content policy here: only scripts that were in it at this moment may run. */
function words() {
  let config;
  const POLICY = (scripts) => `default-src 'self'; script-src 'self' ${scripts.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none'${host ? `; connect-src 'self' https://${host}` : ''}`;
  return {
    name: 'words', apply: 'build',
    configResolved(c) { config = c; },
    async closeBundle() {
      if (config.build.ssr) return;
      const { root, base } = config, dist = resolve(root, config.build.outDir), temp = join(root, 'node_modules/.words');
      await build({ root, configFile: false, define, logLevel: 'warn', publicDir: false, plugins: [react()], build: { ssr: 'src/App.jsx', outDir: temp, emptyOutDir: true, copyPublicDir: false }, ssr: { noExternal: true, external: ['react', 'react-dom', 'three'] } });
      const [{ createElement }, { renderToString }, { default: App }] = await Promise.all([import('react'), import('react-dom/server'), import(`${pathToFileURL(join(temp, 'App.js'))}?${Date.now()}`)]);
      const html = renderToString(createElement(App)).replaceAll('"/assets/', `"${base}assets/`);
      for (const name of PAGES) {
        const file = join(dist, name); let page = readFileSync(file, 'utf8'); if (name === 'index.html') page = page.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`).replace('</title>', () => `</title>\n    ${watch()}`);
        if (name === 'privacy.html') for (const [part, on] of [['counts', counts], ['errors', host]]) page = page.replace(new RegExp(`<!-- ${part} -->([\\s\\S]*?)<!-- /${part} -->`), on ? '$1' : '');
        const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
        writeFileSync(file, page.replace(/(<meta charset="[^"]*" ?\/?>)/, `$1\n    <meta http-equiv="Content-Security-Policy" content="${POLICY(scripts)}" />`));
      }
      config.logger.info(`words in index.html: ${Math.round(html.length / 1024)} kB`);
    },
  };
}

// src/assets/root holds the icons, the sharing picture and the files for search engines: they need an address that never changes
const PAGES = ['index.html', '404.html', ...(watched ? ['privacy.html'] : [])];
export default defineConfig({ define, publicDir: 'src/assets/root', build: { rollupOptions: { input: PAGES } }, plugins: [react(), tailwindcss(), words()] });

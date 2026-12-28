/**
 * Turns copy.mjs into Postmark templates: an .html and a .txt for each email, plus preview.html,
 * which shows them all with sample details, and lib/email/templates.ts, which the site sends. Sends nothing.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMAILS as ALL, POSTAL_ADDRESS, SITE } from './copy.mjs';

const EMAILS = ALL.filter((e) => !e.shelved);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'templates');

const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
/** Headlines and the member number. Apple Mail loads it; Gmail and Outlook use the next font. */
const BRAND_FONT = `${SITE}/fonts/CircularXXWeb-Black.woff2`;
const HEAD = `'Fjorr Circular',${FONT}`;
const INK = '#0B0B0C';
const GREY = '#6B6B6E';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Postmark leaves a part out when that detail is missing. */
const when = (part, html) => (part.only ? `{{#${part.only}}}${html.replace(/\{\{(\w+)\}\}/g, (all, k) => (k === part.only ? '{{.}}' : `{{../${k}}}`))}{{/${part.only}}}` : html);

const p = (text, style) => `<p style="margin:0;${style}">${text}</p>`;
const row = (html, top) => `<tr><td style="padding:${top}px 0 0;font-family:${FONT};color:${INK};">${html}</td></tr>`;

function filmHtml(f) {
  const name = esc(f.name);
  return `<a href="${f.url}" style="color:${INK};text-decoration:none;display:block;"><img src="${f.image}" width="520" alt="${esc(f.alt ?? f.name)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:10px;"></a>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:12px 12px 0 0;font-family:${FONT};font-size:16px;line-height:1.4;color:${GREY};">${name ? `<a href="${f.url}" style="color:${INK};font-weight:600;text-decoration:none;">${name}</a><br>` : ''}${esc(f.teaser)}</td><td align="right" valign="top" style="padding:12px 0 0;font-family:${FONT};font-size:14px;line-height:1.6;color:${GREY};white-space:nowrap;">${esc(f.runtime)}</td></tr></table>`;
}

/** The line above the member number. Someone who joins after 2027 isn’t a founding member. */
function markTitle(part, wrap) {
  if (part.supporter) return wrap('{{#founding}}Founding member · {{/founding}}Supporter');
  return part.founding ? `{{#founding}}${wrap('Founding member')}{{/founding}}` : '';
}

/** A link of our own, so mail apps don't add a blue one. */
const boldAddress = (html) => html.replace(/\*\*(.+?)\*\*/g, `<a href="mailto:$1" style="color:${INK};font-weight:700;text-decoration:none;word-break:break-word;">$1</a>`);

function partHtml(part) {
  if (part.kicker) return row(p(esc(part.kicker), `font-size:14px;line-height:1.4;font-weight:600;color:${GREY};`), 36);
  if (part.h1) return row(`<h1 class="h1 head" style="margin:0;font-family:${HEAD};font-size:30px;line-height:1.15;font-weight:800;letter-spacing:-0.03em;color:${INK};">${esc(part.h1)}</h1>`, 8);
  if (part.h2) return row(`<h2 style="margin:0;font-size:19px;line-height:1.3;font-weight:700;letter-spacing:-0.02em;color:${INK};">${esc(part.h2)}</h2>`, 40);
  if (part.mark) return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#F5F5F7" style="padding:22px 24px;border-radius:14px;background:#F5F5F7;font-family:${FONT};">${markTitle(part, (t) => `<span style="font-size:16px;line-height:1.4;font-weight:700;color:${INK};">${t}</span><br>`)}<span style="font-size:14px;line-height:1.4;font-weight:500;color:${GREY};">${esc(part.mark)}</span><br><span class="head" style="font-family:${HEAD};font-size:34px;line-height:1.2;font-weight:800;letter-spacing:-0.03em;color:${INK};">${part.value}</span></td></tr></table>`, 24);
  if (part.item) return row(p(`<strong style="font-weight:600;color:${INK};">${esc(part.item)}</strong><br>${esc(part.text)}`, `font-size:16px;line-height:1.5;color:${GREY};`), 16);
  if (part.film) return row(filmHtml(part.film), 24);
  if (part.poster) return row(`<a href="${part.url}" style="color:${INK};text-decoration:none;display:block;"><img src="${part.poster}" width="520" alt="${esc(part.alt)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:10px;"></a>`, 16);
  if (part.button) return row(`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${INK}" style="border-radius:999px;background:${INK};"><a href="${part.url}" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:16px;line-height:1.2;font-weight:600;color:#FFFFFF;text-decoration:none;">${esc(part.button)}</a></td></tr></table>`, 28);
  if (part.link) return row(`<a href="${part.url}" style="font-size:17px;line-height:1.55;font-weight:600;color:${INK};text-decoration:underline;text-underline-offset:3px;">${esc(part.link)}</a>`, 16);
  if (part.small) return row(p(esc(part.small), `font-size:14px;line-height:1.55;color:${GREY};`), 20);
  return row(p(boldAddress(esc(part.p)), 'font-size:17px;line-height:1.6;'), 18);
}

/** The footer’s words before and after the fjorr.com link. */
const memberFoot = (e) => e.footer ?? ['You’re getting this because you became a member at ', '.'];

function toHtml(e) {
  const link = `color:${GREY};text-decoration:underline;`;
  const foot =
    e.kind === 'news'
      ? `You’re getting this because ${esc(e.why ?? 'you subscribed at fjorr.com.')}<br><a href="{{{ pm:unsubscribe }}}" style="${link}">Unsubscribe</a><br><br>Fjorr<br>${esc(POSTAL_ADDRESS)}`
      : `${esc(memberFoot(e)[0])}<a href="${SITE}" style="${link}">fjorr.com</a>${esc(memberFoot(e)[1])}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(e.subject)}</title>
<style>
@font-face{font-family:'Fjorr Circular';font-style:normal;font-weight:800;src:url('${BRAND_FONT}') format('woff2');mso-font-alt:'Arial'}
:root{color-scheme:light only;supported-color-schemes:light only}
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
@media (max-width:560px){.pad{padding:28px 22px 40px!important}.h1{font-size:26px!important}}
</style>
<!--[if mso]><style>.head{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(e.preview)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background:#FFFFFF;">
<tr><td align="center" class="pad" style="padding:44px 24px 56px;">
<!--[if mso]><table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;text-align:left;">
<tr><td style="padding:0 0 28px;"><a href="${SITE}" style="color:${INK};text-decoration:none;"><img src="${SITE}/brand/fjorr-email.png" width="58" alt="Fjorr" style="display:block;width:58px;height:auto;border:0;font-family:${FONT};font-size:24px;font-weight:800;color:${INK};"></a></td></tr>
${e.body.map((part) => when(part, partHtml(part))).join('\n')}
<tr><td style="padding:48px 0 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:20px 0 0;border-top:1px solid #E6E6E8;font-family:${FONT};font-size:13px;line-height:1.55;color:${GREY};">${foot}</td></tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>
`;
}

function toText(e) {
  const line = (x) => {
    if (x.mark) return `${markTitle(x, (t) => `${t}\n`)}${x.mark} ${x.value}`;
    if (x.item) return `${x.item}: ${x.text}`;
    if (x.film) return `${x.film.name ? `${x.film.name} (${x.film.runtime})\n` : ''}${x.film.teaser}${x.film.name ? '' : ` (${x.film.runtime})`}${x.film.name ? `\n${x.film.url}` : ''}`;
    if (x.poster) return x.alt;
    if (x.button || x.link) return `${x.button ?? x.link}: ${x.url}`;
    return x.kicker ?? x.h1 ?? x.h2 ?? x.small ?? x.p.replaceAll('**', '');
  };
  const foot = e.kind === 'news' ? `You’re getting this because ${e.why ?? 'you subscribed at fjorr.com.'}\nUnsubscribe: {{{ pm:unsubscribe }}}\n\nFjorr\n${POSTAL_ADDRESS}` : memberFoot(e).join('fjorr.com');
  return `${e.body.map((x) => when(x, line(x))).join('\n\n')}\n\n--\n${foot}\n`;
}

/** Fills in the sample details the way Postmark will. */
function fill(text, sample) {
  return text
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (all, k, inner) => (sample[k] ? inner.replace(/\{\{\.\}\}/g, sample[k]).replace(/\{\{\.\.\//g, '{{') : ''))
    .replace(/\{\{\{ pm:unsubscribe \}\}\}/g, '#')
    .replace(/\{\{ \.(\w+) \}\}/g, '{{$1}}')
    .replace(/\{\{(\w+)\}\}/g, (all, k) => {
      if (!(k in sample)) throw new Error(`No sample for ${k}`);
      return esc(sample[k]);
    });
}

/** The preview carries its own pictures, so it opens anywhere. The emails link to them. */
const logo = `data:image/png;base64,${readFileSync(path.join(HERE, '../public/brand/fjorr-email.png')).toString('base64')}`;
const pictures = new Map([[`${SITE}/brand/fjorr-email.png`, logo]]);
async function picture(url) {
  if (!pictures.has(url)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    pictures.set(url, `data:${res.headers.get('content-type')};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`);
  }
  return pictures.get(url);
}
const brandFont = `data:font/woff2;base64,${readFileSync(path.join(HERE, '../public/fonts/CircularXXWeb-Black.woff2')).toString('base64')}`;
async function withPictures(html) {
  html = html.replace(BRAND_FONT, brandFont);
  for (const [, url] of html.matchAll(/<img src="(https:[^"]+)"/g)) html = html.replace(`src="${url}"`, `src="${await picture(url)}"`);
  return html;
}

mkdirSync(OUT, { recursive: true });
const frames = [];
const site = {};
for (const e of EMAILS) {
  const html = toHtml(e);
  writeFileSync(path.join(OUT, `${e.id}.html`), html);
  writeFileSync(path.join(OUT, `${e.id}.txt`), toText(e));
  if (e.kind !== 'auth') site[e.id] = { stream: e.kind === 'news' ? 'broadcast' : 'outbound', subject: e.subject, html, text: toText(e) };
  const shown = await withPictures(fill(html, e.sample));
  fill(toText(e), e.sample);
  frames.push(`<section id="${e.id}"><h2>${esc(e.name)}</h2><p>${esc(e.when)}</p><dl><dt>Subject</dt><dd>${fill(esc(e.subject), e.sample)}</dd><dt>Preview line</dt><dd>${fill(esc(e.preview), e.sample)}</dd></dl><iframe title="${esc(e.name)}" srcdoc="${esc(shown)}" onload="fit(this)" scrolling="no"></iframe></section>`);
}
writeFileSync(
  path.join(HERE, '../lib/email/templates.ts'),
  `/** Made by emails/build.mjs from emails/copy.mjs. Change the words there. */\nexport const TEMPLATES = ${JSON.stringify(site, null, 2)} as const;\n`
);
writeFileSync(
  path.join(HERE, 'preview.html'),
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fjorr emails</title><style>
body{margin:0;padding:40px 20px 80px;background:#EDEDEF;color:${INK};font:15px/1.5 ${FONT}}
main{max-width:640px;margin:auto}h1{margin:0;font-size:28px;letter-spacing:-.03em}nav{display:flex;flex-wrap:wrap;gap:6px 18px;margin:14px 0 0}a{color:inherit}
section{padding-top:56px}h2{margin:0;font-size:20px;letter-spacing:-.02em}p{margin:2px 0 14px;color:${GREY}}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0 0 14px}dt{color:${GREY}}dd{margin:0;font-weight:600}
iframe{display:block;width:100%;height:700px;border:0;border-radius:12px;background:#fff}
</style><script>function fit(f){f.style.height='0';f.style.height=f.contentDocument.documentElement.scrollHeight+'px'}addEventListener('resize',()=>document.querySelectorAll('iframe').forEach(fit))</script></head><body><main><h1>Fjorr emails</h1><nav>${EMAILS.map((e) => `<a href="#${e.id}">${esc(e.name)}</a>`).join('')}</nav>${frames.join('')}</main></body></html>`
);
console.log(`${EMAILS.length} emails written`);

/**
 * Schlichte, Escape-sichere HTML-Helfer für transaktionale E-Mails (Resend multipart: `text` + `html`).
 * Inline-Styles für breite Mail-Client-Kompatibilität (Gmail, Apple Mail, Outlook, Thunderbird).
 */

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeMailHref(url: string): string {
  const cleaned = String(url || '').trim();
  if (/^https?:\/\//i.test(cleaned)) {
    return escapeHtml(cleaned);
  }
  return '#';
}

export function formatEscapedMultiline(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br>');
}

export interface MailActionButton {
  label: string;
  url: string;
  variant?: 'primary' | 'secondary' | 'danger';
}

export function renderMailButton(action: MailActionButton, accentColor = '#4f46e5'): string {
  const href = safeMailHref(action.url);
  const label = escapeHtml(action.label);
  const variant = action.variant || 'primary';

  let style =
    `display:inline-block;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600;` +
    `text-decoration:none;line-height:1.25;margin:0 8px 8px 0;`;

  if (variant === 'primary') {
    style += `background:${accentColor};color:#ffffff;border:1px solid ${accentColor};`;
  } else if (variant === 'danger') {
    style += `background:#ffffff;color:#b91c1c;border:1px solid #fecaca;`;
  } else {
    style += `background:#f8fafc;color:#0f172a;border:1px solid #cbd5e1;`;
  }

  return `<a href="${href}" style="${style}">${label}</a>`;
}

export function renderMailButtonGroup(
  heading: string,
  actions: MailActionButton[],
  accentColor = '#4f46e5',
): string {
  if (!actions.length) return '';
  const buttons = actions.map((action) => renderMailButton(action, accentColor)).join('');
  return [
    '<div style="margin:18px 0 6px;">',
    heading
      ? `<p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#475569;">${escapeHtml(heading)}</p>`
      : '',
    `<div>${buttons}</div>`,
    '</div>',
  ].join('');
}

export function renderMailParagraph(text: string, muted = false): string {
  const color = muted ? '#64748b' : '#1e293b';
  const size = muted ? '13px' : '15px';
  return `<p style="margin:0 0 14px;font-size:${size};line-height:1.55;color:${color};">${escapeHtml(text)}</p>`;
}

export function renderMailNoteBox(label: string, text: string): string {
  return [
    '<div style="margin:16px 0;padding:12px 14px;background:#f8fafc;border-left:3px solid #cbd5e1;border-radius:4px;">',
    label
      ? `<div style="font-size:12px;font-weight:600;color:#475569;margin-bottom:4px;">${escapeHtml(label)}</div>`
      : '',
    `<div style="font-size:14px;line-height:1.5;color:#1e293b;">${formatEscapedMultiline(text)}</div>`,
    '</div>',
  ].join('');
}

export function renderMailBulletList(items: string[]): string {
  if (!items.length) return '';
  const rows = items
    .map(
      (item) =>
        `<li style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#1e293b;">${escapeHtml(item)}</li>`,
    )
    .join('');
  return `<ul style="margin:0 0 14px;padding-left:20px;">${rows}</ul>`;
}

export function renderMailLayout(params: {
  brandName: string;
  accentColor?: string;
  bodyHtml: string;
  footerText: string;
  lang?: 'de' | 'en' | 'fr' | 'pl';
}): string {
  const accentColor = params.accentColor || '#4f46e5';
  const lang = params.lang || 'en';
  return [
    '<!doctype html>',
    `<html lang="${lang}">`,
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">',
    `<tr><td style="padding:16px 24px;border-bottom:1px solid #e2e8f0;border-top:3px solid ${accentColor};font-size:15px;font-weight:700;color:#0f172a;">${escapeHtml(params.brandName)}</td></tr>`,
    `<tr><td style="padding:24px 24px 14px;">${params.bodyHtml}</td></tr>`,
    `<tr><td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.45;color:#64748b;">${escapeHtml(params.footerText)}</td></tr>`,
    '</table>',
    '</td></tr></table>',
    '</body></html>',
  ].join('');
}

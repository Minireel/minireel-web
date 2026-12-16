import React from 'react';
export function CatalogNotice({text, subtext, retry}: {text: string; subtext?: string; retry?: () => void}) {
  return (
    <div role="status" className="rounded-[28px] bg-surface p-10 text-center shadow-card text-ink">
      <p className="text-sm font-semibold text-ink-strong">{text}</p>
      {subtext && <p className="mt-2 text-xs text-ink-secondary">{subtext}</p>}
      {retry && <button type="button" onClick={retry} className="btn-primary-cinema mt-5 rounded-full px-5 py-2 text-xs">重试</button>}
    </div>
  );
}

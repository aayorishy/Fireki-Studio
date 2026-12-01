import React from 'react';
import { X, Sparkles, ArrowRight } from 'lucide-react';

interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
  version: string;
  releaseDate: string;
  lines: string[];
  downloadUrl?: string;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ isOpen, onClose, version, releaseDate, lines, downloadUrl }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
            <Sparkles className="h-4 w-4 text-purple-300" />
            更新内容
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5">
          <div className="flex items-end gap-2">
            <span className="text-xl font-bold text-zinc-100">v{version}</span>
            <span className="pb-0.5 text-[10.5px] text-zinc-500">{releaseDate}</span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Fireki Studio 已更新到新版本。</p>

          <div className="mt-4 space-y-1.5">
            {lines.length === 0 ? (
              <p className="text-[11px] text-zinc-500">暂无更新内容。</p>
            ) : lines.map((line, index) => (
              <div key={index} className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-950/50 px-3 py-2 text-[11px] text-zinc-300">
                <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-purple-300" />
                <span>{line.replace(/^[-•]\s*/, '')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-950 px-4 py-3">
          {downloadUrl && (
            <button
              onClick={() => {
                const url = 'https://studio.ayko.cn/changelog';
                const api = (window as any).electronAPI;
                if (api?.openExternalUrl) api.openExternalUrl(url);
                else window.open(url, '_blank', 'noopener,noreferrer');
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
            >
              更新日志
            </button>
          )}
          <button onClick={onClose} className="rounded-lg bg-zinc-100 px-4 py-2 text-[11px] font-semibold text-zinc-900 hover:bg-white">
            知道了
          </button>
        </div>
      </div>
    </div>
  );
};

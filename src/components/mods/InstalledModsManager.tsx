import React, { useEffect, useMemo, useState } from 'react';
import { X, Search, RefreshCw, FolderOpen, Power, PowerOff, Trash2, Archive, RotateCcw, Loader2, HardDrive, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatAppError } from '../../utils/errorText';

interface InstalledRecord {
  id: string;
  title?: string;
  version?: string;
  installed?: boolean;
  enabled?: boolean;
  installedFiles?: string[];
  installPath?: string;
  stagingPath?: string;
  archivePath?: string;
  downloadedAt?: number;
  size?: number;
}

interface InstalledModsManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged?: () => void;
  availableMods?: { id: number; title: string; version: string; file_name: string; download_url: string }[];
  onUpdate?: (mod: any, record: any) => void | Promise<void>;
}

export const InstalledModsManager: React.FC<InstalledModsManagerProps> = ({ isOpen, onClose, onChanged, availableMods = [], onUpdate }) => {
  const api = (window as any).electronAPI;
  const [records, setRecords] = useState<InstalledRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    if (!api?.modsListInstalled) return;
    setLoading(true);
    setError('');
    try {
      const list = await api.modsListInstalled();
      setRecords(Array.isArray(list) ? list.filter((item: InstalledRecord) => item.installed) : []);
    } catch (e: any) {
      setError(formatAppError(e, '读取已安装模组失败'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setNotice('');
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return records;
    return records.filter((item) => String(item.title || '').toLowerCase().includes(keyword) || String(item.id).includes(keyword));
  }, [records, query]);

  const run = async (id: string, action: () => Promise<any>, success: string) => {
    setBusy(id);
    setError('');
    setNotice('');
    try {
      const result = await action();
      if (result?.success === false) throw new Error(result.error || '操作失败');
      setNotice(success);
      await refresh();
      onChanged?.();
    } catch (e: any) {
      setError(formatAppError(e, '操作失败'));
    } finally {
      setBusy('');
    }
  };

  const formatSize = (bytes?: number) => {
    const value = Number(bytes || 0);
    if (value <= 0) return '—';
    if (value >= 1024 * 1024 * 1024) return (value / 1024 / 1024 / 1024).toFixed(2) + ' GB';
    if (value >= 1024 * 1024) return (value / 1024 / 1024).toFixed(1) + ' MB';
    if (value >= 1024) return Math.round(value / 1024) + ' KB';
    return value + ' B';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 py-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-100"><HardDrive className="h-4 w-4 text-emerald-300" /> 已安装模组管理</div>
            <p className="mt-0.5 text-[9.5px] text-zinc-500">管理已安装文件、启用状态、备份和卸载。</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => void refresh()} disabled={loading} className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 px-2 text-[9.5px] text-zinc-400 hover:bg-zinc-800 disabled:opacity-50">
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> 刷新
            </button>
            <button onClick={onClose} className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"><X className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="border-b border-zinc-800 px-4 py-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 px-2.5">
            <Search className="h-3.5 w-3.5 text-zinc-600" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索已安装模组…" className="h-8 flex-1 bg-transparent text-[10.5px] text-zinc-200 outline-none placeholder:text-zinc-600" />
            <span className="text-[9px] text-zinc-600">{records.length} 个</span>
          </div>
          {error && <div className="mt-2 flex items-center gap-1.5 rounded-md border border-red-500/20 bg-red-950/20 px-2.5 py-1.5 text-[9.5px] text-red-300"><AlertTriangle className="h-3 w-3" />{error}</div>}
          {notice && <div className="mt-2 flex items-center gap-1.5 rounded-md border border-emerald-500/20 bg-emerald-950/10 px-2.5 py-1.5 text-[9.5px] text-emerald-300"><CheckCircle2 className="h-3 w-3" />{notice}</div>}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {loading && records.length === 0 ? (
            <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-zinc-600" /></div>
          ) : visible.length === 0 ? (
            <div className="py-12 text-center text-[10px] text-zinc-500">{records.length === 0 ? '还没有已安装模组' : '没有匹配的模组'}</div>
          ) : (
            <div className="space-y-2">
              {visible.map((record) => {
                const disabled = record.enabled === false;
                const files = Array.isArray(record.installedFiles) ? record.installedFiles : [];
                const folder = record.installPath || (files[0] ? files[0].replace(/[\\/][^\\/]+$/, '') : record.stagingPath || '');
                const latest = availableMods.find((m) => String(m.id) === String(record.id));
                const canUpdate = Boolean(latest && latest.version && record.version && String(latest.version) !== String(record.version));
                return (
                  <div key={record.id} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <strong className="truncate text-[11.5px] text-zinc-100">{record.title || '未命名模组'}</strong>
                          <span className={`rounded-full border px-1.5 py-0.5 text-[8px] ${disabled ? 'border-amber-500/20 text-amber-300' : 'border-emerald-500/20 text-emerald-300'}`}>{disabled ? '已停用' : '已启用'}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[8.5px] text-zinc-600">
                          <span>v{record.version || '—'}</span><span>{files.length} 个文件</span><span>{formatSize(record.size)}</span><span>ID {record.id}</span>
                        </div>
                        <div className="mt-1 truncate text-[8px] text-zinc-700" title={folder}>{folder || '未找到安装目录'}</div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {canUpdate && onUpdate && (
                          <button onClick={() => void onUpdate(latest, record)} disabled={busy === record.id} className="flex h-7 items-center gap-1 rounded-md border border-amber-500/20 px-2 text-[9px] text-amber-300 hover:bg-amber-950/20 disabled:opacity-40"><RefreshCw className="h-3 w-3" />更新 v{latest?.version}</button>
                        )}
                        <button onClick={() => void run(record.id, () => api.modsSetEnabled(record.id, disabled), disabled ? '已启用模组。' : '已停用模组。')} disabled={busy === record.id} className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 px-2 text-[9px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-40">
                          {disabled ? <Power className="h-3 w-3" /> : <PowerOff className="h-3 w-3" />}{disabled ? '启用' : '停用'}
                        </button>
                        <button onClick={() => void run(record.id, () => api.modsBackup(record.id), '备份完成。')} disabled={busy === record.id} className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 px-2 text-[9px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"><Archive className="h-3 w-3" />备份</button>
                        <button onClick={() => { if (window.confirm('恢复这个模组最近一次备份？当前文件会被覆盖。')) void run(record.id, () => api.modsRestoreBackup(record.id), '已恢复最近备份。'); }} disabled={busy === record.id} className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 px-2 text-[9px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"><RotateCcw className="h-3 w-3" />恢复</button>
                        <button onClick={() => api.modsOpenFolder?.(folder)} disabled={!folder} className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 px-2 text-[9px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"><FolderOpen className="h-3 w-3" />目录</button>
                        <button onClick={() => { if (window.confirm(`确定卸载「${record.title || record.id}」？`)) void run(record.id, () => api.modsUninstall(record.id), '已卸载模组。'); }} disabled={busy === record.id} className="flex h-7 items-center gap-1 rounded-md border border-red-500/20 px-2 text-[9px] text-red-300 hover:bg-red-950/20 disabled:opacity-40"><Trash2 className="h-3 w-3" />卸载</button>
                      </div>
                    </div>
                    {busy === record.id && <div className="mt-2 flex items-center gap-1 text-[8.5px] text-zinc-500"><Loader2 className="h-2.5 w-2.5 animate-spin" />处理中…</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

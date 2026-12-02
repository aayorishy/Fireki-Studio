import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Box, Download, FolderOpen, HardDrive, Loader2, RefreshCw,
  ShieldCheck, Upload, PackageCheck, Trash2, AlertTriangle, ExternalLink, X, Power, PowerOff, Search, Flag, Bell, Heart,
} from 'lucide-react';
import { getApiBase } from '../../config';
import { InstalledModsManager } from './InstalledModsManager';
import { formatAppError } from '../../utils/errorText';

interface ModItem {
  id: number;
  title: string;
  summary: string;
  description: string;
  category: string;
  version: string;
  author: string;
  cover: string;
  file_name: string;
  file_size: number;
  file_type: string;
  sha256?: string;
  scanned?: boolean;
  downloads: number;
  download_url: string;
  page_url: string;
}

interface QueueItem { id: number; title: string; version: string; status: 'queued' | 'downloading' | 'done' | 'error'; error?: string; }

interface CollectionItem { id: number; title: string; summary: string; cover: string; total: number; mods: ModItem[]; }

interface InstalledRecord {
  id: string;
  title: string;
  version: string;
  fileName: string;
  stagingPath: string;
  sourcePath: string;
  installPath: string;
  installed: boolean;
  enabled?: boolean;
}

interface ModsPlazaProps {
  token: string | null;
  requireAuth: (action: () => void) => void;
  onBack: () => void;
}

function formatSize(bytes: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

export const ModsPlaza: React.FC<ModsPlazaProps> = ({ token, requireAuth, onBack }) => {
  const [mods, setMods] = useState<ModItem[]>([]);
  const [installed, setInstalled] = useState<InstalledRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({ title: '', summary: '', description: '', category: '其他', version: '1.0.0', cover: '' });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<{ name: string; count: number }[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>(['其他']);
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [riskMod, setRiskMod] = useState<ModItem | null>(null);
  const [reportMod, setReportMod] = useState<ModItem | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportError, setReportError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSpeed, setUploadSpeed] = useState('');
  const [uploadXhr, setUploadXhr] = useState<XMLHttpRequest | null>(null);
  const uploadRetryRef = React.useRef<(() => void) | null>(null);
  const [config, setConfig] = useState<any>({ stagingRoot: '', fivemPath: '', fivemExists: false });
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [installedOnly, setInstalledOnly] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [queue, setQueueState] = useState<QueueItem[]>([]);
  const queueRef = React.useRef<QueueItem[]>([]);
  const queueRunningRef = React.useRef(false);
  const queuePausedRef = React.useRef(false);
  const [queuePaused, setQueuePaused] = useState(false);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [dismissedNotices, setDismissedNotices] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem('fireki-dismissed-notices') || '[]'); } catch (e) { return []; } });

  const api = (window as any).electronAPI;

  const loadConfig = useCallback(async () => {
    if (!api?.modsGetConfig) return;
    const cfg = await api.modsGetConfig();
    setConfig(cfg);
    const list = await api.modsListInstalled();
    setInstalled(Array.isArray(list) ? list : []);
  }, [api]);

  const loadMods = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category) params.set('category', category);
      params.set('sort', sort);
      params.set('page', String(page));
      const res = await fetch(getApiBase() + '/app/api/mods.php?' + params.toString(), {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.message || '加载失败');
      setMods(Array.isArray(data.mods) ? data.mods : []);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.category_options) && data.category_options.length > 0) setCategoryOptions(data.category_options);
      setTotalPages(Math.max(1, Number(data.pages || 1)));
      try {
        const favRes = await fetch(getApiBase() + '/app/api/mod-favorite.php', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        const favData = await favRes.json();
        if (favData?.ok && Array.isArray(favData.favorites)) setFavorites(new Set(favData.favorites.map(Number)));
        const notifRes = await fetch(getApiBase() + '/app/api/notifications.php', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        const notifData = await notifRes.json();
        if (notifData?.ok) {
          setNotifications(Array.isArray(notifData.notifications) ? notifData.notifications : []);
          setUnread(Number(notifData.unread || 0));
        }
        const colRes = await fetch(getApiBase() + '/app/api/collections.php', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        const colData = await colRes.json();
        if (colData?.ok && Array.isArray(colData.collections)) setCollections(colData.collections);
        const annRes = await fetch(getApiBase() + '/app/api/announcements.php', { cache: 'no-store' });
        const annData = await annRes.json();
        if (annData?.ok && Array.isArray(annData.announcements)) setAnnouncements(annData.announcements);
      } catch (e) {}
    } catch (e: any) {
      setError(formatAppError(e, '无法连接模组广场'));
    } finally {
      setLoading(false);
    }
  }, [token, query, category, sort, page]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    setPage(1);
  }, [query, category, sort]);

  useEffect(() => {
    const timer = window.setTimeout(loadMods, 250);
    return () => window.clearTimeout(timer);
  }, [loadMods, token]);

  useEffect(() => {
    if (!api?.onModsDownloadProgress) return;
    return api.onModsDownloadProgress((data: any) => {
      setProgress((prev) => ({ ...prev, [String(data.id)]: Number(data.percent || 0) }));
    });
  }, [api]);

  const installedMap = useMemo(() => {
    const map = new Map<string, InstalledRecord>();
    for (const item of installed) map.set(String(item.id), item);
    return map;
  }, [installed]);

  const chooseFiveM = async () => {
    const res = await api?.modsSelectFiveM?.();
    if (res?.success) setConfig((c: any) => ({ ...c, fivemPath: res.fivemPath, fivemExists: true }));
    else if (res?.error) setError(res.error);
  };

  const detectFiveM = async () => {
    const res = await api?.modsDetectFiveM?.();
    if (res?.success) setConfig((c: any) => ({ ...c, fivemPath: res.fivemPath, fivemExists: true }));
    else setError(res?.error || '未找到 FiveM.app');
  };

  const chooseWorkspace = async () => {
    const res = await api?.modsSelectStaging?.();
    if (res?.success) setConfig((c: any) => ({ ...c, stagingRoot: res.stagingRoot }));
  };

  const updateQueue = (updater: (items: QueueItem[]) => QueueItem[]) => {
    setQueueState((prev) => {
      const next = updater(prev);
      queueRef.current = next;
      return next;
    });
  };

  const processQueue = async () => {
    if (queueRunningRef.current || queuePausedRef.current) return;
    queueRunningRef.current = true;
    try {
      while (!queuePausedRef.current) {
        const next = queueRef.current.find((item) => item.status === 'queued');
        if (!next) break;
        updateQueue((items) => items.map((item) => item.id === next.id ? { ...item, status: 'downloading', error: '' } : item));
        try {
          if (!token) throw new Error('登录已失效，请重新登录。');
          const original = mods.find((m) => m.id === next.id);
          const res = await api?.modsDownload?.({
            id: next.id,
            title: next.title,
            version: next.version,
            fileName: original?.file_name || '',
            url: original?.download_url || `${getApiBase()}/mods/download/${next.id}`,
            token,
          });
          if (!res?.success) throw new Error(res?.error || '下载失败');
          updateQueue((items) => items.map((item) => item.id === next.id ? { ...item, status: 'done' } : item));
          const list = await api.modsListInstalled();
          setInstalled(Array.isArray(list) ? list : []);
        } catch (e: any) {
          updateQueue((items) => items.map((item) => item.id === next.id ? { ...item, status: 'error', error: formatAppError(e, '下载失败') } : item));
        }
      }
    } finally {
      queueRunningRef.current = false;
    }
  };

  const enqueueDownload = (mod: ModItem) => {
    if (!token) { requireAuth(() => {}); return; }
    if (!config.stagingRoot) { setError('请先选择模组工作目录'); return; }
    updateQueue((items) => items.some((item) => item.id === mod.id && item.status !== 'done')
      ? items
      : [...items, { id: mod.id, title: mod.title, version: mod.version, status: 'queued' }]);
    setTimeout(() => { void processQueue(); }, 0);
  };

  const toggleQueuePause = () => {
    const next = !queuePausedRef.current;
    queuePausedRef.current = next;
    setQueuePaused(next);
    if (!next) void processQueue();
  };

  const cancelQueueItem = async (item: QueueItem) => {
    if (item.status === 'downloading') {
      await api?.modsCancelDownload?.();
      updateQueue((items) => items.map((q) => q.id === item.id ? { ...q, status: 'error', error: '已取消下载。' } : q));
    } else {
      updateQueue((items) => items.filter((q) => q.id !== item.id));
    }
  };

  const retryQueueItem = (item: QueueItem) => {
    updateQueue((items) => items.map((q) => q.id === item.id ? { ...q, status: 'queued', error: '' } : q));
    setTimeout(() => { void processQueue(); }, 0);
  };

  const clearFinishedQueue = () => {
    updateQueue((items) => items.filter((q) => q.status === 'queued' || q.status === 'downloading'));
  };

  const ensureFiveMClosed = async () => {
    try {
      const res = await api?.modsIsFiveMRunning?.();
      if (res?.running) {
        setError('检测到 FiveM 正在运行，请先关闭 FiveM 再安装或更新模组。');
        return false;
      }
    } catch (e) {}
    return true;
  };

  const startDownload = async (mod: ModItem) => {
    if (!token) { requireAuth(() => {}); return; }
    if (!config.stagingRoot) { setError('请先选择模组工作目录'); return; }
    setBusyId(mod.id);
    setError('');
    setProgress((p) => ({ ...p, [String(mod.id)]: 0 }));
    try {
      const res = await api?.modsDownload?.({
        id: mod.id,
        title: mod.title,
        version: mod.version,
        fileName: mod.file_name,
        url: mod.download_url,
        token,
      });
      if (!res?.success) throw new Error(res?.error || '下载失败');
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setError(e.message || '下载失败');
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleFavorite = async (id: number) => {
    if (!token) { requireAuth(() => {}); return; }
    try {
      const res = await fetch(getApiBase() + '/app/api/mod-favorite.php', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ mod_id: String(id) }).toString(),
      });
      const data = await res.json();
      if (data?.ok) {
        setFavorites((prev) => {
          const next = new Set(prev);
          if (data.favorited) next.add(id); else next.delete(id);
          return next;
        });
      }
    } catch (e) {}
  };

  const markNotificationsRead = async () => {
    if (!token) return;
    try {
      await fetch(getApiBase() + '/app/api/notifications.php', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'action=read_all',
      });
      setUnread(0);
      setNotifications((prev: any[]) => prev.map((n) => ({ ...n, read: true })));
    } catch (e) {}
  };

  const installCollection = async (collection: CollectionItem) => {
    if (!token) { requireAuth(() => {}); return; }
    if (!(await ensureFiveMClosed())) return;
    if (!window.confirm(`一键安装合集「${collection.title}」中的 ${collection.mods.length} 个模组？`)) return;
    setBusyId('collection-' + collection.id);
    setError('');
    try {
      for (const mod of collection.mods) {
        const existing = installedMap.get(String(mod.id));
        if (existing?.installed) continue;
        if (!existing) {
          const dl = await api?.modsDownload?.({ id: mod.id, title: mod.title, version: mod.version, fileName: mod.file_name, url: mod.download_url, token });
          if (!dl?.success) throw new Error(`${mod.title}：${dl?.error || '下载失败'}`);
        }
        const inst = await api?.modsInstall?.(String(mod.id));
        if (!inst?.success) throw new Error(`${mod.title}：${inst?.error || '安装失败'}`);
      }
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
      setNotice(`合集「${collection.title}」已安装。`);
    } catch (e: any) {
      setError(e.message || '合集安装失败');
    } finally {
      setBusyId(null);
    }
  };

  const installBatch = async () => {
    if (!token) { requireAuth(() => {}); return; }
    if (!(await ensureFiveMClosed())) return;
    const targets = mods.filter((mod) => selectedIds.has(mod.id));
    if (targets.length === 0) return;
    if (!window.confirm(`确定一键安装所选的 ${targets.length} 个模组吗？`)) return;
    setBusyId('batch');
    setError('');
    setNotice('');
    try {
      for (const mod of targets) {
        const existing = installedMap.get(String(mod.id));
        if (existing?.installed) continue;
        if (!existing) {
          const dl = await api?.modsDownload?.({
            id: mod.id,
            title: mod.title,
            version: mod.version,
            fileName: mod.file_name,
            url: mod.download_url,
            token,
          });
          if (!dl?.success) throw new Error(`${mod.title}：${dl?.error || '下载失败'}`);
        }
        const inst = await api?.modsInstall?.(String(mod.id));
        if (!inst?.success) throw new Error(`${mod.title}：${inst?.error || '安装失败'}`);
      }
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
      setNotice(`已安装 ${targets.length} 个模组。`);
      setSelectedIds(new Set());
    } catch (e: any) {
      setError(e.message || '合集安装失败');
    } finally {
      setBusyId(null);
    }
  };

  const requestDownload = (mod: ModItem) => {
    if (!token) { requireAuth(() => {}); return; }
    setRiskMod(mod);
  };

  const submitReport = async () => {
    if (!reportMod || !token) return;
    if (!reportReason.trim()) { setReportError('请填写举报原因'); return; }
    setReportSending(true);
    setReportError('');
    try {
      const res = await fetch(getApiBase() + '/app/api/mod-report.php', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ mod_id: String(reportMod.id), reason: reportReason }).toString(),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.message || '举报失败');
      setReportMod(null);
      setReportReason('');
      setNotice(data.message || '举报已提交。');
    } catch (e: any) {
      setReportError(e.message || '举报失败');
    } finally {
      setReportSending(false);
    }
  };

  const updateMod = async (mod: ModItem, record: InstalledRecord) => {
    if (!(await ensureFiveMClosed())) return;
    setBusyId(mod.id);
    setError('');
    let backup: any = null;
    try {
      backup = await api?.modsBackup?.(String(record.id));
      setNotice('已备份旧版本，正在下载新版本…');
      await startDownload(mod);
      const install = await api?.modsInstall?.(String(mod.id), { force: true });
      if (!install?.success) throw new Error(install?.error || '新版本安装失败');
      const updatedList = await api.modsListInstalled();
      setInstalled(Array.isArray(updatedList) ? updatedList : []);
      setNotice(install?.conflicts?.length ? '模组已更新，冲突文件已自动重命名。' : '模组已更新并重新应用。');
    } catch (e: any) {
      if (backup?.success) {
        const restored = await api?.modsRestoreBackup?.(String(record.id));
        if (restored?.success) setError((e.message || '更新失败') + '，已自动恢复旧版本。');
        else setError((e.message || '更新失败') + '，备份恢复失败，请手动处理。');
      } else {
        setError(formatAppError(e, '更新失败'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const visibleMods = mods.filter((mod) => !installedOnly || Boolean(installedMap.get(String(mod.id))?.installed));

  const updatableMods = mods.filter((mod) => {
    const record = installedMap.get(String(mod.id));
    return Boolean(record?.installed && record.version && String(record.version) !== String(mod.version));
  });

  const updateAll = async () => {
    if (updatableMods.length === 0 || bulkUpdating) return;
    if (!window.confirm(`发现 ${updatableMods.length} 个可更新模组，是否全部更新？`)) return;
    setBulkUpdating(true);
    setError('');
    setNotice(`正在更新 ${updatableMods.length} 个模组…`);
    let done = 0;
    for (const mod of updatableMods) {
      const record = installedMap.get(String(mod.id));
      if (!record) continue;
      await updateMod(mod, record);
      done++;
    }
    setBulkUpdating(false);
    setNotice(`批量更新完成：${done} 个模组。`);
  };

  const installMod = async (id: string) => {
    if (!(await ensureFiveMClosed())) return;
    setBusyId(id);
    setError('');
    try {
      const res = await api?.modsInstall?.(id);
      if (!res?.success) throw new Error(res?.error || '安装失败');
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
      if (res.conflicts?.length) setNotice('安装完成，检测到同名文件，已自动重命名：' + res.conflicts.join('、'));
    } catch (e: any) {
      setError(formatAppError(e, '安装失败'));
    } finally {
      setBusyId(null);
    }
  };

  const uninstallMod = async (id: string) => {
    setBusyId(id);
    setError('');
    try {
      const res = await api?.modsUninstall?.(id);
      if (!res?.success) throw new Error(res?.error || '卸载失败');
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setError(formatAppError(e, '卸载失败'));
    } finally {
      setBusyId(null);
    }
  };

  const toggleMod = async (id: string, enabled: boolean) => {
    setBusyId(id);
    setError('');
    try {
      const res = await api?.modsSetEnabled?.(id, enabled);
      if (!res?.success) throw new Error(res?.error || '切换状态失败');
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setError(e.message || '切换状态失败');
    } finally {
      setBusyId(null);
    }
  };

  const openUpload = () => {
    if (!token) { requireAuth(() => {}); return; }
    setUploadOpen(true);
    setNotice('');
    setError('');
  };

  const submitUpload = async () => {
    if (!token) { requireAuth(() => {}); return; }
    if (!uploadForm.title.trim()) { setError('模组名称不能为空'); return; }
    if (!uploadFile) { setError('请选择模组文件'); return; }
    if (uploadFile.size > 500 * 1024 * 1024) { setError('文件不能超过 500 MB'); return; }

    setUploading(true);
    setError('');
    setUploadProgress(0);
    setUploadSpeed('');

    const body = new FormData();
    body.append('title', uploadForm.title);
    body.append('summary', uploadForm.summary);
    body.append('description', uploadForm.description);
    body.append('category', uploadForm.category);
    body.append('version', uploadForm.version);
    body.append('cover', uploadForm.cover);
    body.append('mod_file', uploadFile);

    const started = Date.now();
    const xhr = new XMLHttpRequest();
    setUploadXhr(xhr);
    xhr.open('POST', getApiBase() + '/app/api/mod-upload.php');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setUploadProgress(Math.round((event.loaded / event.total) * 100));
      const seconds = Math.max(1, (Date.now() - started) / 1000);
      setUploadSpeed(`${formatSize(event.loaded / seconds)}/s`);
    };
    xhr.onload = () => {
      setUploading(false);
      setUploadXhr(null);
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status < 200 || xhr.status >= 300 || !data?.ok) throw new Error(data?.message || `上传失败 HTTP ${xhr.status}`);
        setUploadOpen(false);
        setUploadFile(null);
        setNotice(data.message || '已提交审核，管理员通过后会出现在模组广场。');
        setUploadForm({ title: '', summary: '', description: '', category: '其他', version: '1.0.0', cover: '' });
      } catch (e: any) {
        setError(e.message || '上传失败');
      }
    };
    xhr.onerror = () => {
      setUploading(false);
      setUploadXhr(null);
      setError('网络错误，上传失败。可以点击重试。');
    };
    xhr.onabort = () => {
      setUploading(false);
      setUploadXhr(null);
      setUploadProgress(0);
      setUploadSpeed('');
      setNotice('已取消上传。');
    };
    uploadRetryRef.current = submitUpload;
    xhr.send(body);
  };

  const cancelUpload = () => {
    if (uploadXhr) uploadXhr.abort();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950">
      <div className="mx-auto w-full max-w-[1280px] px-5 py-6">
        <button onClick={onBack} className="mb-5 flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-200">
          <ArrowLeft className="h-3.5 w-3.5" /> 返回工具箱
        </button>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2 text-[10px] tracking-[0.16em] text-zinc-500">
              <Box className="h-3.5 w-3.5 text-purple-300" /> MOD PLAZA
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-100">模组广场</h1>
            <p className="mt-1 text-xs text-zinc-500">下载经过审核的 FiveM 模组，按需安装或卸载。上传与浏览需要 KOOK 登录。</p>
          </div>
          <div className="flex gap-2">
            <button onClick={loadMods} className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 px-3 text-[10.5px] text-zinc-400 hover:bg-zinc-900">
              <RefreshCw className="h-3 w-3" /> 刷新
            </button>
            <button onClick={() => setManagerOpen(true)} className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 px-3 text-[10.5px] text-zinc-400 hover:bg-zinc-900">
              <HardDrive className="h-3 w-3" /> 已安装管理
            </button>
            <button onClick={() => { setNotifOpen(true); if (unread > 0) markNotificationsRead(); }} className="relative flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 px-3 text-[10.5px] text-zinc-400 hover:bg-zinc-900">
              <Bell className="h-3 w-3" /> 通知
              {unread > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-purple-500 px-1 text-[8px] font-bold text-white">{unread}</span>}
            </button>
            {updatableMods.length > 0 && (
              <button onClick={updateAll} disabled={bulkUpdating} className="flex h-8 items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 text-[10.5px] text-amber-300 disabled:opacity-40">
                <RefreshCw className={`h-3 w-3 ${bulkUpdating ? 'animate-spin' : ''}`} /> 全部更新 ({updatableMods.length})
              </button>
            )}
            <button onClick={installBatch} disabled={selectedIds.size === 0 || busyId === 'batch'} className="flex h-8 items-center gap-1.5 rounded-lg border border-purple-500/25 bg-purple-500/10 px-3 text-[10.5px] text-purple-300 disabled:opacity-40">
              <PackageCheck className="h-3 w-3" /> 合集安装 {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
            </button>
            <button onClick={openUpload} className="flex h-8 items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-[10.5px] font-semibold text-zinc-900 hover:bg-white">
              <Upload className="h-3 w-3" /> 上传模组
            </button>
          </div>
        </div>

        {announcements.filter((item) => !dismissedNotices.includes(Number(item.id))).slice(0, 3).map((item) => (
          <div key={item.id} className="mt-4 flex items-start gap-2 rounded-lg border border-sky-500/20 bg-sky-500/5 px-3 py-2.5">
            <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
            <div className="min-w-0 flex-1"><strong className="text-[10.5px] text-sky-200">{item.title}</strong><p className="mt-0.5 whitespace-pre-wrap text-[9.5px] leading-relaxed text-zinc-400">{item.content}</p></div>
            <button onClick={() => { const next = [...dismissedNotices, Number(item.id)]; setDismissedNotices(next); try { localStorage.setItem('fireki-dismissed-notices', JSON.stringify(next)); } catch (e) {} }} className="text-zinc-600 hover:text-zinc-300"><X className="h-3 w-3" /></button>
          </div>
        ))}

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3">
          <Search className="h-3.5 w-3.5 text-zinc-600" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="快捷搜索模组名称、简介或分类…"
            className="h-9 flex-1 bg-transparent text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600" />
          <button onClick={() => setInstalledOnly((v) => !v)} className={`mr-1 rounded-full border px-2 py-1 text-[9px] ${installedOnly ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'}`}>
            只看已安装
          </button>
          {query && <button onClick={() => setQuery('')} className="text-zinc-600 hover:text-zinc-300"><X className="h-3 w-3" /></button>}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button onClick={() => setCategory('')} className={`rounded-full border px-2.5 py-1 text-[9.5px] ${category === '' ? 'border-zinc-600 bg-zinc-800 text-zinc-100' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'}`}>全部</button>
          {categories.map((item) => (
            <button key={item.name} onClick={() => setCategory(item.name)}
              className={`rounded-full border px-2.5 py-1 text-[9.5px] ${category === item.name ? 'border-zinc-600 bg-zinc-800 text-zinc-100' : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'}`}>
              {item.name} <span className="text-zinc-600">{item.count}</span>
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-[9px] text-zinc-600">排序</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-7 rounded-md border border-zinc-800 bg-zinc-950 px-2 text-[9.5px] text-zinc-300 outline-none">
            <option value="newest">最新上传</option>
            <option value="downloads">最多下载</option>
            <option value="updated">最近更新</option>
            <option value="size">文件大小</option>
            <option value="category">按分类</option>
          </select>
        </div>

        {token && collections.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-zinc-500"><Box className="h-3 w-3" /> 模组合集</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((collection) => (
                <div key={collection.id} className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold text-zinc-200">{collection.title}</div>
                    <div className="mt-0.5 text-[9px] text-zinc-500">{collection.total} 个模组</div>
                  </div>
                  <button onClick={() => installCollection(collection)} disabled={busyId === 'collection-' + collection.id} className="shrink-0 rounded-md border border-purple-500/25 bg-purple-500/10 px-2 py-1.5 text-[9.5px] text-purple-300 disabled:opacity-40">一键安装</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!token && (
          <div className="mt-5 flex flex-col items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-950/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-amber-300" />
              <div>
                <div className="text-xs font-semibold text-zinc-200">需要 KOOK 登录</div>
                <p className="mt-0.5 text-[10.5px] text-zinc-500">模组广场仅对登录用户开放。登录后可下载和上传模组。</p>
              </div>
            </div>
            <button onClick={() => requireAuth(() => {})} className="rounded-lg bg-amber-400 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-950">KOOK 登录</button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-300"><HardDrive className="h-3.5 w-3.5 text-sky-300" /> FiveM 模组目录</div>
            <p className="mt-1.5 break-all text-[10px] text-zinc-500">{config.fivemPath || '未选择 FiveM.app'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={detectFiveM} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-800">自动检测</button>
              <button onClick={chooseFiveM} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-800">手动选择</button>
              {config.fivemPath && <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[9px] text-emerald-300">mods 目录已就绪</span>}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-zinc-300"><FolderOpen className="h-3.5 w-3.5 text-purple-300" /> 模组工作目录</div>
            <p className="mt-1.5 break-all text-[10px] text-zinc-500">{config.stagingRoot || '未选择'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={chooseWorkspace} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-800">选择目录</button>
              <button onClick={() => api?.modsOpenFolder?.(config.stagingRoot)} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-[10px] text-zinc-300 hover:bg-zinc-800">打开目录</button>
            </div>
          </section>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-950/20 px-3 py-2 text-[10.5px] text-red-300">
            <AlertTriangle className="h-3.5 w-3.5" /> {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-950/10 px-3 py-2 text-[10.5px] text-emerald-300">
            <PackageCheck className="h-3.5 w-3.5" /> {notice}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-5 w-5 animate-spin text-zinc-600" /></div>
        ) : visibleMods.length === 0 ? (
          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-10 text-center">
            <Box className="mx-auto h-7 w-7 text-zinc-700" />
            <p className="mt-3 text-xs text-zinc-500">{installedOnly ? '还没有已安装的模组' : '暂无已审核模组'}</p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleMods.map((mod) => {
              const record = installedMap.get(String(mod.id));
              const isInstalled = Boolean(record?.installed);
              const isBusy = String(busyId) === String(mod.id);
              return (
                <div key={mod.id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
                  <div className="relative h-32 bg-zinc-900">
                    <label className="absolute left-2 top-2 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-zinc-700 bg-black/50" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selectedIds.has(mod.id)} onChange={() => toggleSelected(mod.id)} className="h-3 w-3 accent-purple-500" />
                    </label>
                    {mod.cover ? <img src={mod.cover} alt={mod.title} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Box className="h-7 w-7 text-zinc-700" /></div>}
                    <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] uppercase text-zinc-300">{mod.file_type}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-[9px] text-zinc-500">{mod.category}</span>
                      <span className="ml-auto text-[9px] text-zinc-600">v{mod.version}</span>
                    </div>
                    <div className={`mt-1 inline-flex w-fit items-center gap-1 rounded-full border px-1.5 py-0.5 text-[8.5px] ${mod.scanned ? 'border-emerald-500/20 text-emerald-400' : 'border-amber-500/20 text-amber-400'}`}>
                      <ShieldCheck className="h-2.5 w-2.5" /> {mod.scanned ? '管理员已扫描' : '未标记扫描'}
                    </div>
                    {isInstalled && (
                      <div className={`mt-1 text-[9px] ${record?.enabled === false ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {record?.enabled === false ? '已停用' : '已应用'}
                      </div>
                    )}
                    <h3 className="mt-2 truncate text-sm font-semibold text-zinc-100">{mod.title}</h3>
                    <p className="mt-1 line-clamp-2 min-h-[28px] text-[10.5px] leading-relaxed text-zinc-500">{mod.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-[9.5px] text-zinc-600">
                      <span>{mod.author}</span><span>{formatSize(mod.file_size)}</span><span>{mod.downloads} 次下载</span>
                    </div>

                    {progress[String(mod.id)] > 0 && progress[String(mod.id)] < 100 && (
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-purple-500" style={{ width: `${progress[String(mod.id)]}%` }} /></div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {isInstalled ? (
                        <>
                          <button onClick={() => toggleMod(String(record?.id || mod.id), record?.enabled === false)} disabled={isBusy}
                            className="flex flex-1 items-center justify-center gap-1 rounded-md bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                            {record?.enabled === false ? <Power className="h-3 w-3" /> : <PowerOff className="h-3 w-3" />}
                            {record?.enabled === false ? '应用' : '停用'}
                          </button>
                          <button onClick={() => uninstallMod(String(record?.id || mod.id))} disabled={isBusy} className="flex flex-1 items-center justify-center gap-1 rounded-md border border-red-500/20 px-2 py-1.5 text-[10px] text-red-300 hover:bg-red-950/20 disabled:opacity-50">
                            <Trash2 className="h-3 w-3" /> 卸载
                          </button>
                          {record?.version && record.version !== mod.version && (
                            <button onClick={() => record && updateMod(mod, record)} disabled={isBusy} className="flex w-full items-center justify-center gap-1 rounded-md border border-amber-500/20 px-2 py-1.5 text-[10px] text-amber-300 hover:bg-amber-950/10 disabled:opacity-50">
                              <RefreshCw className="h-3 w-3" /> 更新到 v{mod.version}
                            </button>
                          )}
                        </>
                      ) : record ? (
                        <button onClick={() => installMod(String(mod.id))} disabled={isBusy} className="flex flex-1 items-center justify-center gap-1 rounded-md bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                          <PackageCheck className="h-3 w-3" /> 安装到 FiveM
                        </button>
                      ) : (
                        <button onClick={() => requestDownload(mod)} disabled={isBusy || !token} className="flex flex-1 items-center justify-center gap-1 rounded-md bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                          {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} 下载
                        </button>
                      )}
                      <button onClick={() => toggleFavorite(mod.id)} className={`rounded-md border px-2 py-1.5 text-[10px] ${favorites.has(mod.id) ? 'border-rose-500/25 bg-rose-500/10 text-rose-300' : 'border-zinc-800 text-zinc-400 hover:bg-zinc-800'}`} title={favorites.has(mod.id) ? '取消收藏' : '收藏并订阅更新'}>
                        <Heart className={`h-3 w-3 ${favorites.has(mod.id) ? 'fill-current' : ''}`} />
                      </button>
                      <button onClick={() => { setReportMod(mod); setReportReason(''); setReportError(''); }} className="rounded-md border border-zinc-800 px-2 py-1.5 text-[10px] text-zinc-400 hover:bg-zinc-800" title="举报模组">
                        <Flag className="h-3 w-3" />
                      </button>
                      <button onClick={() => api?.openExternalUrl?.(getApiBase() + `/mods/${mod.id}`)} className="rounded-md border border-zinc-800 px-2 py-1.5 text-[10px] text-zinc-400 hover:bg-zinc-800" title="在网站查看">
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2 text-[10px]">
            <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-zinc-400 disabled:opacity-30">上一页</button>
            <span className="text-zinc-500">{page} / {totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="rounded-md border border-zinc-800 px-2.5 py-1.5 text-zinc-400 disabled:opacity-30">下一页</button>
          </div>
        )}
      </div>

      {queue.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[75] w-[330px] overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900/95 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-zinc-200"><Download className="h-3.5 w-3.5 text-purple-300" /> 下载队列 <span className="text-zinc-600">({queue.length})</span></div>
            <div className="flex items-center gap-1">
              <button onClick={toggleQueuePause} className="rounded border border-zinc-800 px-1.5 py-0.5 text-[8.5px] text-zinc-400 hover:bg-zinc-800">{queuePaused ? '继续' : '暂停'}</button>
              <button onClick={clearFinishedQueue} className="rounded border border-zinc-800 px-1.5 py-0.5 text-[8.5px] text-zinc-500 hover:bg-zinc-800">清理</button>
              <button onClick={() => updateQueue(() => [])} className="rounded p-0.5 text-zinc-600 hover:text-zinc-300"><X className="h-3 w-3" /></button>
            </div>
          </div>
          <div className="max-h-56 space-y-1.5 overflow-y-auto p-2">
            {queue.map((item) => (
              <div key={item.id} className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.status === 'done' ? 'bg-emerald-400' : item.status === 'error' ? 'bg-red-400' : item.status === 'downloading' ? 'animate-pulse bg-purple-400' : 'bg-zinc-600'}`} />
                  <span className="min-w-0 flex-1 truncate text-[9.5px] text-zinc-300">{item.title}</span>
                  <span className="text-[8px] text-zinc-600">{item.status === 'downloading' ? `${progress[String(item.id)] || 0}%` : item.status === 'done' ? '完成' : item.status === 'error' ? '失败' : '等待'}</span>
                  {(item.status === 'error' || item.status === 'downloading') && <button onClick={() => item.status === 'error' ? retryQueueItem(item) : cancelQueueItem(item)} className="text-[8px] text-zinc-500 hover:text-zinc-200">{item.status === 'error' ? '重试' : '取消'}</button>}
                </div>
                {item.status === 'downloading' && <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-purple-500 transition-all" style={{ width: `${progress[String(item.id)] || 0}%` }} /></div>}
                {item.error && <div className="mt-0.5 truncate text-[8px] text-red-400">{item.error}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <InstalledModsManager isOpen={managerOpen} onClose={() => setManagerOpen(false)} onChanged={loadMods} availableMods={mods} onUpdate={updateMod} />

      {notifOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => setNotifOpen(false)}>
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div><h2 className="text-sm font-semibold text-zinc-100">通知中心</h2><p className="mt-0.5 text-[9.5px] text-zinc-500">审核结果、举报处理、收藏模组更新</p></div>
              <button onClick={() => setNotifOpen(false)} className="text-zinc-500 hover:text-zinc-200"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-2">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-[10px] text-zinc-500">暂无通知</div>
              ) : notifications.map((item) => (
                <button key={item.id} onClick={() => item.link && api?.openExternalUrl?.(item.link)}
                  className={`w-full rounded-lg border p-2.5 text-left ${item.read ? 'border-zinc-800 bg-zinc-950/40' : 'border-purple-500/20 bg-purple-950/10'}`}>
                  <div className="flex items-center justify-between gap-2"><strong className={item.read ? 'text-zinc-300' : 'text-zinc-100'}>{item.title}</strong>{!item.read && <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />}</div>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{item.body}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {riskMod && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => setRiskMod(null)}>
          <div className="w-full max-w-md rounded-xl border border-amber-500/25 bg-zinc-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">下载前请确认</h2>
                <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-500">模组可能包含自定义脚本或资源文件。管理员审核与扫描标记不代表绝对安全，请只下载你信任的来源。</p>
              </div>
            </div>
            <div className="mt-4 space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-[10px] text-zinc-400">
              <div className="flex justify-between gap-3"><span>模组</span><strong className="text-right text-zinc-200">{riskMod.title}</strong></div>
              <div className="flex justify-between gap-3"><span>版本</span><span>v{riskMod.version}</span></div>
              <div className="flex justify-between gap-3"><span>扫描状态</span><span className={riskMod.scanned ? 'text-emerald-400' : 'text-amber-400'}>{riskMod.scanned ? '管理员已扫描' : '未标记扫描'}</span></div>
              {riskMod.sha256 && <div className="break-all"><span>SHA256</span><code className="mt-1 block text-[9px] text-zinc-500">{riskMod.sha256}</code></div>}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setRiskMod(null)} className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800">取消</button>
              <button onClick={() => { const target = riskMod; setRiskMod(null); enqueueDownload(target); }} className="rounded-md bg-amber-400 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-950">仍然下载</button>
            </div>
          </div>
        </div>
      )}

      {reportMod && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => !reportSending && setReportMod(null)}>
          <div className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-zinc-100">举报模组</h2>
            <p className="mt-1 text-[10.5px] text-zinc-500">举报「{reportMod.title}」，请说明具体原因。</p>
            <textarea value={reportReason} onChange={(e) => setReportReason(e.target.value)} rows={4} maxLength={500} className="mt-3 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" placeholder="文件损坏、恶意内容、侵权…" />
            {reportError && <p className="mt-2 text-[10px] text-red-300">{reportError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setReportMod(null)} disabled={reportSending} className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800 disabled:opacity-50">取消</button>
              <button onClick={submitReport} disabled={reportSending} className="rounded-md bg-zinc-100 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">{reportSending ? '提交中…' : '提交举报'}</button>
            </div>
          </div>
        </div>
      )}

      {uploadOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" onClick={() => !uploading && setUploadOpen(false)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">上传模组</h2>
                <p className="mt-1 text-[10.5px] text-zinc-500">支持 .rpf / .zip / .7z，最大 500 MB。提交后等待管理员审核。</p>
              </div>
              <button onClick={() => setUploadOpen(false)} disabled={uploading} className="text-zinc-500 hover:text-zinc-200"><X className="h-4 w-4" /></button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="text-[10px] text-zinc-400">模组名称 *</label>
                <input value={uploadForm.title} onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })} className="mt-1 h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" maxLength={120} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-zinc-400">版本号</label>
                  <input value={uploadForm.version} onChange={(e) => setUploadForm({ ...uploadForm, version: e.target.value })} className="mt-1 h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" maxLength={32} />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-400">分类</label>
                  <select value={uploadForm.category} onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })} className="mt-1 h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2 text-[11px] text-zinc-200 outline-none focus:border-zinc-600">
                    {categoryOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">一句话简介</label>
                <input value={uploadForm.summary} onChange={(e) => setUploadForm({ ...uploadForm, summary: e.target.value })} className="mt-1 h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" maxLength={255} />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">模组介绍</label>
                <textarea value={uploadForm.description} onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })} rows={4} className="mt-1 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">封面地址（可选）</label>
                <input value={uploadForm.cover} onChange={(e) => setUploadForm({ ...uploadForm, cover: e.target.value })} className="mt-1 h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-[11px] text-zinc-200 outline-none focus:border-zinc-600" placeholder="https://…" />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">模组文件 *</label>
                <input type="file" accept=".rpf,.zip,.7z" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-[10.5px] text-zinc-400 file:mr-2 file:rounded-md file:border-0 file:bg-zinc-800 file:px-2.5 file:py-1.5 file:text-[10px] file:text-zinc-200" />
                {uploadFile && <p className="mt-1 text-[9.5px] text-zinc-500">{uploadFile.name} · {formatSize(uploadFile.size)}</p>}
                {(uploading || uploadProgress > 0) && (
                  <div className="mt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-purple-500 transition-all" style={{ width: `${uploadProgress}%` }} /></div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-zinc-500"><span>{uploadProgress}%</span><span>{uploadSpeed}</span></div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { if (uploading) cancelUpload(); else setUploadOpen(false); }} className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800">{uploading ? '取消上传' : '取消'}</button>
              <button onClick={submitUpload} disabled={uploading || !uploadFile} className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />} {uploading ? `${uploadProgress}%` : (uploadProgress > 0 ? '重新上传' : '提交审核')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

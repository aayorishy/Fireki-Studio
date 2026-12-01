import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Box, Download, FolderOpen, HardDrive, Loader2, RefreshCw,
  ShieldCheck, Upload, PackageCheck, Trash2, AlertTriangle, ExternalLink, X, Power, PowerOff, Search,
} from 'lucide-react';
import { getApiBase } from '../../config';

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
  downloads: number;
  download_url: string;
  page_url: string;
}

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
  const [config, setConfig] = useState<any>({ stagingRoot: '', fivemPath: '', fivemExists: false });
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});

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
      const res = await fetch(getApiBase() + '/app/api/mods.php?' + params.toString(), {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.message || '加载失败');
      setMods(Array.isArray(data.mods) ? data.mods : []);
      if (Array.isArray(data.categories)) setCategories(data.categories);
    } catch (e: any) {
      setError(e.message || '无法连接模组广场');
    } finally {
      setLoading(false);
    }
  }, [token, query, category]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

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

  const downloadMod = async (mod: ModItem) => {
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

  const installMod = async (id: string) => {
    setBusyId(id);
    setError('');
    try {
      const res = await api?.modsInstall?.(id);
      if (!res?.success) throw new Error(res?.error || '安装失败');
      const list = await api.modsListInstalled();
      setInstalled(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setError(e.message || '安装失败');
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
      setError(e.message || '卸载失败');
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
    try {
      const body = new FormData();
      body.append('title', uploadForm.title);
      body.append('summary', uploadForm.summary);
      body.append('description', uploadForm.description);
      body.append('category', uploadForm.category);
      body.append('version', uploadForm.version);
      body.append('cover', uploadForm.cover);
      body.append('mod_file', uploadFile);

      const res = await fetch(getApiBase() + '/app/api/mod-upload.php', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.message || '上传失败');
      setUploadOpen(false);
      setUploadFile(null);
      setNotice(data.message || '已提交审核，管理员通过后会出现在模组广场。');
      setUploadForm({ title: '', summary: '', description: '', category: '其他', version: '1.0.0', cover: '' });
    } catch (e: any) {
      setError(e.message || '上传失败');
    } finally {
      setUploading(false);
    }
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
            <button onClick={openUpload} className="flex h-8 items-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-[10.5px] font-semibold text-zinc-900 hover:bg-white">
              <Upload className="h-3 w-3" /> 上传模组
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3">
          <Search className="h-3.5 w-3.5 text-zinc-600" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="快捷搜索模组名称、简介或分类…"
            className="h-9 flex-1 bg-transparent text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600" />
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
        ) : mods.length === 0 ? (
          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-10 text-center">
            <Box className="mx-auto h-7 w-7 text-zinc-700" />
            <p className="mt-3 text-xs text-zinc-500">暂无已审核模组</p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mods.map((mod) => {
              const record = installedMap.get(String(mod.id));
              const isInstalled = Boolean(record?.installed);
              const isBusy = String(busyId) === String(mod.id);
              return (
                <div key={mod.id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
                  <div className="relative h-32 bg-zinc-900">
                    {mod.cover ? <img src={mod.cover} alt={mod.title} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Box className="h-7 w-7 text-zinc-700" /></div>}
                    <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] uppercase text-zinc-300">{mod.file_type}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-zinc-800 px-2 py-0.5 text-[9px] text-zinc-500">{mod.category}</span>
                      <span className="ml-auto text-[9px] text-zinc-600">v{mod.version}</span>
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
                        </>
                      ) : record ? (
                        <button onClick={() => installMod(String(mod.id))} disabled={isBusy} className="flex flex-1 items-center justify-center gap-1 rounded-md bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                          <PackageCheck className="h-3 w-3" /> 安装到 FiveM
                        </button>
                      ) : (
                        <button onClick={() => downloadMod(mod)} disabled={isBusy || !token} className="flex flex-1 items-center justify-center gap-1 rounded-md bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                          {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} 下载
                        </button>
                      )}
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
      </div>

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
                    {['车辆', '地图', '脚本', 'UI', '音效', '角色', '其他'].map((item) => <option key={item} value={item}>{item}</option>)}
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
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setUploadOpen(false)} disabled={uploading} className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800 disabled:opacity-50">取消</button>
              <button onClick={submitUpload} disabled={uploading || !uploadFile} className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />} 提交审核
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

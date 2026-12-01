import React, { useEffect, useState } from 'react';
import {
  Terminal, Camera, Radio, MessageSquare, GitMerge, Download,
  BarChart3, HardDrive, ArrowRight, Lock, ExternalLink, Users,
  CircleDot, Sparkles, FolderArchive, Box,
} from 'lucide-react';
import logoText from '../../assets/fireki-logo.png';

const KOOK_WIDGET_URL = 'https://kookapp.cn/api/guilds/4341025054187341/widget.json';
const KOOK_INVITE_URL = 'https://kook.vip/KX4cQx';

interface Guild {
  name: string;
  icon: string;
  online: number;
  members: number;
}

interface ToolboxHomeProps {
  isAuthenticated: boolean;
  version: string;
  totalLogs: number;
  totalCharacters: number;
  onOpenLogs: () => void;
  onOpenSS: () => void;
  onOpenRadio: () => void;
  onOpenPhone: () => void;
  onOpenMerger: () => void;
  onOpenExport: () => void;
  onOpenStats: () => void;
  onOpenBackup: () => void;
  onOpenMods: () => void;
}

export const ToolboxHome: React.FC<ToolboxHomeProps> = ({
  isAuthenticated, version, totalLogs, totalCharacters, onOpenLogs, onOpenSS,
  onOpenRadio, onOpenPhone, onOpenMerger, onOpenExport, onOpenStats, onOpenBackup, onOpenMods,
}) => {
  const [guild, setGuild] = useState<Guild | null>(null);

  useEffect(() => {
    let active = true;
    fetch(KOOK_WIDGET_URL)
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data || !data.name) return;
        let members = 0;
        if (Array.isArray(data.channels)) {
          for (const channel of data.channels) {
            const match = String(channel?.name || '').match(/([0-9]{1,7})/);
            if (match) { members = Number(match[1]); break; }
          }
        }
        setGuild({
          name: String(data.name),
          icon: String(data.icon || ''),
          online: Number(data.online_count || 0),
          members,
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const chatFeatures = [
    { title: '无线电', icon: Radio, onClick: onOpenRadio, color: 'text-emerald-300' },
    { title: '短信与来电', icon: MessageSquare, onClick: onOpenPhone, color: 'text-amber-300' },
    { title: '合并日志', icon: GitMerge, onClick: onOpenMerger, color: 'text-cyan-300' },
    { title: '快速导出', icon: Download, onClick: onOpenExport, color: 'text-blue-300' },
    { title: '统计', icon: BarChart3, onClick: onOpenStats, color: 'text-pink-300' },
    { title: '自动备份', icon: HardDrive, onClick: onOpenBackup, color: 'text-orange-300' },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950">
      <div className="mx-auto w-full max-w-[1440px] px-[clamp(1rem,3vw,2.5rem)] py-7 lg:py-9">
        <section className="mb-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-[10.5px] text-zinc-400">
            <Sparkles className="h-3 w-3 text-purple-300" />
            Fireki STUDIO · 集成工具箱
          </div>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-5">
                <img src={logoText} alt="Fireki Studio" className="h-[clamp(2rem,2.4vw,2.75rem)] w-auto object-contain" />
              </div>
              <h1 className="max-w-3xl text-[clamp(1.7rem,2.4vw,2.5rem)] font-bold leading-tight tracking-tight text-zinc-100">
                一个入口，打开所有<br className="hidden lg:block" />角色扮演工具。
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-500">
                Fireki Studio 专为文字角色扮演社区打造的原生、高性能 FiveM 资源套件。负责聊天记录、截图制作和应急无线电工作流——不依赖外部程序，且帧时间开销极低。
              </p>
            </div>
            <button onClick={onOpenLogs} className="flex h-10 w-fit items-center gap-2 rounded-lg bg-zinc-100 px-4 text-xs font-semibold text-zinc-900 hover:bg-white">
              <Terminal className="h-4 w-4" /> 聊天日志解析器
            </button>
          </div>

          <div className="mt-6 flex flex-wrap gap-4 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1.5"><CircleDot className="h-3 w-3 text-emerald-400" /> 本地运行</span>
            <span className="flex items-center gap-1.5"><Terminal className="h-3 w-3 text-sky-400" /> {totalLogs.toLocaleString()} 条日志</span>
            <span className="flex items-center gap-1.5"><Users className="h-3 w-3 text-purple-400" /> {totalCharacters} 位玩家</span>
            <span>v{version}</span>
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-200">工具箱</h2>
            <span className="text-[10.5px] text-zinc-600">三个核心工具</span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {/* 聊天记录：包含全部子功能 */}
            <div className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-300">
                  <Terminal className="h-5 w-5" />
                </span>
                <span className="rounded-md border border-zinc-800 px-1.5 py-0.5 text-[9.5px] text-zinc-500">{totalLogs} 条</span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-zinc-100">聊天记录</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500">
                实时捕获、筛选、搜索与导出 FiveM 聊天日志。无线电、短信、合并、统计和备份都在这里。
              </p>

              <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {chatFeatures.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <button
                      key={feature.title}
                      type="button"
                      onClick={feature.onClick}
                      className="flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/40 px-2.5 py-2 text-left text-[10.5px] text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-200"
                    >
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${feature.color}`} />
                      <span>{feature.title}</span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={onOpenLogs}
                className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 text-[11px] font-semibold text-zinc-900 transition hover:bg-white"
              >
                打开聊天日志解析器 <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 截图工坊：独立工具 */}
            <button
              type="button"
              onClick={onOpenSS}
              className="group flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 text-left transition hover:border-zinc-700 hover:bg-zinc-900"
            >
              <div className="flex w-full items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-500/20 bg-purple-500/10 text-purple-300">
                  <Camera className="h-5 w-5" />
                </span>
                <div className="flex items-center gap-1.5">
                  {!isAuthenticated && <Lock className="h-3 w-3 text-amber-400" />}
                  <span className="rounded-md border border-zinc-800 px-1.5 py-0.5 text-[9.5px] text-zinc-500">
                    {isAuthenticated ? '独立工具' : 'KOOK 登录'}
                  </span>
                </div>
              </div>
              <h3 className="mt-3 text-base font-semibold text-zinc-100">截图工坊</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500">
                透明聊天框、场景拆分、黑底抠图、手机样机与打码。将聊天记录排成可直接发布的角色扮演截图。
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {['透明聊天框', '场景排版', '黑底抠图', '手机样机', '打码'].map((tag) => (
                  <span key={tag} className="rounded-full border border-zinc-800 px-2 py-1 text-[9.5px] text-zinc-500">{tag}</span>
                ))}
              </div>

              <div className="mt-auto flex items-center gap-1.5 pt-4 text-[11px] font-semibold text-zinc-300">
                打开截图工坊 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </div>
            </button>
          </div>
        </section>

        <section className="mt-3">
          <button
            type="button"
            onClick={onOpenMods}
            className="group flex w-full flex-col items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 text-left transition hover:border-zinc-700 hover:bg-zinc-900 sm:flex-row sm:items-center"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-500/20 bg-purple-500/10 text-purple-300">
              <Box className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold text-zinc-100">模组广场</span>
                <span className="rounded-md border border-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-500">KOOK 登录</span>
              </span>
              <span className="mt-1 block text-[11.5px] leading-relaxed text-zinc-500">
                浏览玩家上传的 FiveM 模组，下载到独立工作目录，按需安装到 FiveM.app 或卸载。
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
              打开模组广场 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
            </span>
          </button>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr]">
          <a href={KOOK_INVITE_URL} target="_blank" rel="noopener"
            className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 transition hover:border-zinc-700 hover:bg-zinc-900">
            {guild?.icon ? (
              <img src={guild.icon} alt={guild.name} className="h-12 w-12 rounded-xl border border-zinc-800 object-cover" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-lg">💬</span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                KOOK 服务器
                {guild && <span className="flex items-center gap-1 text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{guild.online} 在线</span>}
              </div>
              <div className="mt-0.5 truncate text-sm font-semibold text-zinc-100">{guild?.name || 'Fireki Studio 交流服'}</div>
              <div className="mt-0.5 text-[11px] text-zinc-500">
                {guild?.members ? `${guild.members} 位成员 · ` : ''}点击加入服务器
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-zinc-600" />
          </a>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-600">
              <FolderArchive className="h-3 w-3" /> Credits
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
              原作者 Altay<br />
              二创作者 ayorishy<br />
              基于 GTAW Log Studio（MIT License）
            </p>
            <p className="mt-2 text-[10.5px] text-zinc-600">Fireki Studio v{version} · 个人独立工具箱</p>
          </div>
        </section>
      </div>
    </div>
  );
};

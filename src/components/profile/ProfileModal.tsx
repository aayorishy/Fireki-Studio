import React, { useEffect, useState } from 'react';
import { X, UserRound, Settings, HardDrive, LogOut, BarChart3, Users, Terminal, MessageSquare, Pencil, Check } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { getApiBase } from '../../config';
import { db } from '../../db';
import { normalizeSpeakerName } from '../../core/parser';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenBackup: () => void;
}

interface ProfileStats {
  lines: number;
  words: number;
  sessions: number;
  players: number;
  top: { name: string; count: number }[];
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, onOpenSettings, onOpenBackup }) => {
  const { user, token, logout, updateProfile } = useAuth();
  const [identify, setIdentify] = useState('');
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [bioInput, setBioInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<ProfileStats>({ lines: 0, words: 0, sessions: 0, players: 0, top: [] });

  useEffect(() => {
    if (!isOpen || !user) return;
    let active = true;

    setNameInput(user.display_name || user?.nickname || user.username || '');
    setBioInput(user.bio || '');

    if (user.identify_num) {
      setIdentify(user.identify_num);
    } else if (token) {
      fetch(getApiBase() + '/app/auth/profile.php', { headers: { Authorization: 'Bearer ' + token } })
        .then((response) => response.json())
        .then((data) => {
          if (active && data && data.ok && data.identify_num) setIdentify(String(data.identify_num));
        })
        .catch(() => {});
    }

    db.logs.toArray().then(async (lines) => {
      if (!active) return;
      const speakers = new Map<string, number>();
      let words = 0;
      lines.forEach((line) => {
        words += (line.content || '').split(/\s+/).filter(Boolean).length;
        const speaker = normalizeSpeakerName(line.speaker || '');
        if (speaker) speakers.set(speaker, (speakers.get(speaker) || 0) + 1);
      });
      const sessions = await db.sessions.count();
      const top = Array.from(speakers.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, count]) => ({ name, count }));
      if (!active) return;
      setStats({ lines: lines.length, words, sessions, players: speakers.size, top });
    }).catch(() => {});

    return () => { active = false; };
  }, [isOpen, user, token]);

  const saveProfile = async () => {
    if (!token || saving) return;
    setSaving(true);
    try {
      const response = await fetch(getApiBase() + '/app/auth/profile.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({ display_name: nameInput.trim(), bio: bioInput.trim() }),
      });
      const data = await response.json();
      if (data && data.ok) {
        updateProfile({
          display_name: data.display_name || '',
          nickname: data.nickname || nameInput.trim() || user?.nickname,
          bio: data.bio || '',
        });
        setEditing(false);
      }
    } catch (e) {
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !user) return null;

  const name = user?.nickname || user.username || 'KOOK';
  const number = identify || user.identify_num || user.id;
  const label = name + '#' + number;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
            <UserRound className="h-4 w-4 text-sky-400" />
            个人中心
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-5">
          <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-sky-600 text-lg font-bold text-white">
              {name.charAt(0).toUpperCase()}
              {user.avatar && (
                <img src={user.avatar} alt={name} referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <div className="truncate text-base font-semibold text-zinc-100">{label}</div>
                <button onClick={() => setEditing((v) => !v)} className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200" title="编辑资料">
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">@{user.username || name} · KOOK 账号</div>
              <div className="mt-1 text-[10px] text-zinc-600">KOOK ID：{user.id}</div>
              {user.bio && <div className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-400">{user.bio}</div>}
            </div>
          </div>

          {editing && (
            <div className="mt-3 space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <label className="block text-[10px] text-zinc-500">昵称</label>
              <input value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={64}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-sky-500"
                placeholder="输入昵称" />
              <label className="block text-[10px] text-zinc-500">简介</label>
              <textarea value={bioInput} onChange={(e) => setBioInput(e.target.value)} maxLength={300} rows={3}
                className="w-full resize-none rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-sky-500"
                placeholder="介绍一下自己…" />
              <div className="flex justify-end gap-2">
                <button onClick={() => setEditing(false)} className="rounded-md px-3 py-1.5 text-[10.5px] text-zinc-400 hover:bg-zinc-800">取消</button>
                <button onClick={saveProfile} disabled={saving}
                  className="flex items-center gap-1 rounded-md bg-zinc-100 px-3 py-1.5 text-[10.5px] font-semibold text-zinc-900 hover:bg-white disabled:opacity-50">
                  <Check className="h-3 w-3" /> {saving ? '保存中…' : '保存资料'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
            <BarChart3 className="h-3.5 w-3.5 text-purple-300" /> 本地聊天统计
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: '总行数', value: stats.lines, icon: Terminal },
              { label: '总词数', value: stats.words, icon: MessageSquare },
              { label: '会话数', value: stats.sessions, icon: BarChart3 },
              { label: '活跃玩家', value: stats.players, icon: Users },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                  <div className="flex items-center gap-1 text-[9.5px] text-zinc-500"><Icon className="h-3 w-3" />{item.label}</div>
                  <div className="mt-1 font-mono text-lg font-bold text-zinc-100">{item.value.toLocaleString()}</div>
                </div>
              );
            })}
          </div>

          {stats.top.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-[10px] font-semibold text-zinc-500">最活跃玩家</div>
              <div className="grid grid-cols-2 gap-1.5">
                {stats.top.map((player, index) => (
                  <div key={player.name} className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950/60 px-2.5 py-1.5 text-[10.5px]">
                    <span className="truncate text-zinc-300">{index + 1}. {player.name}</span>
                    <span className="ml-2 shrink-0 font-mono text-zinc-500">{player.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button onClick={() => { onClose(); onOpenSettings(); }}
              className="flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700">
              <Settings className="h-3.5 w-3.5" /> 程序设置
            </button>
            <button onClick={() => { onClose(); onOpenBackup(); }}
              className="flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700">
              <HardDrive className="h-3.5 w-3.5" /> 自动备份
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950 px-4 py-2.5">
          <span className="text-[10px] text-zinc-600">Fireki Studio · 本地数据</span>
          <button onClick={() => { onClose(); logout(); }}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10.5px] text-red-300 hover:bg-red-950/40">
            <LogOut className="h-3.5 w-3.5" /> 退出登录
          </button>
        </div>
      </div>
    </div>
  );
};

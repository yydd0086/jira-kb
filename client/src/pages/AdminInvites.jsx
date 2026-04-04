import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';

export default function AdminInvites() {
  const { token, user } = useStore();
  const navigate = useNavigate();
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'member', expiresInDays: 7 });
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState('');

  const api = (url, options = {}) => fetch(url, {
    ...options,
    headers: { ...options.headers, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  }).then(r => r.json());

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/');
      return;
    }
    fetchInvites();
  }, []);

  const fetchInvites = async () => {
    setLoading(true);
    const data = await api('/api/invites');
    setInvites(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    const res = await api('/api/invites', {
      method: 'POST',
      body: JSON.stringify(form)
    });
    if (res.code) {
      setInvites([res, ...invites]);
      setShowCreate(false);
      setForm({ email: '', role: 'member', expiresInDays: 7 });
      setMsg('邀请码已生成！');
    } else {
      setMsg(res.error || '生成失败');
    }
    setCreating(false);
  };

  const handleDelete = async (id) => {
    if (!confirm('删除此邀请码？')) return;
    const res = await api('/api/invites/' + id, { method: 'DELETE' });
    if (res.success) {
      setInvites(invites.filter(i => i.id !== id));
      setMsg('已删除');
    } else {
      setMsg(res.error || '删除失败');
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(''), 2000);
  };

  const isExpired = (expiresAt) => new Date(expiresAt) < new Date();
  const isUsed = (invite) => invite.used;

  const statusBadge = (invite) => {
    if (isUsed(invite)) return <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">已使用</span>;
    if (isExpired(invite.expires_at)) return <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-600">已过期</span>;
    return <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700">有效</span>;
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">🔑 邀请码管理</h1>
          <p className="text-sm text-gray-500 mt-1">生成和管理邀请码</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark text-sm font-medium flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          生成邀请码
        </button>
      </div>

      {msg && (
        <div className="mb-4 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg text-sm flex items-center justify-between">
          {msg}
          <button onClick={() => setMsg('')} className="underline">关闭</button>
        </div>
      )}

      {showCreate && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">生成新邀请码</h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">邮箱（可选）</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="指定邮箱，不填则任何邮箱可用"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">用户角色</label>
                <select
                  value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="member">成员 (Member)</option>
                  <option value="admin">管理员 (Admin)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">有效期</label>
              <select
                value={form.expiresInDays}
                onChange={e => setForm({ ...form, expiresInDays: parseInt(e.target.value) })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value={1}>1 天</option>
                <option value={7}>7 天</option>
                <option value={14}>14 天</option>
                <option value={30}>30 天</option>
              </select>
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                取消
              </button>
              <button type="submit" disabled={creating} className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark disabled:opacity-50">
                {creating ? '生成中...' : '生成邀请码'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">邀请码</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">状态</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">角色</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">邮箱</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">有效期至</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">创建时间</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {invites.map(invite => (
              <tr key={invite.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono font-semibold">{invite.code}</code>
                    <button onClick={() => copyCode(invite.code)} className="text-xs text-primary hover:underline">
                      {copied === invite.code ? '已复制!' : '复制'}
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">{statusBadge(invite)}</td>
                <td className="px-4 py-3 text-gray-700">{invite.role === 'admin' ? '管理员' : '成员'}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">{invite.email || '任意邮箱'}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {new Date(invite.expires_at).toLocaleDateString('zh-CN')}
                </td>
                <td className="px-4 py-3 text-gray-400 text-xs">
                  {new Date(invite.created_at).toLocaleDateString('zh-CN')}
                </td>
                <td className="px-4 py-3 text-right">
                  {!invite.used && !isExpired(invite.expires_at) && (
                    <button onClick={() => handleDelete(invite.id)} className="text-red-600 hover:underline text-xs">
                      删除
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {invites.length === 0 && !loading && (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-400">暂无邀请码，点击上方按钮生成</td></tr>
            )}
          </tbody>
        </table>
        {loading && <div className="px-4 py-6 text-center text-gray-400">加载中...</div>}
      </div>
    </div>
  );
}

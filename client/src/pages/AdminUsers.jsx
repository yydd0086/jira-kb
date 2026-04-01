import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useStore from '../store';

export default function AdminUsers() {
  const { token, user } = useStore();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [limit] = useState(20);
  const [actionUser, setActionUser] = useState(null);
  const [actionType, setActionType] = useState(null);
  const [newRole, setNewRole] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');

  const api = (url, options = {}) => fetch(url, {
    ...options,
    headers: { ...options.headers, Authorization: 'Bearer ' + token }
  }).then(r => r.json());

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/');
      return;
    }
    fetchUsers();
  }, [page, search]);

  const fetchUsers = async () => {
    setLoading(true);
    const data = await api('/api/admin/users?page=' + page + '&limit=' + limit + '&search=' + search);
    setUsers(data.users || []);
    setTotal(data.total || 0);
    setLoading(false);
  };

  const handleAction = async () => {
    if (actionType === 'role') {
      const res = await api('/api/admin/users/' + actionUser.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });
      if (res.success) {
        setUsers(users.map(u => u.id === actionUser.id ? { ...u, role: newRole } : u));
        setMsg('已将 ' + actionUser.username + ' 设为 ' + newRole);
      } else {
        setMsg(res.error || '设置失败');
      }
    } else if (actionType === 'password') {
      const res = await api('/api/admin/users/' + actionUser.id + '/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword })
      });
      if (res.success) {
        setMsg('已重置 ' + actionUser.username + ' 的密码');
        setNewPassword('');
      } else {
        setMsg(res.error || '重置失败');
      }
    } else if (actionType === 'delete') {
      if (!confirm('确认删除用户 ' + actionUser.username + '？此操作不可撤销。')) return;
      const res = await api('/api/admin/users/' + actionUser.id, { method: 'DELETE' });
      if (res.success) {
        setUsers(users.filter(u => u.id !== actionUser.id));
        setTotal(t => t - 1);
        setMsg('已删除用户 ' + actionUser.username);
      } else {
        setMsg(res.error || '删除失败');
      }
    }
    setActionUser(null);
    setActionType(null);
  };

  const pages = Math.ceil(total / limit);

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">👥 用户管理</h1>
          <p className="text-sm text-gray-500 mt-1">共 {total} 位用户</p>
        </div>
        <input
          type="text"
          placeholder="搜索用户名/邮箱..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm w-48"
        />
      </div>

      {msg && (
        <div className="mb-4 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg text-sm">
          {msg} <button onClick={() => setMsg('')} className="ml-2 underline">关闭</button>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">用户</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">邮箱</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">角色</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">注册时间</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map(u => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{u.username}</td>
                <td className="px-4 py-3 text-gray-500">{u.email}</td>
                <td className="px-4 py-3">
                  <span className={'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ' +
                    (u.role === 'admin' ? 'bg-red-100 text-red-700' :
                     u.role === 'editor' ? 'bg-blue-100 text-blue-700' :
                     'bg-gray-100 text-gray-600')
                  }>
                    {u.role === 'admin' ? '管理员' : u.role === 'editor' ? '编辑者' : '阅读者'}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400">{new Date(u.created_at).toLocaleDateString('zh-CN')}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => { setActionUser(u); setActionType('role'); setNewRole(u.role); }}
                    className="text-blue-600 hover:underline text-xs mr-3">改角色</button>
                  <button onClick={() => { setActionUser(u); setActionType('password'); setNewPassword(''); }}
                    className="text-orange-600 hover:underline text-xs mr-3">重置密码</button>
                  {u.id !== user.id && (
                    <button onClick={() => { setActionUser(u); setActionType('delete'); }}
                      className="text-red-600 hover:underline text-xs">删除</button>
                  )}
                </td>
              </tr>
            ))}
            {users.length === 0 && !loading && (
              <tr><td colSpan="5" className="px-4 py-8 text-center text-gray-400">暂无用户</td></tr>
            )}
          </tbody>
        </table>
        {loading && <div className="px-4 py-6 text-center text-gray-400">加载中...</div>}
      </div>

      {pages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
            className="px-3 py-1 border rounded disabled:opacity-40">上一页</button>
          <span className="px-3 py-1 text-sm text-gray-500">第 {page} / {pages} 页</span>
          <button disabled={page >= pages} onClick={() => setPage(p => p + 1)}
            className="px-3 py-1 border rounded disabled:opacity-40">下一页</button>
        </div>
      )}

      {actionUser && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold mb-4">
              {actionType === 'role' && '修改 ' + actionUser.username + ' 的角色'}
              {actionType === 'password' && '重置 ' + actionUser.username + ' 的密码'}
              {actionType === 'delete' && '删除用户 ' + actionUser.username}
            </h3>

            {actionType === 'role' && (
              <select value={newRole} onChange={e => setNewRole(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 mb-4">
                <option value="admin">管理员</option>
                <option value="editor">编辑者</option>
                <option value="viewer">阅读者</option>
              </select>
            )}

            {actionType === 'password' && (
              <input type="text" placeholder="输入新密码（至少6位）" value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 mb-4" />
            )}

            <div className="flex gap-3 justify-end">
              <button onClick={() => setActionUser(null)} className="px-4 py-2 border rounded-lg">取消</button>
              <button onClick={handleAction}
                className={'px-4 py-2 rounded-lg text-white ' +
                  (actionType === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700')}>
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invite, setInvite] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    axios.get(`${API}/api/invites/${token}/validate`)
      .then(res => {
        setInvite(res.data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.response?.data?.error || '邀请无效');
        setLoading(false);
      });
  }, [token]);

  const handleAccept = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('密码至少6位');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await axios.post(`${API}/api/invites/${token}/accept`, { username, password });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || '注册失败');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-4xl mb-4">🔗</div>
          <p className="text-gray-500">验证邀请中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white rounded-xl p-8 max-w-md w-full shadow-lg text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">邀请无效</h1>
          <p className="text-gray-500 mb-6">{error}</p>
          <button onClick={() => navigate('/login')}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            去登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-xl">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🎉</div>
          <h1 className="text-2xl font-bold text-gray-900">你被邀请加入空间</h1>
          <p className="text-blue-600 font-medium mt-1">「{invite?.spaceName}」</p>
          <p className="text-sm text-gray-500 mt-1">角色：{invite?.role === 'admin' ? '管理员' : invite?.role === 'editor' ? '编辑者' : '阅读者'}</p>
        </div>

        <div className="bg-gray-50 rounded-lg px-4 py-3 mb-6">
          <p className="text-sm text-gray-500">
            邮箱：<span className="font-medium text-gray-700">{invite?.email}</span>
          </p>
        </div>

        <form onSubmit={handleAccept} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">设置用户名</label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="输入用户名"
              required
              className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">设置密码</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="至少6位"
              required
              className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm rounded-lg px-4 py-2">{error}</div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? '创建账户中...' : '创建账户并加入空间'}
          </button>
        </form>

        <p className="text-xs text-gray-400 text-center mt-4">
          7天内有效 · 一次使用 · 隐私保护
        </p>
      </div>
    </div>
  );
}

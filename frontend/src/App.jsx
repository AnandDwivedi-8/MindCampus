import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import Navbar from './components/Navbar';
import CrisisModal from './components/CrisisModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import AIChat from './pages/AIChat';
import CounsellorDirectory from './pages/CounsellorDirectory';
import Login from './pages/Login';
import VideoSession from './pages/VideoSession';
import api from './services/api';

function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, role, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-slate-300">
        Restoring your secure session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to={role === 'counsellor' ? '/counsellor-dashboard' : '/chat'} replace />;
  }

  return children;
}

function StudentSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [updatingSessionId, setUpdatingSessionId] = useState(null);

  const fetchSessions = async (isRetry = false) => {
    setActionError('');
    if (isRetry) setRetrying(true);
    try {
      const response = await api.get('/appointments/my-sessions');
      setSessions(response.data);
    } catch (error) {
      console.error('Student sessions fetch failed:', error);
      setActionError('Your sessions could not be loaded. Please try again.');
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const cancelSession = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    setUpdatingSessionId(id);
    setActionError('');
    try {
      const response = await api.put(`/appointments/${id}/status`, { status: 'cancelled' });
      setSessions((previous) => previous.map((session) => (
        session.id === id ? { ...session, ...response.data } : session
      )));
    } catch (error) {
      console.error('Student appointment cancellation failed:', error);
      setActionError(error.response?.data?.detail || 'This appointment could not be cancelled.');
    } finally {
      setUpdatingSessionId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-8 text-white">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-bold">My sessions</h1>
        <p className="mt-3 text-slate-300">Review your appointments and join online sessions when ready.</p>
        {actionError && (
          <div className="mt-5 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
            {actionError}
          </div>
        )}
        <div className="mt-6 space-y-3">
          {loading ? (
            <p className="text-slate-400" role="status">Loading your sessions...</p>
          ) : actionError && sessions.length === 0 ? (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100">
              <p>{actionError}</p>
              <button type="button" onClick={() => fetchSessions(true)} disabled={retrying} className="mt-3 rounded-xl bg-red-500/20 px-3 py-2 font-semibold disabled:opacity-50">
                {retrying ? 'Retrying...' : 'Retry'}
              </button>
            </div>
          ) : sessions.length === 0 ? (
            <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-5 text-slate-300">
              You have no appointments yet. Visit Counsellors to book a session.
            </div>
          ) : (
            sessions.map((session) => (
              <div key={session.id} className="rounded-2xl border border-slate-700 bg-slate-900/80 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm uppercase tracking-wide text-violet-300">{session.session_type} session</p>
                    <p className="mt-1 text-lg font-semibold">{session.date} • {session.time_slot}</p>
                    <p className="mt-1 text-sm text-slate-300">Status: {session.status}</p>
                  </div>
                  {session.status === 'scheduled' && session.session_type === 'online' && (
                    <Link to={`/session/${session.id}`} className="rounded-xl bg-violet-500 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-400">
                      Join session
                    </Link>
                  )}
                </div>
                {session.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => cancelSession(session.id)}
                    disabled={updatingSessionId === session.id}
                    className="mt-4 rounded-xl border border-red-400/40 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {updatingSessionId === session.id ? 'Cancelling...' : 'Cancel appointment'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function CommunityPage() {
  const [posts, setPosts] = useState([]);
  const [content, setContent] = useState('');
  const [moodTag, setMoodTag] = useState('Reflection');
  const [posting, setPosting] = useState(false);
  const [communityError, setCommunityError] = useState('');
  const [communitySuccess, setCommunitySuccess] = useState('');
  const [deletingPostId, setDeletingPostId] = useState(null);
  const [likingPostId, setLikingPostId] = useState(null);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const response = await api.get('/community/posts');
        setPosts(response.data);
      } catch (error) {
        console.error('Community posts fetch failed:', error);
        setCommunityError('Community posts could not be loaded. Please try again later.');
      }

    };

    fetchPosts();
  }, []);

  const createPost = async (event) => {
    event.preventDefault();
    if (!content.trim()) return;

    setPosting(true);
    setCommunityError('');
    setCommunitySuccess('');
    try {
      const response = await api.post('/community/posts', {
        content: content.trim(),
        mood_tag: moodTag,
      });
      setPosts((previous) => [response.data, ...previous]);
      setContent('');
      setCommunitySuccess('Your post was shared anonymously.');
    } catch (error) {
      console.error('Community post creation failed:', error);
      setCommunityError(error.response?.data?.detail || 'Your post could not be shared.');
    } finally {
      setPosting(false);
    }
  };

  const deletePost = async (postId) => {
    if (!window.confirm('Delete this anonymous post? This cannot be undone.')) return;

    setDeletingPostId(postId);
    setCommunityError('');
    setCommunitySuccess('');
    try {
      await api.delete(`/community/posts/${postId}`);
      setPosts((previous) => previous.filter((post) => post.id !== postId));
      setCommunitySuccess('Your post was deleted.');
    } catch (error) {
      console.error('Community post deletion failed:', error);
      setCommunityError(error.response?.data?.detail || 'Your post could not be deleted.');
    } finally {
      setDeletingPostId(null);
    }
  };

  const toggleLike = async (postId) => {
    if (likingPostId === postId) return;
    setLikingPostId(postId);
    setCommunityError('');
    try {
      const response = await api.post(`/community/posts/${postId}/like`);
      setPosts((previous) => previous.map((post) => (
        post.id === postId ? { ...post, ...response.data } : post
      )));
    } catch (error) {
      console.error('Community post like failed:', error);
      setCommunityError(error.response?.data?.detail || 'The post could not be liked right now.');
    } finally {
      setLikingPostId(null);
    }
  };

  return (
    <div className="p-8 text-white">
      <h1 className="text-3xl font-bold">Community</h1>
      <p className="mt-3 text-slate-300">Anonymous community support and wellness conversations.</p>
      <p className="mt-2 text-xs text-slate-400">Do not include names, contact details, or information that could identify you or someone else.</p>

      {communityError && <p className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">{communityError}</p>}
      {communitySuccess && <p className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100" role="status">{communitySuccess}</p>}

      <form onSubmit={createPost} className="mt-6 rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
        <textarea
          value={content}
          maxLength={2000}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Share something that may help someone else..."
          rows={3}
          className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-white placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
        />
        <p className="mt-2 text-right text-xs text-slate-500">{content.length}/2000</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <select
            value={moodTag}
            onChange={(event) => setMoodTag(event.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            {['Reflection', 'Exam Stress', 'Recovery', 'Overwhelmed', 'Hopeful'].map((mood) => (
              <option key={mood}>{mood}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={posting || !content.trim()}
            className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {posting ? 'Posting...' : 'Share anonymously'}
          </button>
        </div>
      </form>

      <div className="mt-6 space-y-4">
        {posts.length === 0 ? (
          <p className="text-slate-400">No posts yet.</p>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="rounded-xl border border-slate-700 bg-slate-900/80 p-4">
              <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
                <span>{post.mood_tag}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    disabled={likingPostId === post.id}
                    className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                      post.liked_by_me
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'border border-slate-600 text-slate-300 hover:border-violet-400'
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                    aria-pressed={post.liked_by_me}
                    aria-label={`${post.liked_by_me ? 'Unlike' : 'Like'} this post`}
                  >
                    {post.liked_by_me ? 'Liked' : 'Like'} · {post.likes}
                  </button>
                  {post.is_mine && (
                    <button
                      type="button"
                      onClick={() => deletePost(post.id)}
                      disabled={deletingPostId === post.id}
                      className="rounded-lg border border-red-400/40 px-2 py-1 text-xs text-red-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`Delete your ${post.mood_tag} post`}
                    >
                      {deletingPostId === post.id ? 'Deleting...' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
              <p className="leading-7 text-slate-100">{post.content}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [resourceType, setResourceType] = useState('');
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [resourcesError, setResourcesError] = useState('');

  useEffect(() => {
    const fetchResources = async () => {
      try {
        const response = await api.get('/resources');
        setResources(response.data);
      } catch (error) {
        console.error('Resources fetch failed:', error);
        setResourcesError('Resources could not be loaded. Please try again later.');
      } finally {
        setResourcesLoading(false);
      }
    };

    fetchResources();
  }, []);

  const visibleResources = resources.filter((resource) => {
    const matchesType = !resourceType || resource.content_type === resourceType;
    const query = resourceSearch.trim().toLowerCase();
    const matchesSearch = !query
      || resource.title.toLowerCase().includes(query)
      || resource.description.toLowerCase().includes(query)
      || resource.topic.toLowerCase().includes(query);
    return matchesType && matchesSearch;
  });

  return (
    <div className="p-8 text-white">
      <h1 className="text-3xl font-bold">Resources</h1>
      <p className="mt-3 text-slate-300">Mental health articles, videos, and audio tools for everyday support.</p>
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-700 bg-slate-900/80 p-3 md:grid-cols-[1fr_auto]">
        <input
          value={resourceSearch}
          onChange={(event) => setResourceSearch(event.target.value)}
          placeholder="Search resources by topic or title"
          aria-label="Search resources"
          className="rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
        />
        <select
          value={resourceType}
          onChange={(event) => setResourceType(event.target.value)}
          aria-label="Filter resources by type"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        >
          <option value="">All types</option>
          <option value="article">Articles</option>
          <option value="video">Videos</option>
          <option value="audio">Audio</option>
        </select>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {resourcesLoading ? (
          <p className="text-slate-400" role="status">Loading resources...</p>
        ) : resourcesError ? (
          <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">{resourcesError}</p>
        ) : visibleResources.length === 0 ? (
          <p className="text-slate-400">No resources found.</p>
        ) : (
          visibleResources.map((resource) => (
            <div key={resource.id} className="rounded-xl border border-slate-700 bg-slate-900/80 p-4">
              <p className="mb-2 text-sm uppercase tracking-[0.2em] text-violet-300">{resource.content_type}</p>
              <h2 className="text-xl font-semibold text-white">{resource.title}</h2>
              <p className="mt-2 text-slate-300">{resource.description}</p>
              <p className="mt-3 text-sm text-sky-300">Topic: {resource.topic}</p>
              {resource.url && (
                <a href={resource.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-violet-300 underline">
                  Open resource
                </a>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CounsellorDashboard() {
  const [sessions, setSessions] = useState([]);
  const [actionError, setActionError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [updatingSessionId, setUpdatingSessionId] = useState(null);

  const fetchSessions = async (isRetry = false) => {
    setActionError('');
    if (isRetry) setRetrying(true);
    try {
      const response = await api.get('/appointments/my-sessions');
      setSessions(response.data);
    } catch (error) {
      console.error('Counsellor dashboard fetch failed:', error);
      setActionError('Sessions could not be loaded. Please try again.');
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const updateSession = async (id, status) => {
    if (status === 'cancelled' && !window.confirm('Cancel this appointment?')) return;
    if (updatingSessionId) return;
    setUpdatingSessionId(id);
    setActionError('');
    try {
      const response = await api.put(`/appointments/${id}/status`, { status });
      setSessions((previous) => previous.map((session) => (
        session.id === id ? { ...session, ...response.data } : session
      )));
    } catch (error) {
      setActionError(error.response?.data?.detail || 'Unable to update this appointment.');
    } finally {
      setUpdatingSessionId(null);
    }
  };

  return (
    <div className="p-8 text-white">
      <h1 className="text-3xl font-bold">Counsellor Dashboard</h1>
      <p className="mt-3 text-slate-300">Manage sessions, notes, and student support queues.</p>
      {actionError && (
        <p className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
          {actionError}
        </p>
      )}

      <div className="mt-6 space-y-3">
        {loading ? (
          <p className="text-slate-400" role="status">Loading your sessions...</p>
        ) : actionError && sessions.length === 0 ? (
          <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-100">
            <p>{actionError}</p>
            <button
              type="button"
              onClick={() => fetchSessions(true)}
              disabled={retrying}
              className="mt-3 rounded-xl bg-red-500/20 px-3 py-2 font-semibold text-red-100 disabled:opacity-50"
            >
              {retrying ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-slate-400">No sessions assigned yet.</p>
        ) : (
          sessions.map((session) => (
            <div key={session.id} className="rounded-xl border border-slate-700 bg-slate-900/80 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-violet-300">{session.session_type}</p>
                  <p className="mt-1 text-lg font-semibold">{session.date} • {session.time_slot}</p>
                </div>
                <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2">
                  <p className="text-xs uppercase tracking-wide text-sky-300">Student</p>
                  <p className="mt-1 font-semibold text-white">{session.student_name || 'Student details unavailable'}</p>
                  {session.student_email && (
                    <p className="text-sm text-slate-300">{session.student_email}</p>
                  )}
                </div>
              </div>
              <p className="mt-1 text-slate-300">Status: {session.status}</p>
              {session.status === 'scheduled' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateSession(session.id, 'completed')}
                    disabled={updatingSessionId === session.id}
                    className="rounded-xl bg-emerald-500/20 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {updatingSessionId === session.id ? 'Updating...' : 'Mark completed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSession(session.id, 'cancelled')}
                    disabled={updatingSessionId === session.id}
                    className="rounded-xl bg-red-500/20 px-3 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {session.session_type === 'online' && session.status === 'scheduled' && (
                <Link
                  to={`/session/${session.id}`}
                  className="mt-3 inline-flex rounded-xl bg-violet-500 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-400"
                >
                  Join session
                </Link>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const { user, role } = useAuth();
  const showNavbar = location.pathname !== '/login';

  return (
    <>
      {showNavbar && <Navbar onEmergencyClick={() => setEmergencyOpen(true)} />}
      {!showNavbar && (
        <button
          type="button"
          onClick={() => setEmergencyOpen(true)}
          className="fixed right-4 top-4 z-40 inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-red-100 shadow-lg shadow-red-950/30 backdrop-blur-sm hover:bg-red-500/25 focus:outline-none focus:ring-2 focus:ring-red-300"
          aria-label="Open emergency support"
        >
          <ShieldAlert className="h-4 w-4" />
          Emergency support
        </button>
      )}

      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={<Navigate to={user && role === 'counsellor' ? '/counsellor-dashboard' : '/chat'} replace />}
        />

        <Route
          path="/chat"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <AIChat />
            </ProtectedRoute>
          }
        />

        <Route
          path="/counsellors"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <CounsellorDirectory />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-sessions"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentSessions />
            </ProtectedRoute>
          }
        />

        <Route
          path="/community"
          element={
            <ProtectedRoute>
              <CommunityPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/resources"
          element={
            <ProtectedRoute>
              <ResourcesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/session/:id"
          element={
            <ProtectedRoute>
              <VideoSession />
            </ProtectedRoute>
          }
        />

        <Route
          path="/counsellor-dashboard"
          element={
            <ProtectedRoute allowedRoles={['counsellor']}>
              <CounsellorDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>

      <CrisisModal isOpen={emergencyOpen} onClose={() => setEmergencyOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

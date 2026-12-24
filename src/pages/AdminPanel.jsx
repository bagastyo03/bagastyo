import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAdminUsers,
  updateUserRole,
  deleteUser,
  fetchAllPoems,
  fetchAllArtArticles,
  adminDecidePoem,
  adminDecideArtArticle,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  fetchArtCategories,
  createArtCategory,
  updateArtCategory,
  deleteArtCategory,
  getCurrentUser,
  fetchCurrentUser,
} from '../services/api';
import {
  ROLES,
  ROLE_LABELS,
  ROLE_BADGE_CLASSES,
  WORK_STATUS,
  WORK_STATUS_META,
  WORK_TYPE_LABELS,
  normalizeWorkStatus,
} from '../utils/permissions';
import {
  Users,
  BookOpen,
  Palette,
  Clock,
  ShieldCheck,
  Trash2,
  Plus,
  CheckCircle,
  AlertCircle,
  Tag,
  Edit2,
  Check,
  X,
  XCircle,
  Eye,
  Info,
  MessageSquareWarning,
} from 'lucide-react';

export default function AdminPanel() {
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [activeTab, setActiveTab] = useState('approvals');
  const [statusFilter, setStatusFilter] = useState(WORK_STATUS.IN_REVIEW);
  const [typeFilter, setTypeFilter] = useState('all');

  const [users, setUsers] = useState([]);
  const [poems, setPoems] = useState([]);
  const [articles, setArticles] = useState([]);
  const [poemCategories, setPoemCategories] = useState([]);
  const [artCategories, setArtCategories] = useState([]);

  const [decliningKey, setDecliningKey] = useState(null);
  const [decisionNote, setDecisionNote] = useState('');

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newArtCategoryName, setNewArtCategoryName] = useState('');

  const [editingPoemCatId, setEditingPoemCatId] = useState(null);
  const [editingPoemCatName, setEditingPoemCatName] = useState('');
  const [editingArtCatId, setEditingArtCatId] = useState(null);
  const [editingArtCatName, setEditingArtCatName] = useState('');

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadAll = async () => {
    try {
      const [usersData, poemsData, articlesData, poemCats, artCats] = await Promise.all([
        fetchAdminUsers(),
        fetchAllPoems(),
        fetchAllArtArticles(),
        fetchCategories(),
        fetchArtCategories(),
      ]);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setPoems(Array.isArray(poemsData) ? poemsData : []);
      setArticles(Array.isArray(articlesData) ? articlesData : []);
      setPoemCategories(Array.isArray(poemCats) ? poemCats : []);
      setArtCategories(Array.isArray(artCats) ? artCats : []);
      setCurrentUser(getCurrentUser());
    } catch (err) {
      notify('error', err.message || 'Gagal memuat data admin.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const notify = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: '', text: '' }), 4000);
  };

  const handleAcceptWork = async (work) => {
    try {
      if (work._kind === 'article') {
        await adminDecideArtArticle(work.id, WORK_STATUS.ACCEPTED, '');
      } else {
        await adminDecidePoem(work.id, WORK_STATUS.ACCEPTED, '');
      }
      setDecliningKey(null);
      setDecisionNote('');
      await loadAll();
      notify('success', `"${work.title}" di-ACC (Accepted / Posted) dan kini tayang.`);
    } catch (err) {
      notify('error', err.message || 'Gagal menyetujui karya.');
    }
  };

  const handleSubmitDecline = async (e, work) => {
    e.preventDefault();
    if (!decisionNote.trim()) {
      alert('Tuliskan alasan penolakan (Declined) agar Pengguna dapat memperbaiki karyanya.');
      return;
    }
    try {
      if (work._kind === 'article') {
        await adminDecideArtArticle(work.id, WORK_STATUS.DECLINED, decisionNote.trim());
      } else {
        await adminDecidePoem(work.id, WORK_STATUS.DECLINED, decisionNote.trim());
      }
      setDecliningKey(null);
      setDecisionNote('');
      await loadAll();
      notify('success', `"${work.title}" ditolak (Declined) beserta alasan untuk penulis.`);
    } catch (err) {
      notify('error', err.message || 'Gagal menolak karya.');
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      const res = await updateUserRole(userId, nextRole);
      if (Number(userId) === Number(currentUser?.id)) {
        await fetchCurrentUser();
      }
      await loadAll();
      notify('success', res.message || 'Role pengguna berhasil diperbarui.');
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui role.');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Hapus akun "${user.name}" (${user.email})?`)) return;
    try {
      const res = await deleteUser(user.id);
      await loadAll();
      notify('success', res.message || 'Pengguna dihapus.');
    } catch (err) {
      notify('error', err.message || 'Gagal menghapus pengguna.');
    }
  };

  const handleAddArtCategory = async (e) => {
    e.preventDefault();
    try {
      const res = await createArtCategory(newArtCategoryName);
      setNewArtCategoryName('');
      await loadAll();
      notify('success', res.message || 'Kategori Artikel Seni ditambahkan.');
    } catch (err) {
      notify('error', err.message || 'Gagal menambahkan kategori.');
    }
  };

  const handleSaveEditArtCategory = async (catId) => {
    if (!editingArtCatName.trim()) return;
    try {
      const res = await updateArtCategory(catId, editingArtCatName.trim());
      setEditingArtCatId(null);
      setEditingArtCatName('');
      await loadAll();
      notify('success', res.message || 'Kategori Artikel Seni diperbarui.');
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui kategori.');
    }
  };

  const handleDeleteArtCategory = async (cat) => {
    if (!window.confirm(`Hapus kategori Artikel Seni "${cat.name}"?`)) return;
    try {
      await deleteArtCategory(cat.id);
      await loadAll();
      notify('success', `Kategori "${cat.name}" dihapus.`);
    } catch (err) {
      notify('error', err.message || 'Gagal menghapus kategori.');
    }
  };

  const handleAddPoemCategory = async (e) => {
    e.preventDefault();
    try {
      const res = await createCategory(newCategoryName);
      setNewCategoryName('');
      await loadAll();
      notify('success', res.message || 'Kategori Cerita ditambahkan.');
    } catch (err) {
      notify('error', err.message || 'Gagal menambahkan kategori.');
    }
  };

  const handleSaveEditPoemCategory = async (catId) => {
    if (!editingPoemCatName.trim()) return;
    try {
      const res = await updateCategory(catId, editingPoemCatName.trim());
      setEditingPoemCatId(null);
      setEditingPoemCatName('');
      await loadAll();
      notify('success', res.message || 'Kategori Cerita diperbarui.');
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui kategori.');
    }
  };

  const handleDeletePoemCategory = async (cat) => {
    if (!window.confirm(`Hapus kategori Cerita "${cat.name}"?`)) return;
    try {
      await deleteCategory(cat.id);
      await loadAll();
      notify('success', `Kategori "${cat.name}" dihapus.`);
    } catch (err) {
      notify('error', err.message || 'Gagal menghapus kategori.');
    }
  };

  const allWorks = [
    ...articles.map((a) => ({ ...a, _kind: 'article', _type: 'artikel_seni', _key: `art-${a.id}` })),
    ...poems.map((p) => ({ ...p, _kind: 'poem', _type: p.work_type || 'puisi', _key: `poem-${p.id}` })),
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const inReviewCount = allWorks.filter((w) => normalizeWorkStatus(w.status) === WORK_STATUS.IN_REVIEW).length;
  const pendingCount = allWorks.filter((w) => normalizeWorkStatus(w.status) === WORK_STATUS.PENDING).length;
  const acceptedCount = allWorks.filter((w) => normalizeWorkStatus(w.status) === WORK_STATUS.ACCEPTED).length;

  const filteredWorks = allWorks.filter((w) => {
    const matchStatus = statusFilter === 'all' || normalizeWorkStatus(w.status) === statusFilter;
    const matchType = typeFilter === 'all' || w._type === typeFilter;
    return matchStatus && matchType;
  });

  const adminCount = users.filter((u) => u.role === ROLES.ADMIN).length;
  const editorCount = users.filter((u) => u.role === ROLES.EDITOR).length;
  const userCount = users.filter((u) => u.role === ROLES.USER).length;

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#0A0A0A] py-12 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-100">
                Panel Admin
              </h1>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${ROLE_BADGE_CLASSES.admin}`}>
                Admin
              </span>
            </div>
            <p className="text-stone-500 dark:text-stone-400 text-sm">
              Berikan keputusan akhir karya (<strong>Accepted / Posted</strong> atau <strong>Declined</strong>), kelola role 3 aktor, dan master kategori.
            </p>
          </div>

          <Link
            to="/editor"
            className="inline-flex items-center gap-2 bg-white dark:bg-[#1A1A1A] border border-stone-200 dark:border-stone-800 hover:border-[#8B5E3C] text-stone-700 dark:text-stone-200 px-6 py-3 rounded-full font-bold text-xs uppercase tracking-widest transition-all shadow-sm"
          >
            <ShieldCheck className="h-4 w-4 text-[#8B5E3C] dark:text-[#C9A27C]" />
            Buka Panel Editor
          </Link>
        </div>

        {/* Feedback Banner */}
        {feedback.text && (
          <div
            className={`mb-8 px-5 py-3.5 rounded-2xl text-sm font-medium flex items-center gap-2 border ${
              feedback.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-sky-50 dark:bg-sky-950/30 rounded-xl text-sky-600 dark:text-sky-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {inReviewCount}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Siap Diputuskan (In Review)
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl text-amber-600 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {pendingCount}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Antrean Editor (Pending)
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {acceptedCount}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Accepted / Posted
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl text-purple-600 dark:text-purple-400">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {users.length}
              </span>
              <span className="text-[11px] text-stone-500 font-bold">
                {adminCount} Admin &middot; {editorCount} Editor &middot; {userCount} Pengguna
              </span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-3 mb-8">
          <button
            onClick={() => setActiveTab('approvals')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'approvals'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Persetujuan Karya
            {inReviewCount > 0 && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-sky-400 text-[#1A1A1A] text-[10px] font-bold">
                {inReviewCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <Users className="w-4 h-4" />
            Manajemen Pengguna ({users.length})
          </button>

          <button
            onClick={() => setActiveTab('artCategories')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'artCategories'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <Palette className="w-4 h-4" />
            Kategori Artikel Seni ({artCategories.length})
          </button>

          <button
            onClick={() => setActiveTab('poemCategories')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'poemCategories'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <Tag className="w-4 h-4" />
            Kategori Puisi / Cerpen ({poemCategories.length})
          </button>
        </div>

        {/* Tab 0: Persetujuan Karya (ACC / Decline) */}
        {activeTab === 'approvals' && (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-[2rem] border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden">
            <div className="px-8 py-5 border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-[#151515] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-serif font-bold text-stone-900 dark:text-stone-100 text-lg">
                  Keputusan Akhir Admin (ACC / Decline)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'all', label: 'Semua Jenis' },
                    { key: 'artikel_seni', label: 'Artikel Seni' },
                    { key: 'puisi', label: 'Puisi' },
                    { key: 'cerpen', label: 'Cerpen' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setTypeFilter(t.key)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        typeFilter === t.key
                          ? 'bg-purple-600 text-white'
                          : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: WORK_STATUS.IN_REVIEW, label: `In Review (${inReviewCount})` },
                  { key: WORK_STATUS.PENDING, label: `Pending (${pendingCount})` },
                  { key: WORK_STATUS.ACCEPTED, label: `Accepted / Posted (${acceptedCount})` },
                  { key: WORK_STATUS.DECLINED, label: 'Declined' },
                  { key: 'all', label: `Semua (${allWorks.length})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      statusFilter === f.key
                        ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A]'
                        : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredWorks.length > 0 ? (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredWorks.map((work) => {
                  const normStatus = normalizeWorkStatus(work.status);
                  const statusMeta = WORK_STATUS_META[normStatus] || WORK_STATUS_META.draft;
                  const isDeclining = decliningKey === work._key;
                  const detailPath = work._kind === 'article' ? `/art-articles/${work.slug}` : `/poems/${work.slug}`;

                  return (
                    <div
                      key={work._key}
                      className="p-8 hover:bg-stone-50/50 dark:hover:bg-[#151515]/30 transition-colors"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                        <div className="flex-grow max-w-3xl">
                          <div className="flex flex-wrap items-center gap-2 mb-2.5">
                            <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#8B5E3C]/10 dark:bg-[#C9A27C]/10 text-[#8B5E3C] dark:text-[#C9A27C]">
                              {WORK_TYPE_LABELS[work._type] || 'Karya'}
                            </span>
                            <span className="text-xs text-stone-400">
                              &bull; Penulis: <strong className="text-stone-600 dark:text-stone-300">{work.writer?.name || 'Pengguna'}</strong>
                            </span>
                            {work.reviewer && (
                              <span className="text-xs text-sky-600 dark:text-sky-400">
                                &bull; Ditinjau: <strong>{work.reviewer.name}</strong>
                              </span>
                            )}
                          </div>

                          <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100 hover:text-[#8B5E3C] dark:hover:text-[#C9A27C] transition-colors mb-2">
                            <Link to={detailPath}>{work.title}</Link>
                          </h3>

                          <p className="text-stone-500 dark:text-stone-400 text-sm italic font-serif line-clamp-2">
                            &ldquo;{work.excerpt || 'Tidak ada ringkasan...'}&rdquo;
                          </p>

                          {work.review_note && (
                            <div className="mt-3 inline-flex items-start gap-2 text-xs text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/40 px-3.5 py-2 rounded-xl mr-2">
                              <Info className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>
                                <strong>Catatan Editor:</strong> {work.review_note}
                              </span>
                            </div>
                          )}

                          {work.decision_note && (
                            <div className="mt-3 inline-flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 px-3.5 py-2 rounded-xl">
                              <MessageSquareWarning className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>
                                <strong>Alasan Declined:</strong> {work.decision_note}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                          <Link
                            to={detailPath}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-stone-50 dark:bg-[#151515] text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:border-[#8B5E3C] text-xs font-bold uppercase tracking-wider"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Baca
                          </Link>

                          {normStatus !== WORK_STATUS.ACCEPTED && (
                            <button
                              onClick={() => handleAcceptWork(work)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              ACC / Posted
                            </button>
                          )}

                          <button
                            onClick={() => {
                              if (isDeclining) {
                                setDecliningKey(null);
                                setDecisionNote('');
                              } else {
                                setDecliningKey(work._key);
                                setDecisionNote(work.decision_note || '');
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40 hover:bg-rose-100 text-xs font-bold uppercase tracking-wider cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {isDeclining ? 'Batal' : 'Tolak (Declined)'}
                          </button>
                        </div>
                      </div>

                      {isDeclining && (
                        <form
                          onSubmit={(e) => handleSubmitDecline(e, work)}
                          className="mt-5 p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/10 border border-rose-200 dark:border-rose-900/40 space-y-3"
                        >
                          <label className="block text-xs font-bold uppercase tracking-widest text-rose-900 dark:text-rose-200">
                            Alasan Penolakan (Declined) untuk Penulis
                          </label>
                          <textarea
                            value={decisionNote}
                            onChange={(e) => setDecisionNote(e.target.value)}
                            rows={2}
                            placeholder="Jelaskan alasan penolakan atau perbaikan yang dibutuhkan..."
                            className="w-full bg-white dark:bg-[#151515] border border-rose-200 dark:border-stone-800 rounded-xl px-4 py-2.5 text-sm text-[#1A1A1A] dark:text-[#EAEAEA] focus:outline-none focus:border-rose-500"
                            required
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setDecliningKey(null)}
                              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 dark:text-stone-300 bg-white dark:bg-[#151515] border border-stone-200 dark:border-stone-800 cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="submit"
                              className="px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
                            >
                              Simpan Keputusan Declined
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-16 text-center">
                <p className="text-stone-500 dark:text-stone-400 font-serif italic">
                  Tidak ada karya pada filter status dan jenis ini.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tab 1: Users & Roles */}
        {activeTab === 'users' && (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-[2rem] border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden">
            <div className="px-8 py-6 border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-[#151515]">
              <h2 className="font-serif font-bold text-stone-900 dark:text-stone-100 text-lg">
                Daftar Akun &amp; Role Aktor
              </h2>
            </div>

            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {users.map((u) => {
                const isSelf = Number(u.id) === Number(currentUser?.id);
                return (
                  <div
                    key={u.id}
                    className="p-6 md:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-stone-50/50 dark:hover:bg-[#151515]/30 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-stone-100 dark:bg-[#151515] border border-stone-200 dark:border-stone-800 flex items-center justify-center font-serif font-bold text-stone-700 dark:text-stone-200 shrink-0">
                        {(u.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                            {u.name}
                          </p>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                              ROLE_BADGE_CLASSES[u.role] || ROLE_BADGE_CLASSES.pengguna
                            }`}
                          >
                            {ROLE_LABELS[u.role] || 'Pengguna'}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                          {u.email} &middot; {u.poems_count ?? 0} puisi/cerpen &middot; {u.art_articles_count ?? 0} artikel seni
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        aria-label={`Ubah role untuk ${u.name}`}
                        className="bg-stone-50 dark:bg-[#151515] border border-stone-200 dark:border-stone-800 rounded-xl px-3.5 py-2 text-xs font-bold text-stone-700 dark:text-stone-200 focus:outline-none focus:border-[#8B5E3C] cursor-pointer"
                      >
                        <option value={ROLES.USER}>Pengguna</option>
                        <option value={ROLES.EDITOR}>Editor</option>
                        <option value={ROLES.ADMIN}>Admin</option>
                      </select>

                      <button
                        onClick={() => handleDeleteUser(u)}
                        disabled={isSelf}
                        className={`p-2.5 rounded-full border transition-all ${
                          isSelf
                            ? 'bg-stone-100 dark:bg-[#151515] text-stone-300 dark:text-stone-700 border-stone-100 dark:border-stone-800 cursor-not-allowed'
                            : 'bg-stone-50 dark:bg-[#151515] text-stone-400 hover:bg-red-500 hover:text-white border-stone-200 dark:border-stone-800 cursor-pointer'
                        }`}
                        title={isSelf ? 'Tidak dapat menghapus akun sendiri' : 'Hapus pengguna'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Art Categories */}
        {activeTab === 'artCategories' && (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-[2rem] border border-stone-100 dark:border-stone-800 shadow-sm p-8">
            <h2 className="font-serif font-bold text-stone-900 dark:text-stone-100 text-lg mb-6">
              Kelola Kategori Artikel Seni
            </h2>

            <form onSubmit={handleAddArtCategory} className="flex flex-col sm:flex-row gap-3 mb-8">
              <input
                type="text"
                value={newArtCategoryName}
                onChange={(e) => setNewArtCategoryName(e.target.value)}
                placeholder="Nama kategori seni baru (mis. Seni Instalasi)"
                className="flex-grow bg-stone-50 dark:bg-[#151515] border border-stone-200 dark:border-stone-800 rounded-xl px-4 py-3 text-sm text-[#1A1A1A] dark:text-[#EAEAEA] focus:outline-none focus:border-[#8B5E3C]"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 bg-[#8B5E3C] hover:bg-[#704B30] dark:bg-[#C9A27C] dark:text-[#1A1A1A] text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Kategori
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {artCategories.map((cat) => {
                const isEditing = editingArtCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 p-4 rounded-2xl bg-stone-50 dark:bg-[#151515] border border-stone-100 dark:border-stone-800"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editingArtCatName}
                          onChange={(e) => setEditingArtCatName(e.target.value)}
                          className="flex-grow bg-white dark:bg-[#1A1A1A] border border-stone-300 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-sm text-[#1A1A1A] dark:text-[#EAEAEA]"
                          autoFocus
                        />
                        <button onClick={() => handleSaveEditArtCategory(cat.id)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer" title="Simpan">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => setEditingArtCatId(null)} className="p-1.5 text-stone-400 hover:bg-stone-200 rounded-lg cursor-pointer" title="Batal">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">{cat.name}</p>
                          <p className="text-[11px] text-stone-400 truncate">/{cat.slug}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setEditingArtCatId(cat.id);
                              setEditingArtCatName(cat.name);
                            }}
                            className="p-2 text-stone-400 hover:text-[#8B5E3C] transition-colors cursor-pointer"
                            title="Ubah kategori"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteArtCategory(cat)}
                            className="p-2 text-stone-400 hover:text-red-500 transition-colors cursor-pointer"
                            title="Hapus kategori"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Poem Categories */}
        {activeTab === 'poemCategories' && (
          <div className="bg-white dark:bg-[#1A1A1A] rounded-[2rem] border border-stone-100 dark:border-stone-800 shadow-sm p-8">
            <h2 className="font-serif font-bold text-stone-900 dark:text-stone-100 text-lg mb-6">
              Kelola Kategori Puisi &amp; Cerpen
            </h2>

            <form onSubmit={handleAddPoemCategory} className="flex flex-col sm:flex-row gap-3 mb-8">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nama kategori baru (mis. Misteri)"
                className="flex-grow bg-stone-50 dark:bg-[#151515] border border-stone-200 dark:border-stone-800 rounded-xl px-4 py-3 text-sm text-[#1A1A1A] dark:text-[#EAEAEA] focus:outline-none focus:border-[#8B5E3C]"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 bg-[#8B5E3C] hover:bg-[#704B30] dark:bg-[#C9A27C] dark:text-[#1A1A1A] text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Kategori
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {poemCategories.map((cat) => {
                const isEditing = editingPoemCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 p-4 rounded-2xl bg-stone-50 dark:bg-[#151515] border border-stone-100 dark:border-stone-800"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editingPoemCatName}
                          onChange={(e) => setEditingPoemCatName(e.target.value)}
                          className="flex-grow bg-white dark:bg-[#1A1A1A] border border-stone-300 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-sm text-[#1A1A1A] dark:text-[#EAEAEA]"
                          autoFocus
                        />
                        <button onClick={() => handleSaveEditPoemCategory(cat.id)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer" title="Simpan">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => setEditingPoemCatId(null)} className="p-1.5 text-stone-400 hover:bg-stone-200 rounded-lg cursor-pointer" title="Batal">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">{cat.name}</p>
                          <p className="text-[11px] text-stone-400 truncate">/{cat.slug}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setEditingPoemCatId(cat.id);
                              setEditingPoemCatName(cat.name);
                            }}
                            className="p-2 text-stone-400 hover:text-[#8B5E3C] transition-colors cursor-pointer"
                            title="Ubah kategori"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeletePoemCategory(cat)}
                            className="p-2 text-stone-400 hover:text-red-500 transition-colors cursor-pointer"
                            title="Hapus kategori"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAllArtArticles,
  editorReviewArtArticle,
  deleteArtArticle,
  fetchAllPoems,
  editorReviewPoem,
  deletePoem,
  getCurrentUser,
} from '../services/api';
import {
  WORK_STATUS,
  WORK_STATUS_META,
  WORK_TYPE_LABELS,
  ROLE_LABELS,
  ROLE_BADGE_CLASSES,
  normalizeRole,
  normalizeWorkStatus,
  isAdmin,
} from '../utils/permissions';
import {
  ShieldCheck,
  Palette,
  BookOpen,
  Clock,
  CheckCircle,
  Eye,
  Edit2,
  Trash2,
  Plus,
  Send,
  XCircle,
  Info,
  MessageSquareWarning,
  Users,
} from 'lucide-react';

export default function EditorPanel() {
  const [currentUser] = useState(getCurrentUser());
  const [activeTab, setActiveTab] = useState('articles');
  const [statusFilter, setStatusFilter] = useState(WORK_STATUS.PENDING);
  const [articles, setArticles] = useState([]);
  const [poems, setPoems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewingKey, setReviewingKey] = useState(null); // "art-1" | "poem-2"
  const [reviewNote, setReviewNote] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [artData, poemData] = await Promise.all([
        fetchAllArtArticles(),
        fetchAllPoems(),
      ]);
      setArticles(Array.isArray(artData) ? artData : []);
      setPoems(Array.isArray(poemData) ? poemData : []);
    } catch (err) {
      console.error('Gagal memuat data kurasi:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleOpenReview = (key, existingNote = '') => {
    if (reviewingKey === key) {
      setReviewingKey(null);
      setReviewNote('');
    } else {
      setReviewingKey(key);
      setReviewNote(existingNote || '');
    }
  };

  const handleSubmitReview = async (e, kind, item) => {
    e.preventDefault();
    try {
      if (kind === 'article') {
        await editorReviewArtArticle(item.id, reviewNote.trim());
      } else {
        await editorReviewPoem(item.id, reviewNote.trim());
      }
      setReviewingKey(null);
      setReviewNote('');
      await loadData();
      showFeedback(`"${item.title}" ditandai In Review dan diteruskan ke Admin.`);
    } catch (err) {
      alert(err.message || 'Gagal memproses tinjauan karya.');
    }
  };

  const handleDeleteArticle = async (article) => {
    if (!window.confirm(`Hapus artikel seni "${article.title}"?`)) return;
    try {
      await deleteArtArticle(article.id);
      await loadData();
      showFeedback(`Artikel "${article.title}" telah dihapus.`);
    } catch (err) {
      alert(err.message || 'Gagal menghapus artikel.');
    }
  };

  const handleDeletePoem = async (poem) => {
    if (!window.confirm(`Hapus karya "${poem.title}"?`)) return;
    try {
      await deletePoem(poem.id);
      await loadData();
      showFeedback(`Karya "${poem.title}" telah dihapus.`);
    } catch (err) {
      alert(err.message || 'Gagal menghapus karya.');
    }
  };

  const allItems = [...articles, ...poems];
  const pendingTotal = allItems.filter((i) => normalizeWorkStatus(i.status) === WORK_STATUS.PENDING).length;
  const inReviewTotal = allItems.filter((i) => normalizeWorkStatus(i.status) === WORK_STATUS.IN_REVIEW).length;
  const acceptedTotal = allItems.filter((i) => normalizeWorkStatus(i.status) === WORK_STATUS.ACCEPTED).length;
  const declinedTotal = allItems.filter((i) => normalizeWorkStatus(i.status) === WORK_STATUS.DECLINED).length;

  const filterList = (list) =>
    statusFilter === 'all'
      ? list
      : list.filter((item) => normalizeWorkStatus(item.status) === statusFilter);

  const filteredArticles = filterList(articles);
  const filteredPoems = filterList(poems);
  const userRole = normalizeRole(currentUser?.role);

  const renderWorkCard = (item, kind) => {
    const isArt = kind === 'article';
    const key = `${kind}-${item.id}`;
    const normStatus = normalizeWorkStatus(item.status);
    const statusMeta = WORK_STATUS_META[normStatus] || WORK_STATUS_META.draft;
    const isReviewing = reviewingKey === key;
    const detailPath = isArt ? `/art-articles/${item.slug}` : `/poems/${item.slug}`;
    const editPath = isArt ? `/dashboard/art-articles/edit/${item.slug}` : `/dashboard/poems/edit/${item.slug}`;

    return (
      <div
        key={key}
        className="p-8 hover:bg-stone-50/50 dark:hover:bg-[#151515]/30 transition-colors"
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="flex-grow max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#8B5E3C]/10 dark:bg-[#C9A27C]/10 text-[#8B5E3C] dark:text-[#C9A27C]">
                {isArt ? item.category?.name || 'Artikel Seni' : WORK_TYPE_LABELS[item.work_type] || 'Puisi'}
              </span>
              <span className="text-xs text-stone-400">
                &bull; Penulis: <strong className="text-stone-600 dark:text-stone-300">{item.writer?.name || 'Pengguna'}</strong>
              </span>
              <span className="text-xs text-stone-400">
                &bull;{' '}
                {new Date(item.created_at).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>

            <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100 hover:text-[#8B5E3C] dark:hover:text-[#C9A27C] transition-colors mb-2">
              <Link to={detailPath}>{item.title}</Link>
            </h3>

            <p className="text-stone-500 dark:text-stone-400 text-sm italic font-serif line-clamp-2">
              &ldquo;{item.excerpt || 'Tidak ada ringkasan...'}&rdquo;
            </p>

            {item.review_note && (
              <div className="mt-3 inline-flex items-start gap-2 text-xs text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/40 px-3.5 py-2 rounded-xl mr-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Catatan Editor ({item.reviewer?.name || 'Editor'}):</strong> {item.review_note}
                </span>
              </div>
            )}

            {item.decision_note && (
              <div className="mt-3 inline-flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 px-3.5 py-2 rounded-xl">
                <MessageSquareWarning className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Keputusan Admin ({item.approver?.name || 'Admin'}):</strong> {item.decision_note}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            <Link
              to={detailPath}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-stone-50 dark:bg-[#151515] text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:border-[#8B5E3C] text-xs font-bold uppercase tracking-wider transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Baca
            </Link>

            {normStatus !== WORK_STATUS.ACCEPTED && (
              <button
                onClick={() => handleOpenReview(key, item.review_note)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {isReviewing
                  ? 'Batal'
                  : normStatus === WORK_STATUS.IN_REVIEW
                  ? 'Perbarui Catatan Review'
                  : 'Tinjau -> In Review'}
              </button>
            )}

            <Link
              to={editPath}
              className="p-2.5 bg-stone-50 dark:bg-[#151515] text-stone-600 dark:text-stone-400 hover:bg-[#8B5E3C] hover:text-white dark:hover:bg-[#C9A27C] dark:hover:text-[#1A1A1A] rounded-full transition-all border border-stone-200 dark:border-stone-800 shadow-sm"
              title="Edit Karya"
            >
              <Edit2 className="h-4 w-4" />
            </Link>

            <button
              onClick={() => (isArt ? handleDeleteArticle(item) : handleDeletePoem(item))}
              className="p-2.5 bg-stone-50 dark:bg-[#151515] text-stone-400 hover:bg-red-500 hover:text-white rounded-full transition-all border border-stone-200 dark:border-stone-800 shadow-sm cursor-pointer"
              title="Hapus Karya"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isReviewing && (
          <form
            onSubmit={(e) => handleSubmitReview(e, kind, item)}
            className="mt-5 p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/10 border border-sky-200 dark:border-sky-900/40 space-y-3"
          >
            <label className="block text-xs font-bold uppercase tracking-widest text-sky-900 dark:text-sky-200">
              Catatan Tinjauan Editor (Opsional — untuk Admin &amp; Penulis)
            </label>
            <textarea
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              rows={2}
              placeholder="Contoh: Bahasa rapi, tema sesuai, direkomendasikan untuk di-ACC Admin..."
              className="w-full bg-white dark:bg-[#151515] border border-sky-200 dark:border-stone-800 rounded-xl px-4 py-2.5 text-sm text-[#1A1A1A] dark:text-[#EAEAEA] focus:outline-none focus:border-sky-600"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingKey(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 dark:text-stone-300 bg-white dark:bg-[#151515] border border-stone-200 dark:border-stone-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-white bg-sky-600 hover:bg-sky-700 cursor-pointer"
              >
                Tandai In Review &amp; Teruskan ke Admin
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#0A0A0A] py-12 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-100">
                Panel Tinjauan Editor
              </h1>
              <span
                className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${
                  ROLE_BADGE_CLASSES[userRole]
                }`}
              >
                {ROLE_LABELS[userRole]}
              </span>
            </div>
            <p className="text-stone-500 dark:text-stone-400 text-sm">
              Baca dan tinjau karya Pengguna (<strong>Pending → In Review</strong>) sebelum keputusan akhir <strong>ACC / Declined</strong> oleh Admin.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {isAdmin(currentUser) && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 text-purple-700 dark:text-purple-300 px-5 py-3 rounded-full font-bold text-xs uppercase tracking-widest"
              >
                <Users className="h-4 w-4" />
                Keputusan Admin
              </Link>
            )}
            <Link
              to="/dashboard/art-articles/create"
              className="inline-flex items-center gap-2 bg-[#8B5E3C] hover:bg-[#704B30] dark:bg-[#C9A27C] dark:hover:bg-[#DEB887] text-white dark:text-[#1A1A1A] px-6 py-3 rounded-full font-bold text-xs uppercase tracking-widest transition-all shadow-md"
            >
              <Plus className="h-4 w-4" />
              Tulis Artikel Seni
            </Link>
          </div>
        </div>

        {feedback && (
          <div className="mb-8 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-5 py-3.5 rounded-2xl text-sm font-medium flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            {feedback}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl text-amber-600 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {pendingTotal}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Pending (Antrean)
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-sky-50 dark:bg-sky-950/30 rounded-xl text-sky-600 dark:text-sky-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {inReviewTotal}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                In Review (Admin)
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {acceptedTotal}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Accepted / Posted
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-stone-100 dark:border-stone-800 p-6 rounded-2xl shadow-sm flex items-center gap-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 rounded-xl text-rose-600 dark:text-rose-400">
              <XCircle className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-2xl font-bold font-sans text-stone-900 dark:text-stone-100">
                {declinedTotal}
              </span>
              <span className="text-xs text-stone-500 uppercase tracking-widest font-bold">
                Declined
              </span>
            </div>
          </div>
        </div>

        {/* Main Tabs */}
        <div className="flex flex-wrap gap-3 mb-6">
          <button
            onClick={() => setActiveTab('articles')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'articles'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <Palette className="w-4 h-4" />
            Artikel Seni ({articles.length})
          </button>

          <button
            onClick={() => setActiveTab('poems')}
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${
              activeTab === 'poems'
                ? 'bg-[#8B5E3C] text-white dark:bg-[#C9A27C] dark:text-[#1A1A1A] shadow-sm'
                : 'bg-white dark:bg-[#1A1A1A] text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Puisi &amp; Cerpen ({poems.length})
          </button>
        </div>

        {/* Shared Card List */}
        <div className="bg-white dark:bg-[#1A1A1A] rounded-[2rem] border border-stone-100 dark:border-stone-800 shadow-sm overflow-hidden">
          <div className="px-8 py-5 border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-[#151515] flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif font-bold text-stone-900 dark:text-stone-100 text-lg">
              {activeTab === 'articles' ? 'Tinjauan Artikel Seni' : 'Tinjauan Puisi & Cerpen'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { key: WORK_STATUS.PENDING, label: 'Pending' },
                { key: WORK_STATUS.IN_REVIEW, label: 'In Review' },
                { key: WORK_STATUS.ACCEPTED, label: 'Accepted / Posted' },
                { key: WORK_STATUS.DECLINED, label: 'Declined' },
                { key: 'all', label: 'Semua' },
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

          {activeTab === 'articles' ? (
            filteredArticles.length > 0 ? (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredArticles.map((article) => renderWorkCard(article, 'article'))}
              </div>
            ) : (
              <div className="p-16 text-center">
                <p className="text-stone-500 dark:text-stone-400 font-serif italic">
                  {loading ? 'Memuat antrean tinjauan...' : 'Tidak ada artikel seni pada filter status ini.'}
                </p>
              </div>
            )
          ) : filteredPoems.length > 0 ? (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {filteredPoems.map((poem) => renderWorkCard(poem, 'poem'))}
            </div>
          ) : (
            <div className="p-16 text-center">
              <p className="text-stone-500 dark:text-stone-400 font-serif italic">
                {loading ? 'Memuat antrean tinjauan...' : 'Tidak ada puisi atau cerpen pada filter status ini.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

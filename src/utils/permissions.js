export const ROLES = {
  ADMIN: 'admin',
  EDITOR: 'editor',
  USER: 'pengguna',
};

export const ROLE_LABELS = {
  admin: 'Admin',
  editor: 'Editor',
  pengguna: 'Pengguna',
};

export const ROLE_BADGE_CLASSES = {
  admin: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-300 dark:border-purple-800/50',
  editor: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800/50',
  pengguna: 'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700',
};

export const WORK_TYPES = {
  PUISI: 'puisi',
  CERPEN: 'cerpen',
};

export const WORK_TYPE_LABELS = {
  puisi: 'Puisi',
  cerpen: 'Cerpen',
  artikel_seni: 'Artikel Seni',
};

export const WORK_STATUS = {
  DRAFT: 'draft',
  PENDING: 'pending',
  IN_REVIEW: 'in_review',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  // Legacy aliases for compatibility
  PENDING_REVIEW: 'pending',
  PUBLISHED: 'accepted',
  REJECTED: 'declined',
};

export const ART_STATUS = WORK_STATUS;

export const WORK_STATUS_META = {
  accepted: {
    label: 'Accepted / Posted',
    shortLabel: 'Posted',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50',
  },
  published: {
    label: 'Accepted / Posted',
    shortLabel: 'Posted',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50',
  },
  in_review: {
    label: 'In Review (Editor)',
    shortLabel: 'In Review',
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800/50',
  },
  pending: {
    label: 'Pending / Menunggu',
    shortLabel: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50',
  },
  pending_review: {
    label: 'Pending / Menunggu',
    shortLabel: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50',
  },
  declined: {
    label: 'Declined',
    shortLabel: 'Declined',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50',
  },
  rejected: {
    label: 'Declined',
    shortLabel: 'Declined',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50',
  },
  draft: {
    label: 'Draf',
    shortLabel: 'Draf',
    badgeClass: 'bg-stone-100 text-stone-600 border border-stone-200 dark:bg-[#151515] dark:text-stone-400 dark:border-stone-800',
  },
};

export const ART_STATUS_META = WORK_STATUS_META;

export function normalizeWorkStatus(status) {
  if (status === 'published') return WORK_STATUS.ACCEPTED;
  if (status === 'pending_review') return WORK_STATUS.PENDING;
  if (status === 'rejected') return WORK_STATUS.DECLINED;
  return status || WORK_STATUS.DRAFT;
}

export function isWorkPublic(status) {
  return status === WORK_STATUS.ACCEPTED || status === 'published';
}

export function normalizeRole(role) {
  if (!role || role === 'user' || role === 'reader' || role === 'writer') {
    return ROLES.USER;
  }
  if (role === ROLES.ADMIN || role === ROLES.EDITOR || role === ROLES.USER) {
    return role;
  }
  return ROLES.USER;
}

export function hasRole(user, allowedRoles = []) {
  if (!user) return false;
  const currentRole = normalizeRole(user.role);
  return allowedRoles.includes(currentRole);
}

export function isAdmin(user) {
  return Boolean(user) && normalizeRole(user.role) === ROLES.ADMIN;
}

export function isEditor(user) {
  return Boolean(user) && normalizeRole(user.role) === ROLES.EDITOR;
}

export function isEditorOrAdmin(user) {
  return hasRole(user, [ROLES.EDITOR, ROLES.ADMIN]);
}

export function canPublishDirectly(user) {
  return isAdmin(user);
}

export function canPublishArtDirectly(user) {
  return isAdmin(user);
}

export function canEditArtArticle(user, article) {
  if (!user || !article) return false;
  if (isEditorOrAdmin(user)) return true;
  const ownerId = article.author_id ?? article.user_id;
  return Number(ownerId) === Number(user.id);
}

export function canDeleteArtArticle(user, article) {
  return canEditArtArticle(user, article);
}

export function canModeratePoem(user, poem) {
  if (!user || !poem) return false;
  if (isEditorOrAdmin(user)) return true;
  const ownerId = poem.author_id ?? poem.user_id;
  return Number(ownerId) === Number(user.id);
}

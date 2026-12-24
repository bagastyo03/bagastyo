<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ArtArticle;
use App\Models\ArtComment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ArtArticleController extends Controller
{
    private function formatArticle(ArtArticle $article, bool $includeComments = false): array
    {
        $article->loadMissing(['user', 'category', 'reviewer', 'approver', 'likes.user']);

        $likers = $article->likes
            ->map(fn ($like) => $like->user ? [
                'id' => $like->user->id,
                'name' => $like->user->name,
                'username' => $like->user->username,
                'avatar' => $like->user->avatar,
            ] : null)
            ->filter()
            ->values();

        $data = [
            'id' => $article->id,
            'user_id' => $article->user_id,
            'author_id' => $article->user_id,
            'category_id' => $article->category_id,
            'reviewed_by' => $article->reviewed_by,
            'approved_by' => $article->approved_by,
            'title' => $article->title,
            'slug' => $article->slug,
            'art_medium' => $article->art_medium ?? '',
            'cover_image' => $article->cover_image ?? '',
            'excerpt' => $article->excerpt ?? '',
            'content' => $article->content,
            'status' => $article->status,
            'review_note' => $article->review_note ?? '',
            'decision_note' => $article->decision_note ?? '',
            'views' => $article->views ?? 0,
            'reviewed_at' => $article->reviewed_at?->toISOString(),
            'approved_at' => $article->approved_at?->toISOString(),
            'published_at' => $article->published_at?->toISOString(),
            'created_at' => $article->created_at?->toISOString(),
            'updated_at' => $article->updated_at?->toISOString(),
            'writer' => $article->user ? [
                'id' => $article->user->id,
                'name' => $article->user->name,
                'username' => $article->user->username,
                'avatar' => $article->user->avatar,
                'bio' => $article->user->bio,
                'role' => $article->user->role,
            ] : null,
            'category' => $article->category ? [
                'id' => $article->category->id,
                'name' => $article->category->name,
                'slug' => $article->category->slug,
            ] : [
                'id' => 0,
                'name' => 'Artikel Seni',
                'slug' => 'artikel-seni',
            ],
            'reviewer' => $article->reviewer ? [
                'id' => $article->reviewer->id,
                'name' => $article->reviewer->name,
                'role' => $article->reviewer->role,
            ] : null,
            'approver' => $article->approver ? [
                'id' => $article->approver->id,
                'name' => $article->approver->name,
                'role' => $article->approver->role,
            ] : null,
            'likers' => $likers,
            'likes_count' => $likers->count(),
            'comments_count' => $article->comments()->count(),
        ];

        if ($includeComments) {
            $comments = $article->comments()
                ->with('user')
                ->latest()
                ->get()
                ->map(fn (ArtComment $comment) => [
                    'id' => $comment->id,
                    'article_id' => $comment->art_article_id,
                    'user_id' => $comment->user_id,
                    'content' => $comment->body,
                    'body' => $comment->body,
                    'created_at' => $comment->created_at?->toISOString(),
                    'user' => $comment->user ? [
                        'id' => $comment->user->id,
                        'name' => $comment->user->name,
                        'username' => $comment->user->username,
                        'avatar' => $comment->user->avatar,
                    ] : [
                        'id' => $comment->user_id,
                        'name' => 'Pengguna',
                    ],
                ])
                ->values();

            $data['comments'] = $comments;
        }

        return $data;
    }

    private function normalizeStatus(?string $raw): ?string
    {
        return match ($raw) {
            'published' => 'accepted',
            'pending_review' => 'pending',
            'rejected' => 'declined',
            default => $raw,
        };
    }

    private function resolveStatusForUser($user, ?string $requestedStatus): string
    {
        $normalized = $this->normalizeStatus($requestedStatus);
        if ($user->isAdmin()) {
            return in_array($normalized, ['draft', 'pending', 'in_review', 'accepted', 'declined'], true)
                ? $normalized
                : 'accepted';
        }
        if ($user->role === 'editor') {
            return in_array($normalized, ['draft', 'in_review'], true)
                ? $normalized
                : 'in_review';
        }

        return $normalized === 'draft' ? 'draft' : 'pending';
    }

    public function index()
    {
        $articles = ArtArticle::whereIn('status', ['accepted', 'published'])
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('published_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ArtArticle $article) => $this->formatArticle($article));

        return response()->json($articles);
    }

    public function all()
    {
        $articles = ArtArticle::with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ArtArticle $article) => $this->formatArticle($article));

        return response()->json($articles);
    }

    public function mine(Request $request)
    {
        $articles = ArtArticle::where('user_id', $request->user()->id)
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('updated_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ArtArticle $article) => $this->formatArticle($article));

        return response()->json($articles);
    }

    public function show(Request $request, string $slug)
    {
        $article = ArtArticle::where('slug', $slug)
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->firstOrFail();

        $viewer = $request->user('sanctum');
        $canViewUnpublished = $viewer && (
            $viewer->isEditorOrAdmin() || (int) $viewer->id === (int) $article->user_id
        );

        $isPublic = in_array($article->status, ['accepted', 'published'], true);
        if (! $isPublic && ! $canViewUnpublished) {
            return response()->json(['message' => 'Artikel seni tidak ditemukan.'], 404);
        }

        if ($isPublic) {
            $article->increment('views');
            $article->refresh();
        }

        return response()->json($this->formatArticle($article, true));
    }

    public function store(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category_id' => ['required', 'exists:art_categories,id'],
            'art_medium' => ['nullable', 'string', 'max:120'],
            'excerpt' => ['nullable', 'string', 'max:1000'],
            'content' => ['required', 'string'],
            'status' => ['nullable', 'in:draft,pending,in_review,accepted,declined,pending_review,published,rejected'],
            'cover_image_file' => ['nullable', 'image', 'max:4096'],
            'cover_image' => ['nullable', 'string', 'max:1000'],
        ]);

        $coverPath = null;
        if ($request->hasFile('cover_image_file')) {
            $path = $request->file('cover_image_file')->store('covers', 'public');
            $coverPath = '/storage/' . $path;
        } elseif (! empty($validated['cover_image'])) {
            $coverPath = trim($validated['cover_image']);
        }

        $baseSlug = Str::slug($validated['title']) ?: 'artikel-seni';
        $slug = $baseSlug;
        $counter = 1;
        while (ArtArticle::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter;
            $counter++;
        }

        $finalStatus = $this->resolveStatusForUser($user, $validated['status'] ?? null);
        $isEditorSubmitting = $finalStatus === 'in_review' && $user->role === 'editor';
        $isAdminPublishing = $finalStatus === 'accepted' && $user->isAdmin();

        $article = ArtArticle::create([
            'user_id' => $user->id,
            'category_id' => $validated['category_id'],
            'reviewed_by' => ($isEditorSubmitting || $isAdminPublishing) ? $user->id : null,
            'approved_by' => $isAdminPublishing ? $user->id : null,
            'title' => $validated['title'],
            'slug' => $slug,
            'art_medium' => $validated['art_medium'] ?? '',
            'cover_image' => $coverPath,
            'excerpt' => $validated['excerpt'] ?? '',
            'content' => $validated['content'],
            'status' => $finalStatus,
            'review_note' => null,
            'decision_note' => null,
            'views' => 0,
            'reviewed_at' => ($isEditorSubmitting || $isAdminPublishing) ? now() : null,
            'approved_at' => $isAdminPublishing ? now() : null,
            'published_at' => $isAdminPublishing ? now() : null,
        ]);

        return response()->json([
            'message' => 'Artikel seni berhasil disimpan.',
            'article' => $this->formatArticle($article, true),
        ], 201);
    }

    public function update(Request $request, ArtArticle $artArticle)
    {
        $user = $request->user();
        if (! $user->isEditorOrAdmin() && (int) $artArticle->user_id !== (int) $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki izin mengedit artikel seni ini.'], 403);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category_id' => ['required', 'exists:art_categories,id'],
            'art_medium' => ['nullable', 'string', 'max:120'],
            'excerpt' => ['nullable', 'string', 'max:1000'],
            'content' => ['required', 'string'],
            'status' => ['nullable', 'in:draft,pending,in_review,accepted,declined,pending_review,published,rejected'],
            'cover_image_file' => ['nullable', 'image', 'max:4096'],
            'cover_image' => ['nullable', 'string', 'max:1000'],
        ]);

        if ($request->hasFile('cover_image_file')) {
            if ($artArticle->cover_image && str_starts_with($artArticle->cover_image, '/storage/')) {
                Storage::disk('public')->delete(Str::after($artArticle->cover_image, '/storage/'));
            }
            $path = $request->file('cover_image_file')->store('covers', 'public');
            $artArticle->cover_image = '/storage/' . $path;
        } elseif ($request->has('cover_image')) {
            $incomingUrl = trim((string) ($validated['cover_image'] ?? ''));
            if ($incomingUrl !== '' || ! str_starts_with((string) $artArticle->cover_image, '/storage/')) {
                $artArticle->cover_image = $incomingUrl ?: null;
            }
        }

        $finalStatus = $this->resolveStatusForUser($user, $validated['status'] ?? $artArticle->status);
        $isResubmitting = $artArticle->status === 'declined' && $finalStatus === 'pending';
        $isAdminPublishing = $finalStatus === 'accepted' && $user->isAdmin();

        $artArticle->update([
            'title' => $validated['title'],
            'category_id' => $validated['category_id'],
            'art_medium' => $validated['art_medium'] ?? $artArticle->art_medium,
            'cover_image' => $artArticle->cover_image,
            'excerpt' => $validated['excerpt'] ?? $artArticle->excerpt,
            'content' => $validated['content'],
            'status' => $finalStatus,
            'decision_note' => $isResubmitting ? null : $artArticle->decision_note,
            'approved_by' => $isAdminPublishing ? ($artArticle->approved_by ?? $user->id) : $artArticle->approved_by,
            'approved_at' => $isAdminPublishing ? ($artArticle->approved_at ?? now()) : $artArticle->approved_at,
            'published_at' => $isAdminPublishing ? ($artArticle->published_at ?? now()) : $artArticle->published_at,
        ]);

        return response()->json([
            'message' => 'Artikel seni berhasil diperbarui.',
            'article' => $this->formatArticle($artArticle->fresh(), true),
        ]);
    }

    public function editorReview(Request $request, ArtArticle $artArticle)
    {
        $validated = $request->validate([
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $note = trim((string) ($validated['review_note'] ?? ''));

        $artArticle->update([
            'status' => 'in_review',
            'review_note' => $note !== '' ? $note : ($artArticle->review_note ?: null),
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return response()->json([
            'message' => 'Artikel seni telah ditinjau Editor dan diteruskan ke Admin (In Review).',
            'article' => $this->formatArticle($artArticle->fresh(), true),
        ]);
    }

    public function adminDecide(Request $request, ArtArticle $artArticle)
    {
        $validated = $request->validate([
            'status' => ['required', 'in:accepted,declined'],
            'decision_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $decision = $validated['status'];
        $note = trim((string) ($validated['decision_note'] ?? ''));

        if ($decision === 'declined' && $note === '') {
            return response()->json([
                'message' => 'Alasan penolakan wajib diisi saat menolak artikel seni (Declined).',
            ], 422);
        }

        $artArticle->update([
            'status' => $decision,
            'decision_note' => $note !== '' ? $note : null,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'published_at' => $decision === 'accepted' ? ($artArticle->published_at ?? now()) : null,
        ]);

        return response()->json([
            'message' => $decision === 'accepted'
                ? 'Artikel seni disetujui Admin (Accepted / Posted) dan kini tayang.'
                : 'Artikel seni ditolak Admin (Declined).',
            'article' => $this->formatArticle($artArticle->fresh(), true),
        ]);
    }

    public function review(Request $request, ArtArticle $artArticle)
    {
        $requested = $this->normalizeStatus($request->input('status'));
        if (in_array($requested, ['accepted', 'declined'], true) && $request->user()->isAdmin()) {
            return $this->adminDecide($request->merge(['status' => $requested, 'decision_note' => $request->input('decision_note', $request->input('review_note'))]), $artArticle);
        }

        return $this->editorReview($request, $artArticle);
    }

    public function destroy(Request $request, ArtArticle $artArticle)
    {
        $user = $request->user();
        if (! $user->isEditorOrAdmin() && (int) $artArticle->user_id !== (int) $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki izin menghapus artikel seni ini.'], 403);
        }

        if ($artArticle->cover_image && str_starts_with($artArticle->cover_image, '/storage/')) {
            Storage::disk('public')->delete(Str::after($artArticle->cover_image, '/storage/'));
        }

        $artArticle->delete();

        return response()->json([
            'message' => 'Artikel seni berhasil dihapus.',
        ]);
    }

    public function toggleLike(Request $request, ArtArticle $artArticle)
    {
        $user = $request->user();
        $existing = $artArticle->likes()->where('user_id', $user->id)->first();

        if ($existing) {
            $existing->delete();
            $isLiked = false;
        } else {
            $artArticle->likes()->create(['user_id' => $user->id]);
            $isLiked = true;
        }

        $formatted = $this->formatArticle($artArticle->fresh());

        return response()->json([
            'is_liked' => $isLiked,
            'likes_count' => $formatted['likes_count'],
            'likers' => $formatted['likers'],
        ]);
    }

    public function storeComment(Request $request, ArtArticle $artArticle)
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:1000'],
        ]);

        $comment = $artArticle->comments()->create([
            'user_id' => $request->user()->id,
            'body' => trim($validated['body']),
            'is_approved' => true,
        ]);
        $comment->load('user');

        return response()->json([
            'comment' => [
                'id' => $comment->id,
                'article_id' => $comment->art_article_id,
                'user_id' => $comment->user_id,
                'content' => $comment->body,
                'body' => $comment->body,
                'created_at' => $comment->created_at?->toISOString(),
                'user' => [
                    'id' => $comment->user->id,
                    'name' => $comment->user->name,
                    'username' => $comment->user->username,
                    'avatar' => $comment->user->avatar,
                ],
            ],
        ], 201);
    }

    public function destroyComment(Request $request, ArtComment $artComment)
    {
        $user = $request->user();
        if ((int) $artComment->user_id !== (int) $user->id && ! $user->isEditorOrAdmin()) {
            return response()->json(['message' => 'Tidak diizinkan menghapus komentar ini.'], 403);
        }

        $artComment->delete();

        return response()->json([
            'message' => 'Komentar berhasil dihapus.',
        ]);
    }
}

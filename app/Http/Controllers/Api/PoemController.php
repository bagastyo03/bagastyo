<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Comment;
use App\Models\Poem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PoemController extends Controller
{
    private function formatPoem(Poem $poem, bool $includeComments = false): array
    {
        $poem->loadMissing(['user', 'category', 'reviewer', 'approver', 'likes.user']);

        $likers = $poem->likes
            ->map(fn ($like) => $like->user ? [
                'id' => $like->user->id,
                'name' => $like->user->name,
                'username' => $like->user->username,
                'avatar' => $like->user->avatar,
            ] : null)
            ->filter()
            ->values();

        $data = [
            'id' => $poem->id,
            'user_id' => $poem->user_id,
            'author_id' => $poem->user_id,
            'category_id' => $poem->category_id,
            'work_type' => $poem->work_type ?: 'puisi',
            'reviewed_by' => $poem->reviewed_by,
            'approved_by' => $poem->approved_by,
            'title' => $poem->title,
            'slug' => $poem->slug,
            'excerpt' => $poem->excerpt ?? '',
            'content' => $poem->content,
            'cover_image' => $poem->cover_image ?? '',
            'status' => $poem->status,
            'review_note' => $poem->review_note ?? '',
            'decision_note' => $poem->decision_note ?? '',
            'views' => $poem->views ?? 0,
            'reviewed_at' => $poem->reviewed_at?->toISOString(),
            'approved_at' => $poem->approved_at?->toISOString(),
            'created_at' => $poem->created_at?->toISOString(),
            'updated_at' => $poem->updated_at?->toISOString(),
            'published_at' => $poem->published_at?->toISOString(),
            'writer' => $poem->user ? [
                'id' => $poem->user->id,
                'name' => $poem->user->name,
                'username' => $poem->user->username,
                'avatar' => $poem->user->avatar,
                'bio' => $poem->user->bio,
                'role' => $poem->user->role,
            ] : null,
            'category' => $poem->category ? [
                'id' => $poem->category->id,
                'name' => $poem->category->name,
                'slug' => $poem->category->slug,
            ] : [
                'id' => 0,
                'name' => 'Kategori',
                'slug' => 'kategori',
            ],
            'reviewer' => $poem->reviewer ? [
                'id' => $poem->reviewer->id,
                'name' => $poem->reviewer->name,
                'role' => $poem->reviewer->role,
            ] : null,
            'approver' => $poem->approver ? [
                'id' => $poem->approver->id,
                'name' => $poem->approver->name,
                'role' => $poem->approver->role,
            ] : null,
            'likers' => $likers,
            'likes_count' => $likers->count(),
            'comments_count' => $poem->comments()->count(),
        ];

        if ($includeComments) {
            $comments = $poem->comments()
                ->with('user')
                ->latest()
                ->get()
                ->map(fn (Comment $comment) => [
                    'id' => $comment->id,
                    'poem_id' => $comment->poem_id,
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
        $poems = Poem::whereIn('status', ['accepted', 'published'])
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('published_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Poem $poem) => $this->formatPoem($poem));

        return response()->json($poems);
    }

    public function all()
    {
        $poems = Poem::with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Poem $poem) => $this->formatPoem($poem));

        return response()->json($poems);
    }

    public function mine(Request $request)
    {
        $poems = Poem::where('user_id', $request->user()->id)
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->orderByDesc('updated_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Poem $poem) => $this->formatPoem($poem));

        return response()->json($poems);
    }

    public function show(Request $request, string $slug)
    {
        $poem = Poem::where('slug', $slug)
            ->with(['user', 'category', 'reviewer', 'approver', 'likes.user'])
            ->firstOrFail();

        $viewer = $request->user('sanctum');
        $canViewUnpublished = $viewer && (
            $viewer->isEditorOrAdmin() || (int) $viewer->id === (int) $poem->user_id
        );

        $isPublic = in_array($poem->status, ['accepted', 'published'], true);
        if (! $isPublic && ! $canViewUnpublished) {
            return response()->json(['message' => 'Karya tidak ditemukan.'], 404);
        }

        if ($isPublic) {
            $poem->increment('views');
            $poem->refresh();
        }

        return response()->json($this->formatPoem($poem, true));
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category_id' => ['required', 'exists:categories,id'],
            'work_type' => ['nullable', 'in:puisi,cerpen'],
            'content' => ['required', 'string'],
            'excerpt' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:draft,pending,in_review,accepted,declined,published,pending_review,rejected'],
            'cover_image' => ['nullable', 'image', 'max:4096'],
            'cover_image_url' => ['nullable', 'string', 'max:1000'],
        ]);

        $coverPath = null;
        if ($request->hasFile('cover_image')) {
            $path = $request->file('cover_image')->store('covers', 'public');
            $coverPath = '/storage/' . $path;
        } elseif (! empty($validated['cover_image_url'])) {
            $coverPath = trim($validated['cover_image_url']);
        }

        $baseSlug = Str::slug($validated['title']) ?: 'karya';
        $slug = $baseSlug;
        $counter = 1;
        while (Poem::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter;
            $counter++;
        }

        $status = $this->resolveStatusForUser($user, $validated['status'] ?? null);
        $isEditorSubmitting = $status === 'in_review' && $user->role === 'editor';
        $isAdminPublishing = $status === 'accepted' && $user->isAdmin();

        $poem = Poem::create([
            'user_id' => $user->id,
            'reviewed_by' => $isEditorSubmitting ? $user->id : ($isAdminPublishing ? $user->id : null),
            'approved_by' => $isAdminPublishing ? $user->id : null,
            'category_id' => $validated['category_id'],
            'work_type' => $validated['work_type'] ?? 'puisi',
            'title' => $validated['title'],
            'slug' => $slug,
            'content' => $validated['content'],
            'excerpt' => $validated['excerpt'] ?? '',
            'cover_image' => $coverPath,
            'status' => $status,
            'review_note' => null,
            'decision_note' => null,
            'views' => 0,
            'reviewed_at' => ($isEditorSubmitting || $isAdminPublishing) ? now() : null,
            'approved_at' => $isAdminPublishing ? now() : null,
            'published_at' => $isAdminPublishing ? now() : null,
        ]);

        return response()->json([
            'message' => 'Karya berhasil disimpan.',
            'poem' => $this->formatPoem($poem, true),
        ], 201);
    }

    public function update(Request $request, Poem $poem)
    {
        $user = $request->user();
        if (! $user->isEditorOrAdmin() && (int) $poem->user_id !== (int) $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki izin mengedit karya ini.'], 403);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category_id' => ['required', 'exists:categories,id'],
            'work_type' => ['nullable', 'in:puisi,cerpen'],
            'content' => ['required', 'string'],
            'excerpt' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:draft,pending,in_review,accepted,declined,published,pending_review,rejected'],
            'cover_image' => ['nullable', 'image', 'max:4096'],
            'cover_image_url' => ['nullable', 'string', 'max:1000'],
        ]);

        if ($request->hasFile('cover_image')) {
            if ($poem->cover_image && str_starts_with($poem->cover_image, '/storage/')) {
                Storage::disk('public')->delete(Str::after($poem->cover_image, '/storage/'));
            }
            $path = $request->file('cover_image')->store('covers', 'public');
            $poem->cover_image = '/storage/' . $path;
        } elseif ($request->has('cover_image_url')) {
            $incomingUrl = trim((string) ($validated['cover_image_url'] ?? ''));
            if ($incomingUrl !== '' || ! str_starts_with((string) $poem->cover_image, '/storage/')) {
                $poem->cover_image = $incomingUrl ?: null;
            }
        }

        $status = $this->resolveStatusForUser($user, $validated['status'] ?? $poem->status);
        $isResubmitting = $poem->status === 'declined' && $status === 'pending';
        $isAdminPublishing = $status === 'accepted' && $user->isAdmin();

        $poem->update([
            'title' => $validated['title'],
            'category_id' => $validated['category_id'],
            'work_type' => $validated['work_type'] ?? ($poem->work_type ?: 'puisi'),
            'content' => $validated['content'],
            'excerpt' => $validated['excerpt'] ?? $poem->excerpt,
            'cover_image' => $poem->cover_image,
            'status' => $status,
            'decision_note' => $isResubmitting ? null : $poem->decision_note,
            'approved_by' => $isAdminPublishing ? ($poem->approved_by ?? $user->id) : $poem->approved_by,
            'approved_at' => $isAdminPublishing ? ($poem->approved_at ?? now()) : $poem->approved_at,
            'published_at' => $isAdminPublishing ? ($poem->published_at ?? now()) : $poem->published_at,
        ]);

        return response()->json([
            'message' => 'Karya berhasil diperbarui.',
            'poem' => $this->formatPoem($poem->fresh(), true),
        ]);
    }

    public function editorReview(Request $request, Poem $poem)
    {
        $validated = $request->validate([
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $note = trim((string) ($validated['review_note'] ?? ''));

        $poem->update([
            'status' => 'in_review',
            'review_note' => $note !== '' ? $note : ($poem->review_note ?: null),
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return response()->json([
            'message' => 'Karya telah ditinjau Editor dan diteruskan ke Admin (In Review).',
            'poem' => $this->formatPoem($poem->fresh(), true),
        ]);
    }

    public function adminDecide(Request $request, Poem $poem)
    {
        $validated = $request->validate([
            'status' => ['required', 'in:accepted,declined'],
            'decision_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $decision = $validated['status'];
        $note = trim((string) ($validated['decision_note'] ?? ''));

        if ($decision === 'declined' && $note === '') {
            return response()->json([
                'message' => 'Alasan penolakan wajib diisi saat menolak karya (Declined).',
            ], 422);
        }

        $poem->update([
            'status' => $decision,
            'decision_note' => $note !== '' ? $note : null,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'published_at' => $decision === 'accepted' ? ($poem->published_at ?? now()) : null,
        ]);

        return response()->json([
            'message' => $decision === 'accepted'
                ? 'Karya disetujui Admin (Accepted / Posted) dan kini tayang.'
                : 'Karya ditolak Admin (Declined).',
            'poem' => $this->formatPoem($poem->fresh(), true),
        ]);
    }

    public function updateStatus(Request $request, Poem $poem)
    {
        $validated = $request->validate([
            'status' => ['required', 'in:draft,pending,in_review,accepted,declined,published'],
        ]);

        $status = $this->normalizeStatus($validated['status']);
        if (in_array($status, ['accepted', 'declined'], true) && ! $request->user()->isAdmin()) {
            return response()->json(['message' => 'Keputusan akhir Accepted / Declined hanya dapat dilakukan oleh Admin.'], 403);
        }

        $poem->update([
            'status' => $status,
            'reviewed_by' => $status === 'in_review' ? $request->user()->id : $poem->reviewed_by,
            'reviewed_at' => $status === 'in_review' ? now() : $poem->reviewed_at,
            'approved_by' => in_array($status, ['accepted', 'declined'], true) ? $request->user()->id : $poem->approved_by,
            'approved_at' => in_array($status, ['accepted', 'declined'], true) ? now() : $poem->approved_at,
            'published_at' => $status === 'accepted' ? ($poem->published_at ?? now()) : $poem->published_at,
        ]);

        return response()->json([
            'message' => 'Status karya diperbarui.',
            'poem' => $this->formatPoem($poem->fresh()),
        ]);
    }

    public function destroy(Request $request, Poem $poem)
    {
        $user = $request->user();
        if (! $user->isEditorOrAdmin() && (int) $poem->user_id !== (int) $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki izin menghapus cerita ini.'], 403);
        }

        if ($poem->cover_image && str_starts_with($poem->cover_image, '/storage/')) {
            Storage::disk('public')->delete(Str::after($poem->cover_image, '/storage/'));
        }

        $poem->delete();

        return response()->json([
            'message' => 'Cerita berhasil dihapus.',
        ]);
    }

    public function toggleLike(Request $request, Poem $poem)
    {
        $user = $request->user();
        $existing = $poem->likes()->where('user_id', $user->id)->first();

        if ($existing) {
            $existing->delete();
            $isLiked = false;
        } else {
            $poem->likes()->create(['user_id' => $user->id]);
            $isLiked = true;
        }

        $formatted = $this->formatPoem($poem->fresh());

        return response()->json([
            'is_liked' => $isLiked,
            'likes_count' => $formatted['likes_count'],
            'likers' => $formatted['likers'],
        ]);
    }

    public function storeComment(Request $request, Poem $poem)
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:1000'],
        ]);

        $comment = $poem->comments()->create([
            'user_id' => $request->user()->id,
            'body' => trim($validated['body']),
            'is_approved' => true,
        ]);
        $comment->load('user');

        return response()->json([
            'comment' => [
                'id' => $comment->id,
                'poem_id' => $comment->poem_id,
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

    public function destroyComment(Request $request, Comment $comment)
    {
        $user = $request->user();
        if ((int) $comment->user_id !== (int) $user->id && ! $user->isEditorOrAdmin()) {
            return response()->json(['message' => 'Tidak diizinkan menghapus komentar ini.'], 403);
        }

        $comment->delete();

        return response()->json([
            'message' => 'Komentar berhasil dihapus.',
        ]);
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('poems', 'work_type')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->string('work_type', 30)->default('puisi');
            });
        }
        if (! Schema::hasColumn('poems', 'reviewed_by')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            });
        }
        if (! Schema::hasColumn('poems', 'approved_by')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            });
        }
        if (! Schema::hasColumn('poems', 'review_note')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->text('review_note')->nullable();
            });
        }
        if (! Schema::hasColumn('poems', 'decision_note')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->text('decision_note')->nullable();
            });
        }
        if (! Schema::hasColumn('poems', 'reviewed_at')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->timestamp('reviewed_at')->nullable();
            });
        }
        if (! Schema::hasColumn('poems', 'approved_at')) {
            Schema::table('poems', function (Blueprint $table) {
                $table->timestamp('approved_at')->nullable();
            });
        }

        if (! Schema::hasColumn('art_articles', 'approved_by')) {
            Schema::table('art_articles', function (Blueprint $table) {
                $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            });
        }
        if (! Schema::hasColumn('art_articles', 'decision_note')) {
            Schema::table('art_articles', function (Blueprint $table) {
                $table->text('decision_note')->nullable();
            });
        }
        if (! Schema::hasColumn('art_articles', 'approved_at')) {
            Schema::table('art_articles', function (Blueprint $table) {
                $table->timestamp('approved_at')->nullable();
            });
        }

        // Backfill work_type='cerpen' for short-story categories
        $cerpenCategoryIds = DB::table('categories')
            ->whereIn('slug', ['cerpen', 'prosa', 'fiksi', 'cerita-pendek'])
            ->pluck('id');
        if ($cerpenCategoryIds->isNotEmpty()) {
            DB::table('poems')
                ->whereIn('category_id', $cerpenCategoryIds)
                ->update(['work_type' => 'cerpen']);
        }

        // Backfill statuses to new 3-role lifecycle: draft | pending | in_review | accepted | declined
        $adminId = DB::table('users')->where('role', 'admin')->orderBy('id')->value('id');

        DB::table('poems')
            ->where('status', 'published')
            ->update([
                'status' => 'accepted',
                'approved_at' => DB::raw('COALESCE(published_at, created_at)'),
                'approved_by' => $adminId,
            ]);

        DB::table('art_articles')
            ->where('status', 'published')
            ->update([
                'status' => 'accepted',
                'approved_at' => DB::raw('COALESCE(published_at, created_at)'),
                'approved_by' => $adminId,
            ]);

        DB::table('art_articles')
            ->where('status', 'pending_review')
            ->update(['status' => 'pending']);

        DB::table('art_articles')
            ->where('status', 'rejected')
            ->update(['status' => 'declined']);
    }

    public function down(): void
    {
        DB::table('poems')->where('status', 'accepted')->update(['status' => 'published']);
        DB::table('art_articles')->where('status', 'accepted')->update(['status' => 'published']);
        DB::table('art_articles')->where('status', 'pending')->update(['status' => 'pending_review']);
        DB::table('art_articles')->where('status', 'declined')->update(['status' => 'rejected']);

        Schema::table('poems', function (Blueprint $table) {
            if (Schema::hasColumn('poems', 'approved_by')) {
                $table->dropConstrainedForeignId('approved_by');
            }
            if (Schema::hasColumn('poems', 'reviewed_by')) {
                $table->dropConstrainedForeignId('reviewed_by');
            }
            foreach (['work_type', 'review_note', 'decision_note', 'reviewed_at', 'approved_at'] as $col) {
                if (Schema::hasColumn('poems', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('art_articles', function (Blueprint $table) {
            if (Schema::hasColumn('art_articles', 'approved_by')) {
                $table->dropConstrainedForeignId('approved_by');
            }
            foreach (['decision_note', 'approved_at'] as $col) {
                if (Schema::hasColumn('art_articles', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};

package com.moodtracer.app;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteConstraintException;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteException;
import android.database.sqlite.SQLiteStatement;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/**
 * Direct on-device SQLite backend for Moodtracer.
 *
 * Replaces the Python/Chaquopy/FastAPI/Uvicorn local HTTP server on Android.
 * Opens the exact existing SQLite files created by SQLAlchemy in getFilesDir():
 *   - moodtracer.db (daily_entries, tags, daily_entry_tags)
 *   - productivity.db (productivity_entries)
 *
 * Uses a single background executor so UI frames are never blocked and SQLite
 * writes are serialized without extra threads or lock contention.
 *
 * All immutability guarantees (no edit/delete of saved entries or referenced
 * tags, one entry per date, skip-only imports) are enforced both in code and
 * via SQLite BEFORE UPDATE / BEFORE DELETE triggers.
 */
@CapacitorPlugin(name = "MoodtracerDb")
public class MoodtracerDbPlugin extends Plugin {
    private static final String TAG = "MoodtracerDb";
    private static final TimeZone UTC = TimeZone.getTimeZone("UTC");
    private static final Pattern HEX_COLOR = Pattern.compile("^#[0-9A-Fa-f]{6}$");
    private static final Pattern ISO_DATE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Pattern ISO_MONTH = Pattern.compile("^\\d{4}-\\d{2}$");
    private static final int MAX_TITLE = 200;
    private static final int MAX_NOTES = 100_000;
    private static final int MIN_YEAR = 1900;
    private static final int MAX_YEAR = 2200;

    private static final String[] MOOD_LABELS = {
            "",
            "Terrible",
            "Very Bad",
            "Bad",
            "Low",
            "Below Average",
            "Okay",
            "Good",
            "Very Good",
            "Excellent",
            "Outstanding"
    };

    private static final String[] MOOD_COLORS = {
            "",
            "#B71C1C",
            "#D32F2F",
            "#E64A19",
            "#F57C00",
            "#FBC02D",
            "#DCE775",
            "#9CCC65",
            "#66BB6A",
            "#2EAD59",
            "#087F46"
    };

    private static final String[] MONTH_NAMES = {
            "",
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
    };

    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "moodtracer-db");
        t.setDaemon(true);
        return t;
    });

    private SQLiteDatabase moodDb;
    private SQLiteDatabase prodDb;

    // ---------------------------------------------------------------------
    // Lifecycle & Database Initialization
    // ---------------------------------------------------------------------

    private SQLiteDatabase getMoodDb() {
        if (moodDb == null || !moodDb.isOpen()) {
            File file = new File(getContext().getFilesDir(), "moodtracer.db");
            moodDb = openConfiguredDb(file);
            initMoodSchema(moodDb);
        }
        return moodDb;
    }

    private SQLiteDatabase getProdDb() {
        if (prodDb == null || !prodDb.isOpen()) {
            File file = new File(getContext().getFilesDir(), "productivity.db");
            prodDb = openConfiguredDb(file);
            initProdSchema(prodDb);
        }
        return prodDb;
    }

    private static SQLiteDatabase openConfiguredDb(File file) {
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        SQLiteDatabase db = SQLiteDatabase.openDatabase(
                file.getAbsolutePath(),
                null,
                SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.CREATE_IF_NECESSARY
        );
        try {
            db.enableWriteAheadLogging();
        } catch (Exception e) {
            Log.w(TAG, "WAL mode unavailable; continuing with default journal", e);
        }
        execPragma(db, "PRAGMA synchronous=NORMAL");
        execPragma(db, "PRAGMA busy_timeout=5000");
        execPragma(db, "PRAGMA cache_size=-8000");
        execPragma(db, "PRAGMA temp_store=MEMORY");
        execPragma(db, "PRAGMA foreign_keys=ON");
        return db;
    }

    private static void execPragma(SQLiteDatabase db, String sql) {
        Cursor c = null;
        try {
            c = db.rawQuery(sql, null);
            if (c != null) {
                c.moveToFirst();
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed pragma: " + sql, e);
        } finally {
            if (c != null) c.close();
        }
    }

    private static void initMoodSchema(SQLiteDatabase db) {
        db.beginTransactionNonExclusive();
        try {
            db.execSQL(
                    "CREATE TABLE IF NOT EXISTS daily_entries (" +
                            "id CHAR(32) NOT NULL, " +
                            "entry_date DATE NOT NULL, " +
                            "mood_score INTEGER NOT NULL, " +
                            "title TEXT, " +
                            "notes TEXT, " +
                            "created_at DATETIME NOT NULL, " +
                            "updated_at DATETIME NOT NULL, " +
                            "PRIMARY KEY (id), " +
                            "CONSTRAINT ck_daily_entries_mood_score CHECK (mood_score >= 1 AND mood_score <= 10), " +
                            "UNIQUE (entry_date)" +
                            ")"
            );
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_daily_entries_mood_score ON daily_entries (mood_score)");
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_daily_entries_entry_date_desc ON daily_entries (entry_date)");
            db.execSQL(
                    "CREATE TABLE IF NOT EXISTS tags (" +
                            "id CHAR(32) NOT NULL, " +
                            "name TEXT NOT NULL, " +
                            "color TEXT, " +
                            "created_at DATETIME NOT NULL, " +
                            "PRIMARY KEY (id), " +
                            "UNIQUE (name)" +
                            ")"
            );
            db.execSQL("CREATE UNIQUE INDEX IF NOT EXISTS ix_tags_name_lower ON tags (lower(name))");
            db.execSQL(
                    "CREATE TABLE IF NOT EXISTS daily_entry_tags (" +
                            "id CHAR(32) NOT NULL, " +
                            "daily_entry_id CHAR(32) NOT NULL, " +
                            "tag_id CHAR(32) NOT NULL, " +
                            "PRIMARY KEY (id), " +
                            "CONSTRAINT uq_daily_entry_tags_entry_tag UNIQUE (daily_entry_id, tag_id), " +
                            "FOREIGN KEY(daily_entry_id) REFERENCES daily_entries (id) ON DELETE CASCADE, " +
                            "FOREIGN KEY(tag_id) REFERENCES tags (id) ON DELETE CASCADE" +
                            ")"
            );
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_daily_entry_tags_entry_id ON daily_entry_tags (daily_entry_id)");
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_daily_entry_tags_tag_id ON daily_entry_tags (tag_id)");

            // Monthly tasks are an editable working list (no immutability triggers).
            db.execSQL(
                    "CREATE TABLE IF NOT EXISTS tasks (" +
                            "id CHAR(32) NOT NULL, " +
                            "month CHAR(7) NOT NULL, " +
                            "title TEXT NOT NULL, " +
                            "is_done INTEGER NOT NULL DEFAULT 0, " +
                            "completed_at DATETIME, " +
                            "created_at DATETIME NOT NULL, " +
                            "updated_at DATETIME NOT NULL, " +
                            "PRIMARY KEY (id), " +
                            "CONSTRAINT ck_tasks_is_done CHECK (is_done IN (0, 1))" +
                            ")"
            );
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_tasks_month ON tasks (month)");

            // Immutability triggers matching backend/app/immutability.py
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_daily_entries_immutable_update " +
                            "BEFORE UPDATE ON daily_entries " +
                            "BEGIN SELECT RAISE(ABORT, 'Mood entries are permanent and cannot be changed'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_daily_entries_immutable_delete " +
                            "BEFORE DELETE ON daily_entries " +
                            "BEGIN SELECT RAISE(ABORT, 'Mood entries are permanent and cannot be deleted'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_daily_entry_tags_immutable_update " +
                            "BEFORE UPDATE ON daily_entry_tags " +
                            "BEGIN SELECT RAISE(ABORT, 'Saved mood tags are permanent'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_daily_entry_tags_immutable_delete " +
                            "BEFORE DELETE ON daily_entry_tags " +
                            "BEGIN SELECT RAISE(ABORT, 'Saved mood tags are permanent'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_referenced_tags_immutable_update " +
                            "BEFORE UPDATE ON tags " +
                            "WHEN EXISTS (SELECT 1 FROM daily_entry_tags WHERE tag_id = OLD.id) " +
                            "BEGIN SELECT RAISE(ABORT, 'Tags used by saved mood entries are permanent'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_referenced_tags_immutable_delete " +
                            "BEFORE DELETE ON tags " +
                            "WHEN EXISTS (SELECT 1 FROM daily_entry_tags WHERE tag_id = OLD.id) " +
                            "BEGIN SELECT RAISE(ABORT, 'Tags used by saved mood entries are permanent'); END"
            );
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    private static void initProdSchema(SQLiteDatabase db) {
        db.beginTransactionNonExclusive();
        try {
            db.execSQL(
                    "CREATE TABLE IF NOT EXISTS productivity_entries (" +
                            "id CHAR(32) NOT NULL, " +
                            "entry_date DATE NOT NULL, " +
                            "score INTEGER NOT NULL, " +
                            "title TEXT, " +
                            "notes TEXT, " +
                            "created_at DATETIME NOT NULL, " +
                            "updated_at DATETIME NOT NULL, " +
                            "PRIMARY KEY (id), " +
                            "CONSTRAINT ck_productivity_entries_score CHECK (score >= 1 AND score <= 10), " +
                            "CONSTRAINT uq_productivity_entries_entry_date UNIQUE (entry_date)" +
                            ")"
            );
            db.execSQL("CREATE INDEX IF NOT EXISTS ix_productivity_entries_entry_date_desc ON productivity_entries (entry_date)");
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_productivity_entries_immutable_update " +
                            "BEFORE UPDATE ON productivity_entries " +
                            "BEGIN SELECT RAISE(ABORT, 'Productivity entries are permanent and cannot be changed'); END"
            );
            db.execSQL(
                    "CREATE TRIGGER IF NOT EXISTS trg_productivity_entries_immutable_delete " +
                            "BEFORE DELETE ON productivity_entries " +
                            "BEGIN SELECT RAISE(ABORT, 'Productivity entries are permanent and cannot be deleted'); END"
            );
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
    }

    @Override
    protected void handleOnDestroy() {
        executor.execute(() -> {
            closeQuietly(moodDb);
            moodDb = null;
            closeQuietly(prodDb);
            prodDb = null;
        });
        executor.shutdown();
        super.handleOnDestroy();
    }

    private static void closeQuietly(SQLiteDatabase db) {
        if (db != null && db.isOpen()) {
            try {
                db.close();
            } catch (Exception ignored) {
            }
        }
    }

    private static void closeQuietly(SQLiteStatement stmt) {
        if (stmt != null) {
            try {
                stmt.close();
            } catch (Exception ignored) {
            }
        }
    }

    private void runAsync(PluginCall call, ThrowingSupplier<JSObject> task) {
        if (executor.isShutdown()) {
            call.reject("Database unavailable", "503");
            return;
        }
        try {
            executor.execute(() -> {
                try {
                    JSObject result = task.get();
                    call.resolve(result);
                } catch (ApiException e) {
                    call.reject(e.getMessage(), String.valueOf(e.status));
                } catch (SQLiteConstraintException e) {
                    call.reject("Record conflicts with existing data", "409");
                } catch (SQLiteException e) {
                    Log.e(TAG, "SQLite error", e);
                    call.reject("Database error", "500");
                } catch (JSONException e) {
                    Log.e(TAG, "JSON error", e);
                    call.reject("Invalid data format", "400");
                } catch (Exception e) {
                    Log.e(TAG, "Unexpected error", e);
                    call.reject("Internal error", "500");
                }
            });
        } catch (java.util.concurrent.RejectedExecutionException e) {
            call.reject("Database unavailable", "503");
        }
    }

    @FunctionalInterface
    private interface ThrowingSupplier<T> {
        T get() throws Exception;
    }

    private static class ApiException extends Exception {
        final int status;

        ApiException(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    // ---------------------------------------------------------------------
    // Health
    // ---------------------------------------------------------------------

    @PluginMethod
    public void health(PluginCall call) {
        runAsync(call, () -> {
            Cursor c = getMoodDb().rawQuery("SELECT 1", null);
            try {
                c.moveToFirst();
            } finally {
                c.close();
            }
            JSObject out = new JSObject();
            out.put("status", "ok");
            out.put("database", "ok");
            return out;
        });
    }

    // ---------------------------------------------------------------------
    // Mood Entries
    // ---------------------------------------------------------------------

    @PluginMethod
    public void listEntries(PluginCall call) {
        runAsync(call, () -> {
            SQLiteDatabase db = getMoodDb();
            JSObject data = call.getData();
            String start = nullableString(data, "start");
            String end = nullableString(data, "end");
            String q = nullableString(data, "q");
            Integer mood = call.getInt("mood");
            String tag = nullableString(data, "tag");
            String tagId = nullableString(data, "tag_id");
            Boolean hasNotes = data.has("has_notes") && !data.isNull("has_notes")
                    ? data.getBoolean("has_notes") : null;
            int limit = clampInt(call.getInt("limit", 50), 1, 200);
            int offset = Math.max(0, call.getInt("offset", 0));
            String order = "asc".equalsIgnoreCase(nullableString(data, "order")) ? "ASC" : "DESC";

            if (start != null) validateDate(start);
            if (end != null) validateDate(end);
            if (start != null && end != null && start.compareTo(end) > 0) {
                throw new ApiException(400, "'start' must be on or before 'end'");
            }
            if (mood != null && (mood < 1 || mood > 10)) {
                throw new ApiException(400, "'mood' must be between 1 and 10");
            }

            List<String> where = new ArrayList<>();
            List<String> args = new ArrayList<>();

            if (start != null) {
                where.add("e.entry_date >= ?");
                args.add(start);
            }
            if (end != null) {
                where.add("e.entry_date <= ?");
                args.add(end);
            }
            if (mood != null) {
                where.add("e.mood_score = ?");
                args.add(String.valueOf(mood));
            }
            if (tag != null && !tag.trim().isEmpty()) {
                where.add("EXISTS (SELECT 1 FROM daily_entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.daily_entry_id = e.id AND lower(t.name) = ?)");
                args.add(tag.trim().toLowerCase(Locale.ROOT));
            }
            if (tagId != null && !tagId.trim().isEmpty()) {
                String dbTagId = toDbId(tagId);
                where.add("EXISTS (SELECT 1 FROM daily_entry_tags et WHERE et.daily_entry_id = e.id AND et.tag_id = ?)");
                args.add(dbTagId);
            }
            if (Boolean.TRUE.equals(hasNotes)) {
                where.add("e.notes IS NOT NULL");
            } else if (Boolean.FALSE.equals(hasNotes)) {
                where.add("e.notes IS NULL");
            }
            if (q != null && !q.trim().isEmpty()) {
                String pattern = "%" + escapeLike(q.trim().toLowerCase(Locale.ROOT)) + "%";
                where.add("(lower(COALESCE(e.title, '')) LIKE ? ESCAPE '\\' OR lower(COALESCE(e.notes, '')) LIKE ? ESCAPE '\\')");
                args.add(pattern);
                args.add(pattern);
            }

            String whereSql = where.isEmpty() ? "" : " WHERE " + join(where, " AND ");
            String[] argArr = args.toArray(new String[0]);

            int total = queryInt(db, "SELECT COUNT(*) FROM daily_entries e" + whereSql, argArr);

            List<String> pageArgs = new ArrayList<>(args);
            pageArgs.add(String.valueOf(limit));
            pageArgs.add(String.valueOf(offset));

            String sql = "SELECT e.id, e.entry_date, e.mood_score, e.title, e.notes, e.created_at, e.updated_at " +
                    "FROM daily_entries e" + whereSql +
                    " ORDER BY e.entry_date " + order + " LIMIT ? OFFSET ?";

            List<EntryRecord> rows = readEntries(db, sql, pageArgs.toArray(new String[0]));
            Map<String, List<TagRecord>> tagsMap = loadTagsForEntries(db, rows);

            JSArray items = new JSArray();
            for (EntryRecord row : rows) {
                items.put(entryToJson(row, tagsMap.get(row.rawId)));
            }

            JSObject out = new JSObject();
            out.put("items", items);
            out.put("total", total);
            out.put("limit", limit);
            out.put("offset", offset);
            return out;
        });
    }

    @PluginMethod
    public void getEntryByDate(PluginCall call) {
        runAsync(call, () -> {
            String date = validateDate(requireString(call.getData(), "date"));
            SQLiteDatabase db = getMoodDb();
            List<EntryRecord> rows = readEntries(
                    db,
                    "SELECT id, entry_date, mood_score, title, notes, created_at, updated_at " +
                            "FROM daily_entries WHERE entry_date = ?",
                    new String[]{date}
            );
            if (rows.isEmpty()) {
                JSObject out = new JSObject();
                out.put("found", false);
                out.put("entry", JSONObject.NULL);
                return out;
            }
            EntryRecord row = rows.get(0);
            Map<String, List<TagRecord>> tagsMap = loadTagsForEntries(db, rows);
            JSObject out = new JSObject();
            out.put("found", true);
            out.put("entry", entryToJson(row, tagsMap.get(row.rawId)));
            return out;
        });
    }

    @PluginMethod
    public void createEntry(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String entryDate = validateDate(requireString(data, "entry_date"));
            int score = requireStrictInt(data, "mood_score", 1, 10);
            String title = cleanText(nullableString(data, "title"), MAX_TITLE);
            String notes = cleanText(nullableString(data, "notes"), MAX_NOTES);

            Set<String> tagDbIds = new LinkedHashSet<>();
            JSONArray rawTagIds = data.optJSONArray("tag_ids");
            if (rawTagIds != null) {
                for (int i = 0; i < rawTagIds.length(); i++) {
                    String tid = rawTagIds.optString(i, null);
                    if (tid != null && !tid.trim().isEmpty()) {
                        tagDbIds.add(toDbId(tid));
                    }
                }
            }

            SQLiteDatabase db = getMoodDb();
            db.beginTransactionNonExclusive();
            String rawId = newDbId();
            String now = nowUtcDbString();
            List<TagRecord> resolvedTags = new ArrayList<>();
            try {
                if (queryInt(db, "SELECT COUNT(*) FROM daily_entries WHERE entry_date = ?", new String[]{entryDate}) > 0) {
                    throw new ApiException(409, "An entry already exists for " + entryDate);
                }

                if (!tagDbIds.isEmpty()) {
                    Map<String, TagRecord> found = new HashMap<>();
                    String placeholders = placeholders(tagDbIds.size());
                    String[] args = tagDbIds.toArray(new String[0]);
                    Cursor c = db.rawQuery(
                            "SELECT id, name, color, created_at FROM tags WHERE id IN (" + placeholders + ")",
                            args
                    );
                    try {
                        while (c.moveToNext()) {
                            TagRecord t = readTagRow(c);
                            found.put(t.rawId, t);
                        }
                    } finally {
                        c.close();
                    }
                    List<String> missing = new ArrayList<>();
                    for (String tid : tagDbIds) {
                        if (!found.containsKey(tid)) {
                            missing.add(fromDbId(tid));
                        } else {
                            resolvedTags.add(found.get(tid));
                        }
                    }
                    if (!missing.isEmpty()) {
                        throw new ApiException(400, "Unknown tag id(s): " + join(missing, ", "));
                    }
                    Collections.sort(resolvedTags, Comparator.comparing(t -> t.name));
                }

                db.execSQL(
                        "INSERT INTO daily_entries (id, entry_date, mood_score, title, notes, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                        new Object[]{rawId, entryDate, score, title, notes, now, now}
                );
                for (TagRecord t : resolvedTags) {
                    db.execSQL(
                            "INSERT INTO daily_entry_tags (id, daily_entry_id, tag_id) VALUES (?, ?, ?)",
                            new Object[]{newDbId(), rawId, t.rawId}
                    );
                }
                db.setTransactionSuccessful();
            } catch (SQLiteConstraintException e) {
                throw new ApiException(409, "An entry already exists for " + entryDate);
            } finally {
                db.endTransaction();
            }

            EntryRecord created = new EntryRecord(rawId, entryDate, score, title, notes, now, now);
            return entryToJson(created, resolvedTags);
        });
    }

    // ---------------------------------------------------------------------
    // Calendar (Single SQL Query per View!)
    // ---------------------------------------------------------------------

    @PluginMethod
    public void getWeek(PluginCall call) {
        runAsync(call, () -> {
            String date = validateDate(requireString(call.getData(), "date"));
            String weekStart = normalizeWeekStart(nullableString(call.getData(), "week_start"));
            int offset = "sunday".equals(weekStart) ? 6 : 0;
            int weekday = weekdayIndex(date);
            String start = addDays(date, -((weekday - offset + 7) % 7));
            String end = addDays(start, 6);

            SQLiteDatabase db = getMoodDb();
            Map<String, EntryRecord> entries = readEntriesByDate(db, start, end);
            Map<String, List<TagRecord>> tagsMap = loadTagsForEntries(db, new ArrayList<>(entries.values()));

            JSArray days = new JSArray();
            for (int i = 0; i < 7; i++) {
                String d = addDays(start, i);
                EntryRecord e = entries.get(d);
                days.put(dayCellToJson(d, e, true, e != null ? tagsMap.get(e.rawId) : null));
            }

            JSObject out = new JSObject();
            out.put("start_date", start);
            out.put("end_date", end);
            out.put("week_start", weekStart);
            out.put("days", days);
            out.put("stats", buildCalendarStats(entries.values(), 7));
            return out;
        });
    }

    @PluginMethod
    public void getMonth(PluginCall call) {
        runAsync(call, () -> {
            int year = requireYear(call.getData(), "year");
            int month = requireMonth(call.getData(), "month");
            String weekStart = normalizeWeekStart(nullableString(call.getData(), "week_start"));
            int offset = "sunday".equals(weekStart) ? 6 : 0;

            int daysInMonth = daysInMonth(year, month);
            String start = formatDate(year, month, 1);
            String end = formatDate(year, month, daysInMonth);
            int firstWeekday = weekdayIndex(start);
            int leadingBlanks = (firstWeekday - offset + 7) % 7;

            SQLiteDatabase db = getMoodDb();
            Map<String, EntryRecord> entries = readEntriesByDate(db, start, end);
            Map<String, List<TagRecord>> tagsMap = loadTagsForEntries(db, new ArrayList<>(entries.values()));

            JSArray days = new JSArray();
            for (int day = 1; day <= daysInMonth; day++) {
                String d = formatDate(year, month, day);
                EntryRecord e = entries.get(d);
                days.put(dayCellToJson(d, e, true, e != null ? tagsMap.get(e.rawId) : null));
            }

            JSObject out = new JSObject();
            out.put("year", year);
            out.put("month", month);
            out.put("week_start", weekStart);
            out.put("first_weekday", firstWeekday);
            out.put("leading_blanks", leadingBlanks);
            out.put("days_in_month", daysInMonth);
            out.put("days", days);
            out.put("stats", buildCalendarStats(entries.values(), daysInMonth));
            return out;
        });
    }

    @PluginMethod
    public void getYear(PluginCall call) {
        runAsync(call, () -> {
            int year = requireYear(call.getData(), "year");
            boolean leap = isLeapYear(year);
            int totalDays = leap ? 366 : 365;
            String start = formatDate(year, 1, 1);
            String end = formatDate(year, 12, 31);

            // Single lightweight query: no notes/tags fetched for the year grid!
            SQLiteDatabase db = getMoodDb();
            Map<String, EntryRecord> entries = new HashMap<>();
            Cursor c = db.rawQuery(
                    "SELECT id, entry_date, mood_score, title, " +
                            "CASE WHEN notes IS NOT NULL AND length(notes) > 0 THEN 1 ELSE 0 END " +
                            "FROM daily_entries WHERE entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC",
                    new String[]{start, end}
            );
            try {
                while (c.moveToNext()) {
                    String rawId = c.getString(0);
                    String ed = c.getString(1);
                    int score = c.getInt(2);
                    String title = c.isNull(3) ? null : c.getString(3);
                    boolean hasNotes = c.getInt(4) != 0;
                    EntryRecord rec = new EntryRecord(rawId, ed, score, title, hasNotes ? "1" : null, "", "");
                    entries.put(ed, rec);
                }
            } finally {
                c.close();
            }

            JSArray months = new JSArray();
            JSArray monthAverages = new JSArray();

            for (int month = 1; month <= 12; month++) {
                int dim = daysInMonth(year, month);
                String mStart = formatDate(year, month, 1);
                JSArray days = new JSArray();
                int sum = 0;
                int count = 0;
                for (int day = 1; day <= dim; day++) {
                    String d = formatDate(year, month, day);
                    EntryRecord e = entries.get(d);
                    if (e != null) {
                        sum += e.moodScore;
                        count++;
                    }
                    days.put(dayCellToJson(d, e, false, null));
                }
                JSObject mObj = new JSObject();
                mObj.put("month", month);
                mObj.put("month_name", MONTH_NAMES[month]);
                mObj.put("days_in_month", dim);
                mObj.put("leading_blanks", weekdayIndex(mStart));
                mObj.put("days", days);
                months.put(mObj);

                JSObject ma = new JSObject();
                ma.put("month", month);
                ma.put("month_name", MONTH_NAMES[month]);
                ma.put("average", count > 0 ? round2((double) sum / count) : JSONObject.NULL);
                ma.put("recorded_days", count);
                monthAverages.put(ma);
            }

            JSObject stats = buildCalendarStats(entries.values(), totalDays);
            stats.remove("missing_days");
            stats.put("monthly_averages", monthAverages);

            JSObject out = new JSObject();
            out.put("year", year);
            out.put("is_leap_year", leap);
            out.put("total_days", totalDays);
            out.put("months", months);
            out.put("stats", stats);
            return out;
        });
    }

    // ---------------------------------------------------------------------
    // Analytics (Single-Pass SQL Queries!)
    // ---------------------------------------------------------------------

    @PluginMethod
    public void getSummary(PluginCall call) {
        runAsync(call, () -> {
            String today = validateDate(requireString(call.getData(), "today"));
            int year = Integer.parseInt(today.substring(0, 4));
            int month = Integer.parseInt(today.substring(5, 7));
            String mStart = formatDate(year, month, 1);
            String mEnd = formatDate(year, month, daysInMonth(year, month));
            String yStart = formatDate(year, 1, 1);
            String yEnd = formatDate(year, 12, 31);

            SQLiteDatabase db = getMoodDb();
            List<String> allDates = new ArrayList<>();
            int monthSum = 0, monthCount = 0;
            int yearSum = 0, yearCount = 0;
            boolean recordedToday = false;
            int maxScore = -1, minScore = 11;
            List<String> maxDates = new ArrayList<>();
            List<String> minDates = new ArrayList<>();

            // Scan all entries. Streaks, totals and best/lowest span every year;
            // month/year averages are filtered below. (Bounding to one year broke
            // streaks and all-time stats.)
            Cursor c = db.rawQuery(
                    "SELECT entry_date, mood_score FROM daily_entries ORDER BY entry_date ASC",
                    null
            );
            try {
                while (c.moveToNext()) {
                    String d = c.getString(0);
                    int s = c.getInt(1);
                    allDates.add(d);
                    if (d.equals(today)) recordedToday = true;
                    if (d.compareTo(yStart) >= 0 && d.compareTo(yEnd) <= 0) {
                        yearSum += s;
                        yearCount++;
                    }
                    if (d.compareTo(mStart) >= 0 && d.compareTo(mEnd) <= 0) {
                        monthSum += s;
                        monthCount++;
                    }
                    if (s > maxScore) {
                        maxScore = s;
                        maxDates.clear();
                        maxDates.add(d);
                    } else if (s == maxScore) {
                        maxDates.add(d);
                    }
                    if (s < minScore) {
                        minScore = s;
                        minDates.clear();
                        minDates.add(d);
                    } else if (s == minScore) {
                        minDates.add(d);
                    }
                }
            } finally {
                c.close();
            }

            StreakResult streak = computeStreaks(allDates, today);

            JSObject out = new JSObject();
            out.put("today", today);
            out.put("recorded_today", recordedToday);
            out.put("month_average", monthCount > 0 ? round2((double) monthSum / monthCount) : JSONObject.NULL);
            out.put("year_average", yearCount > 0 ? round2((double) yearSum / yearCount) : JSONObject.NULL);
            out.put("total_recorded_days", allDates.size());
            out.put("best_day", maxScore >= 1 ? daySummaryToJson(maxScore, maxDates) : JSONObject.NULL);
            out.put("lowest_day", minScore <= 10 ? daySummaryToJson(minScore, minDates) : JSONObject.NULL);
            out.put("current_streak", streak.current);
            out.put("longest_streak", streak.longest);
            out.put("last_recorded_date", streak.lastDate != null ? streak.lastDate : JSONObject.NULL);
            return out;
        });
    }

    @PluginMethod
    public void getDistribution(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String start = nullableString(data, "start");
            String end = nullableString(data, "end");
            Integer year = data.has("year") && !data.isNull("year") ? data.getInt("year") : null;
            if (year != null) {
                if (year < MIN_YEAR || year > MAX_YEAR) {
                    throw new ApiException(400, "'year' out of range");
                }
                start = formatDate(year, 1, 1);
                end = formatDate(year, 12, 31);
            }
            if (start != null) validateDate(start);
            if (end != null) validateDate(end);
            if (start != null && end != null && start.compareTo(end) > 0) {
                throw new ApiException(400, "'start' must be on or before 'end'");
            }

            List<String> where = new ArrayList<>();
            List<String> args = new ArrayList<>();
            if (start != null) {
                where.add("entry_date >= ?");
                args.add(start);
            }
            if (end != null) {
                where.add("entry_date <= ?");
                args.add(end);
            }
            String whereSql = where.isEmpty() ? "" : " WHERE " + join(where, " AND ");
            int[] counts = new int[11];
            int total = 0;
            int sum = 0;
            Cursor c = getMoodDb().rawQuery(
                    "SELECT mood_score, COUNT(*) FROM daily_entries" + whereSql + " GROUP BY mood_score",
                    args.toArray(new String[0])
            );
            try {
                while (c.moveToNext()) {
                    int s = c.getInt(0);
                    int cnt = c.getInt(1);
                    if (s >= 1 && s <= 10) {
                        counts[s] = cnt;
                        total += cnt;
                        sum += s * cnt;
                    }
                }
            } finally {
                c.close();
            }

            JSObject out = new JSObject();
            out.put("total_recorded_days", total);
            out.put("levels", buildLevelsArray(counts, total));
            out.put("average", total > 0 ? round2((double) sum / total) : JSONObject.NULL);
            out.put("start", start != null ? start : JSONObject.NULL);
            out.put("end", end != null ? end : JSONObject.NULL);
            return out;
        });
    }

    @PluginMethod
    public void getTrends(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            int days = data.has("days") && !data.isNull("days") ? data.getInt("days") : 30;
            String today = validateDate(requireString(data, "today"));
            if (days < 1 || days > 3660) {
                throw new ApiException(400, "'days' must be between 1 and 3660");
            }
            String start = addDays(today, -(days - 1));
            JSArray points = new JSArray();
            int count = 0;
            int sum = 0;
            int high = -1;
            int low = 11;

            Cursor c = getMoodDb().rawQuery(
                    "SELECT entry_date, mood_score FROM daily_entries " +
                            "WHERE entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC",
                    new String[]{start, today}
            );
            try {
                while (c.moveToNext()) {
                    String d = c.getString(0);
                    int s = c.getInt(1);
                    JSObject pt = new JSObject();
                    pt.put("date", d);
                    pt.put("mood_score", s);
                    pt.put("mood_label", MOOD_LABELS[s]);
                    pt.put("mood_color", MOOD_COLORS[s]);
                    points.put(pt);
                    count++;
                    sum += s;
                    if (s > high) high = s;
                    if (s < low) low = s;
                }
            } finally {
                c.close();
            }

            JSObject out = new JSObject();
            out.put("days", days);
            out.put("start", start);
            out.put("end", today);
            out.put("points", points);
            out.put("recorded_days", count);
            out.put("average", count > 0 ? round2((double) sum / count) : JSONObject.NULL);
            out.put("highest", count > 0 ? high : JSONObject.NULL);
            out.put("lowest", count > 0 ? low : JSONObject.NULL);
            return out;
        });
    }

    @PluginMethod
    public void getMonthlyComparison(PluginCall call) {
        runAsync(call, () -> {
            int year = requireYear(call.getData(), "year");
            String start = formatDate(year, 1, 1);
            String end = formatDate(year, 12, 31);

            int[] sums = new int[13];
            int[] counts = new int[13];
            int[] highs = new int[13];
            int[] lows = new int[13];
            for (int m = 1; m <= 12; m++) {
                highs[m] = -1;
                lows[m] = 11;
            }

            Cursor c = getMoodDb().rawQuery(
                    "SELECT entry_date, mood_score FROM daily_entries " +
                            "WHERE entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC",
                    new String[]{start, end}
            );
            try {
                while (c.moveToNext()) {
                    String d = c.getString(0);
                    int s = c.getInt(1);
                    int m = Integer.parseInt(d.substring(5, 7));
                    sums[m] += s;
                    counts[m]++;
                    if (s > highs[m]) highs[m] = s;
                    if (s < lows[m]) lows[m] = s;
                }
            } finally {
                c.close();
            }

            JSArray months = new JSArray();
            for (int m = 1; m <= 12; m++) {
                JSObject mo = new JSObject();
                mo.put("month", m);
                mo.put("month_name", MONTH_NAMES[m]);
                mo.put("average", counts[m] > 0 ? round2((double) sums[m] / counts[m]) : JSONObject.NULL);
                mo.put("recorded_days", counts[m]);
                mo.put("total_days", daysInMonth(year, m));
                mo.put("highest", counts[m] > 0 ? highs[m] : JSONObject.NULL);
                mo.put("lowest", counts[m] > 0 ? lows[m] : JSONObject.NULL);
                months.put(mo);
            }

            JSObject out = new JSObject();
            out.put("year", year);
            out.put("months", months);
            return out;
        });
    }

    @PluginMethod
    public void getConsistency(PluginCall call) {
        runAsync(call, () -> {
            String start = validateDate(requireString(call.getData(), "start"));
            String end = validateDate(requireString(call.getData(), "end"));
            if (start.compareTo(end) > 0) {
                throw new ApiException(400, "'start' must be on or before 'end'");
            }
            int totalDays = daysBetween(start, end) + 1;
            int recorded = queryInt(
                    getMoodDb(),
                    "SELECT COUNT(*) FROM daily_entries WHERE entry_date >= ? AND entry_date <= ?",
                    new String[]{start, end}
            );
            JSObject out = new JSObject();
            out.put("start", start);
            out.put("end", end);
            out.put("total_days", totalDays);
            out.put("recorded_days", recorded);
            out.put("missing_days", totalDays - recorded);
            out.put("checkin_percentage", round1((double) recorded / totalDays * 100.0));
            return out;
        });
    }

    // ---------------------------------------------------------------------
    // Tags
    // ---------------------------------------------------------------------

    @PluginMethod
    public void listTags(PluginCall call) {
        runAsync(call, () -> {
            JSArray items = new JSArray();
            Cursor c = getMoodDb().rawQuery(
                    "SELECT t.id, t.name, t.color, t.created_at, COUNT(et.daily_entry_id) " +
                            "FROM tags t LEFT JOIN daily_entry_tags et ON et.tag_id = t.id " +
                            "GROUP BY t.id ORDER BY lower(t.name) ASC",
                    null
            );
            try {
                while (c.moveToNext()) {
                    JSObject obj = new JSObject();
                    obj.put("id", fromDbId(c.getString(0)));
                    obj.put("name", c.getString(1));
                    obj.put("color", c.isNull(2) ? JSONObject.NULL : c.getString(2));
                    obj.put("created_at", formatTimestamp(c.getString(3)));
                    obj.put("entry_count", c.getInt(4));
                    items.put(obj);
                }
            } finally {
                c.close();
            }
            JSObject out = new JSObject();
            out.put("items", items);
            return out;
        });
    }

    @PluginMethod
    public void createTag(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String name = normalizeTagName(requireString(data, "name"));
            String color = normalizeHexColor(nullableString(data, "color"));
            SQLiteDatabase db = getMoodDb();

            if (queryInt(db, "SELECT COUNT(*) FROM tags WHERE lower(name) = ?",
                    new String[]{name.toLowerCase(Locale.ROOT)}) > 0) {
                throw new ApiException(409, "A tag named '" + name + "' already exists");
            }

            String rawId = newDbId();
            String now = nowUtcDbString();
            try {
                db.execSQL(
                        "INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)",
                        new Object[]{rawId, name, color, now}
                );
            } catch (SQLiteConstraintException e) {
                throw new ApiException(409, "A tag named '" + name + "' already exists");
            }

            JSObject obj = new JSObject();
            obj.put("id", fromDbId(rawId));
            obj.put("name", name);
            obj.put("color", color != null ? color : JSONObject.NULL);
            obj.put("created_at", formatTimestamp(now));
            return obj;
        });
    }

    @PluginMethod
    public void updateTag(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String dbTagId = toDbId(requireString(data, "id"));
            SQLiteDatabase db = getMoodDb();

            TagRecord tag = getTagOrThrow(db, dbTagId);
            ensureTagUnused(db, dbTagId);

            String nextName = tag.name;
            if (data.has("name") && !data.isNull("name")) {
                nextName = normalizeTagName(data.getString("name"));
                if (queryInt(db, "SELECT COUNT(*) FROM tags WHERE lower(name) = ? AND id != ?",
                        new String[]{nextName.toLowerCase(Locale.ROOT), dbTagId}) > 0) {
                    throw new ApiException(409, "A tag named '" + nextName + "' already exists");
                }
            }
            String nextColor = tag.color;
            if (data.has("color")) {
                nextColor = normalizeHexColor(nullableString(data, "color"));
            }

            try {
                db.execSQL(
                        "UPDATE tags SET name = ?, color = ? WHERE id = ?",
                        new Object[]{nextName, nextColor, dbTagId}
                );
            } catch (SQLiteConstraintException e) {
                throw new ApiException(409, "A tag with that name already exists");
            }

            JSObject obj = new JSObject();
            obj.put("id", fromDbId(dbTagId));
            obj.put("name", nextName);
            obj.put("color", nextColor != null ? nextColor : JSONObject.NULL);
            obj.put("created_at", formatTimestamp(tag.createdAt));
            return obj;
        });
    }

    @PluginMethod
    public void deleteTag(PluginCall call) {
        runAsync(call, () -> {
            String dbTagId = toDbId(requireString(call.getData(), "id"));
            SQLiteDatabase db = getMoodDb();
            getTagOrThrow(db, dbTagId);
            ensureTagUnused(db, dbTagId);
            db.execSQL("DELETE FROM tags WHERE id = ?", new Object[]{dbTagId});
            return new JSObject();
        });
    }

    // ---------------------------------------------------------------------
    // Monthly Tasks (Editable list stored in moodtracer.db)
    // ---------------------------------------------------------------------

    @PluginMethod
    public void listTasks(PluginCall call) {
        runAsync(call, () -> {
            String month = validateMonth(requireString(call.getData(), "month"));
            JSArray items = new JSArray();
            Cursor c = getMoodDb().rawQuery(
                    "SELECT id, month, title, is_done, completed_at, created_at, updated_at " +
                            "FROM tasks WHERE month = ? ORDER BY is_done ASC, created_at ASC, lower(title) ASC",
                    new String[]{month}
            );
            try {
                while (c.moveToNext()) {
                    items.put(taskRowToJson(c));
                }
            } finally {
                c.close();
            }
            JSObject out = new JSObject();
            out.put("month", month);
            out.put("items", items);
            return out;
        });
    }

    @PluginMethod
    public void createTask(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String month = validateMonth(requireString(data, "month"));
            String title = cleanText(requireString(data, "title"), MAX_TITLE);
            if (title == null) throw new ApiException(400, "'title' is required");
            String rawId = newDbId();
            String now = nowUtcDbString();
            getMoodDb().execSQL(
                    "INSERT INTO tasks (id, month, title, is_done, completed_at, created_at, updated_at) " +
                            "VALUES (?, ?, ?, 0, NULL, ?, ?)",
                    new Object[]{rawId, month, title, now, now}
            );
            JSObject out = new JSObject();
            out.put("id", fromDbId(rawId));
            out.put("month", month);
            out.put("title", title);
            out.put("is_done", false);
            out.put("completed_at", JSONObject.NULL);
            out.put("created_at", formatTimestamp(now));
            out.put("updated_at", formatTimestamp(now));
            return out;
        });
    }

    @PluginMethod
    public void setTaskDone(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String dbTaskId = toDbId(requireString(data, "id"));
            if (!data.has("is_done") || data.isNull("is_done")) {
                throw new ApiException(400, "'is_done' is required");
            }
            boolean done = data.getBoolean("is_done");
            SQLiteDatabase db = getMoodDb();
            String now = nowUtcDbString();
            db.beginTransactionNonExclusive();
            try {
                if (queryInt(db, "SELECT COUNT(*) FROM tasks WHERE id = ?", new String[]{dbTaskId}) == 0) {
                    throw new ApiException(404, "Task not found");
                }
                db.execSQL(
                        "UPDATE tasks SET is_done = ?, completed_at = ?, updated_at = ? WHERE id = ?",
                        new Object[]{done ? 1 : 0, done ? now : null, now, dbTaskId}
                );
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            Cursor c = db.rawQuery(
                    "SELECT id, month, title, is_done, completed_at, created_at, updated_at FROM tasks WHERE id = ?",
                    new String[]{dbTaskId}
            );
            try {
                if (!c.moveToNext()) throw new ApiException(404, "Task not found");
                return taskRowToJson(c);
            } finally {
                c.close();
            }
        });
    }

    @PluginMethod
    public void deleteTask(PluginCall call) {
        runAsync(call, () -> {
            String dbTaskId = toDbId(requireString(call.getData(), "id"));
            SQLiteDatabase db = getMoodDb();
            if (queryInt(db, "SELECT COUNT(*) FROM tasks WHERE id = ?", new String[]{dbTaskId}) == 0) {
                throw new ApiException(404, "Task not found");
            }
            db.execSQL("DELETE FROM tasks WHERE id = ?", new Object[]{dbTaskId});
            return new JSObject();
        });
    }

    // ---------------------------------------------------------------------
    // Productivity Entries (Separate productivity.db)
    // ---------------------------------------------------------------------

    @PluginMethod
    public void listProductivityEntries(PluginCall call) {
        runAsync(call, () -> {
            String start = nullableString(call.getData(), "start");
            String end = nullableString(call.getData(), "end");
            int limit = clampInt(call.getInt("limit", 200), 1, 500);
            int offset = Math.max(0, call.getInt("offset", 0));

            if (start != null) validateDate(start);
            if (end != null) validateDate(end);
            if (start != null && end != null && start.compareTo(end) > 0) {
                throw new ApiException(400, "'start' must be on or before 'end'");
            }

            List<String> where = new ArrayList<>();
            List<String> args = new ArrayList<>();
            if (start != null) {
                where.add("entry_date >= ?");
                args.add(start);
            }
            if (end != null) {
                where.add("entry_date <= ?");
                args.add(end);
            }
            String whereSql = where.isEmpty() ? "" : " WHERE " + join(where, " AND ");
            SQLiteDatabase db = getProdDb();
            int total = queryInt(db, "SELECT COUNT(*) FROM productivity_entries" + whereSql, args.toArray(new String[0]));

            List<String> pageArgs = new ArrayList<>(args);
            pageArgs.add(String.valueOf(limit));
            pageArgs.add(String.valueOf(offset));

            JSArray items = new JSArray();
            Cursor c = db.rawQuery(
                    "SELECT id, entry_date, score, title, notes, created_at, updated_at " +
                            "FROM productivity_entries" + whereSql +
                            " ORDER BY entry_date DESC LIMIT ? OFFSET ?",
                    pageArgs.toArray(new String[0])
            );
            try {
                while (c.moveToNext()) {
                    items.put(prodRowToJson(c));
                }
            } finally {
                c.close();
            }

            JSObject out = new JSObject();
            out.put("items", items);
            out.put("total", total);
            out.put("limit", limit);
            out.put("offset", offset);
            return out;
        });
    }

    @PluginMethod
    public void getProductivityEntryByDate(PluginCall call) {
        runAsync(call, () -> {
            String date = validateDate(requireString(call.getData(), "date"));
            Cursor c = getProdDb().rawQuery(
                    "SELECT id, entry_date, score, title, notes, created_at, updated_at " +
                            "FROM productivity_entries WHERE entry_date = ?",
                    new String[]{date}
            );
            try {
                JSObject out = new JSObject();
                if (!c.moveToNext()) {
                    out.put("found", false);
                    out.put("entry", JSONObject.NULL);
                } else {
                    out.put("found", true);
                    out.put("entry", prodRowToJson(c));
                }
                return out;
            } finally {
                c.close();
            }
        });
    }

    @PluginMethod
    public void createProductivityEntry(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String entryDate = validateDate(requireString(data, "entry_date"));
            int score = requireStrictInt(data, "score", 1, 10);
            String title = cleanText(nullableString(data, "title"), MAX_TITLE);
            String notes = cleanText(nullableString(data, "notes"), MAX_NOTES);

            SQLiteDatabase db = getProdDb();
            String rawId = newDbId();
            String now = nowUtcDbString();
            db.beginTransactionNonExclusive();
            try {
                if (queryInt(db, "SELECT COUNT(*) FROM productivity_entries WHERE entry_date = ?",
                        new String[]{entryDate}) > 0) {
                    throw new ApiException(409, "A productivity entry already exists for " + entryDate);
                }
                db.execSQL(
                        "INSERT INTO productivity_entries (id, entry_date, score, title, notes, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                        new Object[]{rawId, entryDate, score, title, notes, now, now}
                );
                db.setTransactionSuccessful();
            } catch (SQLiteConstraintException e) {
                throw new ApiException(409, "A productivity entry already exists for " + entryDate);
            } finally {
                db.endTransaction();
            }

            JSObject obj = new JSObject();
            obj.put("id", fromDbId(rawId));
            obj.put("entry_date", entryDate);
            obj.put("score", score);
            obj.put("title", title != null ? title : JSONObject.NULL);
            obj.put("notes", notes != null ? notes : JSONObject.NULL);
            obj.put("created_at", formatTimestamp(now));
            obj.put("updated_at", formatTimestamp(now));
            return obj;
        });
    }

    // ---------------------------------------------------------------------
    // Export / Import Backup
    // ---------------------------------------------------------------------

    @PluginMethod
    public void exportData(PluginCall call) {
        runAsync(call, () -> {
            String format = "csv".equalsIgnoreCase(nullableString(call.getData(), "format")) ? "csv" : "json";
            SQLiteDatabase mDb = getMoodDb();

            List<EntryRecord> entries = readEntries(
                    mDb,
                    "SELECT id, entry_date, mood_score, title, notes, created_at, updated_at " +
                            "FROM daily_entries ORDER BY entry_date ASC",
                    null
            );
            Map<String, List<TagRecord>> tagsMap = loadTagsForEntries(mDb, entries);

            JSObject out = new JSObject();
            if ("csv".equals(format)) {
                StringBuilder sb = new StringBuilder();
                sb.append("entry_date,mood_score,mood_label,title,notes,tags,created_at,updated_at\n");
                for (EntryRecord e : entries) {
                    List<TagRecord> etags = tagsMap.get(e.rawId);
                    List<String> tagNames = new ArrayList<>();
                    if (etags != null) {
                        for (TagRecord t : etags) tagNames.add(t.name);
                    }
                    sb.append(csvEscape(e.entryDate)).append(',')
                            .append(e.moodScore).append(',')
                            .append(csvEscape(MOOD_LABELS[e.moodScore])).append(',')
                            .append(csvEscape(e.title != null ? e.title : "")).append(',')
                            .append(csvEscape(e.notes != null ? e.notes : "")).append(',')
                            .append(csvEscape(join(tagNames, "; "))).append(',')
                            .append(csvEscape(formatTimestamp(e.createdAt))).append(',')
                            .append(csvEscape(formatTimestamp(e.updatedAt))).append('\n');
                }
                out.put("content", sb.toString());
                out.put("mimeType", "text/csv; charset=utf-8");
                out.put("filename", "moodtracer-backup.csv");
                return out;
            }

            JSONObject root = new JSONObject();
            root.put("version", 1);
            root.put("exported_at", formatTimestamp(nowUtcDbString()));

            JSONArray tagsArr = new JSONArray();
            Cursor tc = mDb.rawQuery("SELECT name, color FROM tags ORDER BY lower(name) ASC", null);
            try {
                while (tc.moveToNext()) {
                    JSONObject t = new JSONObject();
                    t.put("name", tc.getString(0));
                    t.put("color", tc.isNull(1) ? JSONObject.NULL : tc.getString(1));
                    tagsArr.put(t);
                }
            } finally {
                tc.close();
            }
            root.put("tags", tagsArr);

            JSONArray entriesArr = new JSONArray();
            for (EntryRecord e : entries) {
                JSONObject eo = new JSONObject();
                eo.put("entry_date", e.entryDate);
                eo.put("mood_score", e.moodScore);
                eo.put("title", e.title != null ? e.title : JSONObject.NULL);
                eo.put("notes", e.notes != null ? e.notes : JSONObject.NULL);
                JSONArray tn = new JSONArray();
                List<TagRecord> etags = tagsMap.get(e.rawId);
                if (etags != null) {
                    for (TagRecord t : etags) tn.put(t.name);
                }
                eo.put("tags", tn);
                entriesArr.put(eo);
            }
            root.put("entries", entriesArr);

            JSONArray tasksArr = new JSONArray();
            Cursor tk = mDb.rawQuery(
                    "SELECT month, title, is_done FROM tasks ORDER BY month ASC, created_at ASC, lower(title) ASC",
                    null
            );
            try {
                while (tk.moveToNext()) {
                    JSONObject to = new JSONObject();
                    to.put("month", tk.getString(0));
                    to.put("title", tk.getString(1));
                    to.put("is_done", tk.getInt(2) != 0);
                    tasksArr.put(to);
                }
            } finally {
                tk.close();
            }
            root.put("tasks", tasksArr);

            JSONArray prodArr = new JSONArray();
            Cursor pc = getProdDb().rawQuery(
                    "SELECT entry_date, score, title, notes FROM productivity_entries ORDER BY entry_date ASC",
                    null
            );
            try {
                while (pc.moveToNext()) {
                    JSONObject po = new JSONObject();
                    po.put("entry_date", pc.getString(0));
                    po.put("score", pc.getInt(1));
                    po.put("title", pc.isNull(2) ? JSONObject.NULL : pc.getString(2));
                    po.put("notes", pc.isNull(3) ? JSONObject.NULL : pc.getString(3));
                    prodArr.put(po);
                }
            } finally {
                pc.close();
            }
            root.put("productivity_entries", prodArr);

            out.put("content", root.toString(2));
            out.put("mimeType", "application/json");
            out.put("filename", "moodtracer-backup.json");
            return out;
        });
    }

    /**
     * Saves an exported backup file where the user can find it.
     *
     * The Capacitor WebView has no download handler and no Web Share API, so a
     * blob anchor click silently does nothing on Android. On Android 10+ the file
     * goes straight to Downloads/Moodtracer through MediaStore (no permission
     * needed). On older versions it is written to the app cache and the system
     * share sheet lets the user pick a destination.
     */
    @PluginMethod
    public void saveExport(PluginCall call) {
        runAsync(call, () -> {
            JSObject data = call.getData();
            String filename = sanitizeExportFilename(nullableString(data, "filename"));
            String mimeType = nullableString(data, "mimeType");
            if (mimeType == null || mimeType.trim().isEmpty()) mimeType = "application/octet-stream";
            String content = nullableString(data, "content");
            if (content == null) {
                throw new ApiException(400, "'content' is required");
            }
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Uri uri = null;
                try {
                    Context ctx = getContext();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Moodtracer");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);
                    uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IOException("Could not create download entry");
                    OutputStream out = ctx.getContentResolver().openOutputStream(uri);
                    if (out == null) throw new IOException("Could not open download file");
                    try {
                        out.write(bytes);
                        out.flush();
                    } finally {
                        out.close();
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Downloads.IS_PENDING, 0);
                    ctx.getContentResolver().update(uri, done, null, null);
                    JSObject result = new JSObject();
                    result.put("saved", true);
                    result.put("location", "Downloads/Moodtracer/" + filename);
                    return result;
                } catch (Exception e) {
                    Log.w(TAG, "MediaStore export failed; trying share sheet", e);
                    if (uri != null) {
                        try {
                            getContext().getContentResolver().delete(uri, null, null);
                        } catch (Exception ignored) {
                        }
                    }
                }
            }

            try {
                Context ctx = getContext();
                File dir = new File(ctx.getCacheDir(), "exports");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("Could not create export folder");
                File[] old = dir.listFiles();
                if (old != null) {
                    for (File f : old) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
                File file = new File(dir, filename);
                try (FileOutputStream stream = new FileOutputStream(file)) {
                    stream.write(bytes);
                }
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", file);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(mimeType);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.putExtra(Intent.EXTRA_SUBJECT, filename);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                final Intent chooser = Intent.createChooser(send, "Save or share " + filename);
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                Activity activity = getActivity();
                if (activity == null) throw new IOException("No activity available");
                activity.runOnUiThread(() -> {
                    try {
                        activity.startActivity(chooser);
                    } catch (Exception e) {
                        Log.e(TAG, "Could not open share sheet", e);
                    }
                });
                JSObject result = new JSObject();
                result.put("saved", false);
                result.put("shared", true);
                return result;
            } catch (Exception e) {
                Log.e(TAG, "Export failed", e);
                throw new ApiException(500, "Could not save the export file");
            }
        });
    }

    private static String sanitizeExportFilename(String raw) {
        String name = raw == null ? "" : raw.trim();
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (name.isEmpty() || ".".equals(name) || "..".equals(name)) {
            name = "moodtracer-backup.txt";
        }
        if (name.length() > 80) {
            int dot = name.lastIndexOf('.');
            String ext = dot > 0 && name.length() - dot <= 8 ? name.substring(dot) : "";
            name = name.substring(0, 80 - ext.length()) + ext;
        }
        return name;
    }

    @PluginMethod
    public void previewImport(PluginCall call) {
        runAsync(call, () -> {
            BackupData backup = parseBackup(call.getData());
            SQLiteDatabase mDb = getMoodDb();
            SQLiteDatabase pDb = getProdDb();

            Set<String> existingDates = queryStringSet(mDb, "SELECT entry_date FROM daily_entries");
            Set<String> existingTagKeys = queryStringSet(mDb, "SELECT lower(name) FROM tags");
            Set<String> existingProdDates = queryStringSet(pDb, "SELECT entry_date FROM productivity_entries");

            int newEntries = 0, existingEntries = 0;
            String firstDate = null, lastDate = null;
            for (BackupEntryItem e : backup.entries) {
                if (existingDates.contains(e.entryDate)) {
                    existingEntries++;
                } else {
                    newEntries++;
                }
                if (firstDate == null || e.entryDate.compareTo(firstDate) < 0) firstDate = e.entryDate;
                if (lastDate == null || e.entryDate.compareTo(lastDate) > 0) lastDate = e.entryDate;
            }

            int newTags = 0, existingTags = 0;
            for (String key : backup.wantedTags.keySet()) {
                if (existingTagKeys.contains(key)) existingTags++;
                else newTags++;
            }

            int newProd = 0, existingProd = 0;
            for (BackupProdItem pe : backup.productivityEntries) {
                if (existingProdDates.contains(pe.entryDate)) existingProd++;
                else newProd++;
            }

            Set<String> existingTaskKeys = queryTaskKeys(mDb);
            int newTasks = 0, existingTasks = 0;
            for (BackupTaskItem t : backup.tasks) {
                if (existingTaskKeys.contains(taskKey(t.month, t.title))) existingTasks++;
                else newTasks++;
            }

            JSObject out = new JSObject();
            out.put("total_entries", backup.entries.size());
            out.put("total_tags", backup.wantedTags.size());
            out.put("new_entries", newEntries);
            out.put("existing_entries", existingEntries);
            out.put("new_tags", newTags);
            out.put("existing_tags", existingTags);
            out.put("first_date", firstDate != null ? firstDate : JSONObject.NULL);
            out.put("last_date", lastDate != null ? lastDate : JSONObject.NULL);
            out.put("total_productivity_entries", backup.productivityEntries.size());
            out.put("new_productivity_entries", newProd);
            out.put("existing_productivity_entries", existingProd);
            out.put("total_tasks", backup.tasks.size());
            out.put("new_tasks", newTasks);
            out.put("existing_tasks", existingTasks);
            return out;
        });
    }

    @PluginMethod
    public void importBackup(PluginCall call) {
        runAsync(call, () -> {
            BackupData backup = parseBackup(call.getData());
            SQLiteDatabase mDb = getMoodDb();
            SQLiteDatabase pDb = getProdDb();

            int createdTags = 0, createdEntries = 0, skippedEntries = 0;
            int createdProd = 0, skippedProd = 0;
            int createdTasks = 0, skippedTasks = 0;
            String now = nowUtcDbString();

            mDb.beginTransactionNonExclusive();
            pDb.beginTransactionNonExclusive();
            SQLiteStatement insertTagStmt = null;
            SQLiteStatement insertEntryStmt = null;
            SQLiteStatement insertEntryTagStmt = null;
            SQLiteStatement insertTaskStmt = null;
            SQLiteStatement insertProdStmt = null;
            try {
                Map<String, String> tagIdsByKey = new HashMap<>();
                Cursor tc = mDb.rawQuery("SELECT id, name FROM tags", null);
                try {
                    while (tc.moveToNext()) {
                        tagIdsByKey.put(tc.getString(1).toLowerCase(Locale.ROOT), tc.getString(0));
                    }
                } finally {
                    tc.close();
                }

                insertTagStmt = mDb.compileStatement(
                        "INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)"
                );
                for (Map.Entry<String, TagPair> entry : backup.wantedTags.entrySet()) {
                    if (!tagIdsByKey.containsKey(entry.getKey())) {
                        String rawId = newDbId();
                        insertTagStmt.clearBindings();
                        insertTagStmt.bindString(1, rawId);
                        insertTagStmt.bindString(2, entry.getValue().name);
                        if (entry.getValue().color != null) insertTagStmt.bindString(3, entry.getValue().color);
                        else insertTagStmt.bindNull(3);
                        insertTagStmt.bindString(4, now);
                        insertTagStmt.executeInsert();
                        tagIdsByKey.put(entry.getKey(), rawId);
                        createdTags++;
                    }
                }

                Set<String> existingDates = queryStringSet(mDb, "SELECT entry_date FROM daily_entries");
                insertEntryStmt = mDb.compileStatement(
                        "INSERT INTO daily_entries (id, entry_date, mood_score, title, notes, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?)"
                );
                insertEntryTagStmt = mDb.compileStatement(
                        "INSERT INTO daily_entry_tags (id, daily_entry_id, tag_id) VALUES (?, ?, ?)"
                );
                for (BackupEntryItem item : backup.entries) {
                    if (existingDates.contains(item.entryDate)) {
                        skippedEntries++;
                        continue;
                    }
                    String entryRawId = newDbId();
                    insertEntryStmt.clearBindings();
                    insertEntryStmt.bindString(1, entryRawId);
                    insertEntryStmt.bindString(2, item.entryDate);
                    insertEntryStmt.bindLong(3, item.moodScore);
                    if (item.title != null) insertEntryStmt.bindString(4, item.title);
                    else insertEntryStmt.bindNull(4);
                    if (item.notes != null) insertEntryStmt.bindString(5, item.notes);
                    else insertEntryStmt.bindNull(5);
                    insertEntryStmt.bindString(6, now);
                    insertEntryStmt.bindString(7, now);
                    insertEntryStmt.executeInsert();

                    for (String tagName : item.tags) {
                        String tid = tagIdsByKey.get(tagName.toLowerCase(Locale.ROOT));
                        if (tid != null) {
                            insertEntryTagStmt.clearBindings();
                            insertEntryTagStmt.bindString(1, newDbId());
                            insertEntryTagStmt.bindString(2, entryRawId);
                            insertEntryTagStmt.bindString(3, tid);
                            insertEntryTagStmt.executeInsert();
                        }
                    }
                    existingDates.add(item.entryDate);
                    createdEntries++;
                }

                Set<String> existingTaskKeys = queryTaskKeys(mDb);
                insertTaskStmt = mDb.compileStatement(
                        "INSERT INTO tasks (id, month, title, is_done, completed_at, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?)"
                );
                for (BackupTaskItem item : backup.tasks) {
                    String key = taskKey(item.month, item.title);
                    if (existingTaskKeys.contains(key)) {
                        skippedTasks++;
                        continue;
                    }
                    insertTaskStmt.clearBindings();
                    insertTaskStmt.bindString(1, newDbId());
                    insertTaskStmt.bindString(2, item.month);
                    insertTaskStmt.bindString(3, item.title);
                    insertTaskStmt.bindLong(4, item.isDone ? 1 : 0);
                    if (item.isDone) insertTaskStmt.bindString(5, now);
                    else insertTaskStmt.bindNull(5);
                    insertTaskStmt.bindString(6, now);
                    insertTaskStmt.bindString(7, now);
                    insertTaskStmt.executeInsert();
                    existingTaskKeys.add(key);
                    createdTasks++;
                }

                Set<String> existingProdDates = queryStringSet(pDb, "SELECT entry_date FROM productivity_entries");
                insertProdStmt = pDb.compileStatement(
                        "INSERT INTO productivity_entries (id, entry_date, score, title, notes, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?)"
                );
                for (BackupProdItem item : backup.productivityEntries) {
                    if (existingProdDates.contains(item.entryDate)) {
                        skippedProd++;
                        continue;
                    }
                    insertProdStmt.clearBindings();
                    insertProdStmt.bindString(1, newDbId());
                    insertProdStmt.bindString(2, item.entryDate);
                    insertProdStmt.bindLong(3, item.score);
                    if (item.title != null) insertProdStmt.bindString(4, item.title);
                    else insertProdStmt.bindNull(4);
                    if (item.notes != null) insertProdStmt.bindString(5, item.notes);
                    else insertProdStmt.bindNull(5);
                    insertProdStmt.bindString(6, now);
                    insertProdStmt.bindString(7, now);
                    insertProdStmt.executeInsert();
                    existingProdDates.add(item.entryDate);
                    createdProd++;
                }

                mDb.setTransactionSuccessful();
                pDb.setTransactionSuccessful();
            } catch (SQLiteConstraintException e) {
                throw new ApiException(409, "Import conflicted with existing data. Nothing was changed.");
            } finally {
                closeQuietly(insertProdStmt);
                closeQuietly(insertTaskStmt);
                closeQuietly(insertEntryTagStmt);
                closeQuietly(insertEntryStmt);
                closeQuietly(insertTagStmt);
                pDb.endTransaction();
                mDb.endTransaction();
            }

            JSObject out = new JSObject();
            out.put("mode", "skip");
            out.put("created_entries", createdEntries);
            out.put("updated_entries", 0);
            out.put("skipped_entries", skippedEntries);
            out.put("created_tags", createdTags);
            out.put("created_productivity_entries", createdProd);
            out.put("skipped_productivity_entries", skippedProd);
            out.put("created_tasks", createdTasks);
            out.put("skipped_tasks", skippedTasks);
            return out;
        });
    }

    // ---------------------------------------------------------------------
    // Query & Serialization Helpers
    // ---------------------------------------------------------------------

    private static List<EntryRecord> readEntries(SQLiteDatabase db, String sql, String[] args) {
        List<EntryRecord> rows = new ArrayList<>();
        Cursor c = db.rawQuery(sql, args);
        try {
            while (c.moveToNext()) {
                rows.add(new EntryRecord(
                        c.getString(0),
                        c.getString(1),
                        c.getInt(2),
                        c.isNull(3) ? null : c.getString(3),
                        c.isNull(4) ? null : c.getString(4),
                        c.getString(5),
                        c.getString(6)
                ));
            }
        } finally {
            c.close();
        }
        return rows;
    }

    private static Map<String, EntryRecord> readEntriesByDate(SQLiteDatabase db, String start, String end) {
        List<EntryRecord> rows = readEntries(
                db,
                "SELECT id, entry_date, mood_score, title, notes, created_at, updated_at " +
                        "FROM daily_entries WHERE entry_date >= ? AND entry_date <= ? ORDER BY entry_date ASC",
                new String[]{start, end}
        );
        Map<String, EntryRecord> map = new HashMap<>(rows.size() * 2);
        for (EntryRecord r : rows) {
            map.put(r.entryDate, r);
        }
        return map;
    }

    private static Map<String, List<TagRecord>> loadTagsForEntries(SQLiteDatabase db, List<EntryRecord> entries) {
        Map<String, List<TagRecord>> map = new HashMap<>();
        if (entries.isEmpty()) return map;

        // Chunk IN (...) clauses to stay well below SQLite's 999 bind parameter limit.
        final int chunkSize = 500;
        for (int start = 0; start < entries.size(); start += chunkSize) {
            int end = Math.min(entries.size(), start + chunkSize);
            String[] ids = new String[end - start];
            for (int i = start; i < end; i++) {
                ids[i - start] = entries.get(i).rawId;
            }
            String sql = "SELECT et.daily_entry_id, t.id, t.name, t.color, t.created_at " +
                    "FROM daily_entry_tags et JOIN tags t ON t.id = et.tag_id " +
                    "WHERE et.daily_entry_id IN (" + placeholders(ids.length) + ") " +
                    "ORDER BY t.name ASC";
            Cursor c = db.rawQuery(sql, ids);
            try {
                while (c.moveToNext()) {
                    String entryId = c.getString(0);
                    TagRecord tag = new TagRecord(
                            c.getString(1),
                            c.getString(2),
                            c.isNull(3) ? null : c.getString(3),
                            c.getString(4)
                    );
                    List<TagRecord> list = map.get(entryId);
                    if (list == null) {
                        list = new ArrayList<>();
                        map.put(entryId, list);
                    }
                    list.add(tag);
                }
            } finally {
                c.close();
            }
        }
        return map;
    }

    private static TagRecord getTagOrThrow(SQLiteDatabase db, String dbTagId) throws ApiException {
        Cursor c = db.rawQuery(
                "SELECT id, name, color, created_at FROM tags WHERE id = ?",
                new String[]{dbTagId}
        );
        try {
            if (!c.moveToNext()) {
                throw new ApiException(404, "Tag not found");
            }
            return readTagRow(c);
        } finally {
            c.close();
        }
    }

    private static void ensureTagUnused(SQLiteDatabase db, String dbTagId) throws ApiException {
        if (queryInt(db, "SELECT COUNT(*) FROM daily_entry_tags WHERE tag_id = ?", new String[]{dbTagId}) > 0) {
            throw new ApiException(409, "Tags attached to saved mood entries are permanent");
        }
    }

    private static TagRecord readTagRow(Cursor c) {
        return new TagRecord(
                c.getString(0),
                c.getString(1),
                c.isNull(2) ? null : c.getString(2),
                c.getString(3)
        );
    }

    private static JSObject entryToJson(EntryRecord e, List<TagRecord> tags) {
        JSObject obj = new JSObject();
        obj.put("id", fromDbId(e.rawId));
        obj.put("entry_date", e.entryDate);
        obj.put("mood_score", e.moodScore);
        obj.put("mood_label", MOOD_LABELS[e.moodScore]);
        obj.put("mood_color", MOOD_COLORS[e.moodScore]);
        obj.put("title", e.title != null ? e.title : JSONObject.NULL);
        obj.put("notes", e.notes != null ? e.notes : JSONObject.NULL);
        JSArray tagArr = new JSArray();
        if (tags != null) {
            for (TagRecord t : tags) {
                JSObject to = new JSObject();
                to.put("id", fromDbId(t.rawId));
                to.put("name", t.name);
                to.put("color", t.color != null ? t.color : JSONObject.NULL);
                to.put("created_at", formatTimestamp(t.createdAt));
                tagArr.put(to);
            }
        }
        obj.put("tags", tagArr);
        obj.put("created_at", formatTimestamp(e.createdAt));
        obj.put("updated_at", formatTimestamp(e.updatedAt));
        return obj;
    }

    private static JSObject taskRowToJson(Cursor c) {
        JSObject obj = new JSObject();
        obj.put("id", fromDbId(c.getString(0)));
        obj.put("month", c.getString(1));
        obj.put("title", c.getString(2));
        obj.put("is_done", c.getInt(3) != 0);
        obj.put("completed_at", c.isNull(4) ? JSONObject.NULL : formatTimestamp(c.getString(4)));
        obj.put("created_at", formatTimestamp(c.getString(5)));
        obj.put("updated_at", formatTimestamp(c.getString(6)));
        return obj;
    }

    private static String taskKey(String month, String title) {
        return month + "|" + title.toLowerCase(Locale.ROOT);
    }

    private static Set<String> queryTaskKeys(SQLiteDatabase db) {
        Set<String> keys = new HashSet<>();
        Cursor c = db.rawQuery("SELECT month, title FROM tasks", null);
        try {
            while (c.moveToNext()) {
                keys.add(taskKey(c.getString(0), c.getString(1)));
            }
        } finally {
            c.close();
        }
        return keys;
    }

    private static JSObject prodRowToJson(Cursor c) {
        JSObject obj = new JSObject();
        obj.put("id", fromDbId(c.getString(0)));
        obj.put("entry_date", c.getString(1));
        obj.put("score", c.getInt(2));
        obj.put("title", c.isNull(3) ? JSONObject.NULL : c.getString(3));
        obj.put("notes", c.isNull(4) ? JSONObject.NULL : c.getString(4));
        obj.put("created_at", formatTimestamp(c.getString(5)));
        obj.put("updated_at", formatTimestamp(c.getString(6)));
        return obj;
    }

    private static JSObject dayCellToJson(String date, EntryRecord e, boolean includeContent, List<TagRecord> tags) {
        int day = Integer.parseInt(date.substring(8, 10));
        JSObject cell = new JSObject();
        cell.put("date", date);
        cell.put("day", day);
        cell.put("weekday", weekdayIndex(date));
        if (e == null) {
            cell.put("has_entry", false);
            cell.put("mood_score", JSONObject.NULL);
            cell.put("mood_label", JSONObject.NULL);
            cell.put("mood_color", JSONObject.NULL);
            cell.put("has_notes", false);
            cell.put("has_title", false);
            cell.put("entry_id", JSONObject.NULL);
            cell.put("title", JSONObject.NULL);
        } else {
            boolean hasNotes = e.notes != null && !e.notes.isEmpty();
            boolean hasTitle = e.title != null && !e.title.isEmpty();
            cell.put("has_entry", true);
            cell.put("mood_score", e.moodScore);
            cell.put("mood_label", MOOD_LABELS[e.moodScore]);
            cell.put("mood_color", MOOD_COLORS[e.moodScore]);
            cell.put("has_notes", hasNotes);
            cell.put("has_title", hasTitle);
            cell.put("entry_id", fromDbId(e.rawId));
            cell.put("title", e.title != null ? e.title : JSONObject.NULL);
            if (includeContent) {
                String preview = hasNotes
                        ? e.notes.substring(0, Math.min(160, e.notes.length()))
                        : null;
                cell.put("notes_preview", preview != null ? preview : JSONObject.NULL);
                JSArray tagArr = new JSArray();
                if (tags != null) {
                    for (TagRecord t : tags) {
                        JSObject to = new JSObject();
                        to.put("id", fromDbId(t.rawId));
                        to.put("name", t.name);
                        to.put("color", t.color != null ? t.color : JSONObject.NULL);
                        tagArr.put(to);
                    }
                }
                cell.put("tags", tagArr);
            }
        }
        return cell;
    }

    private static JSObject buildCalendarStats(Iterable<EntryRecord> entries, int totalDays) {
        int[] counts = new int[11];
        int recorded = 0;
        int sum = 0;
        int high = -1, low = 11;
        List<String> highDates = new ArrayList<>();
        List<String> lowDates = new ArrayList<>();

        for (EntryRecord e : entries) {
            int s = e.moodScore;
            if (s < 1 || s > 10) continue;
            counts[s]++;
            recorded++;
            sum += s;
            if (s > high) {
                high = s;
                highDates.clear();
                highDates.add(e.entryDate);
            } else if (s == high) {
                highDates.add(e.entryDate);
            }
            if (s < low) {
                low = s;
                lowDates.clear();
                lowDates.add(e.entryDate);
            } else if (s == low) {
                lowDates.add(e.entryDate);
            }
        }
        Collections.sort(highDates);
        Collections.sort(lowDates);

        JSObject stats = new JSObject();
        stats.put("average", recorded > 0 ? round2((double) sum / recorded) : JSONObject.NULL);
        stats.put("highest", high >= 1 ? daySummaryToJson(high, highDates) : JSONObject.NULL);
        stats.put("lowest", low <= 10 ? daySummaryToJson(low, lowDates) : JSONObject.NULL);
        stats.put("recorded_days", recorded);
        stats.put("total_days", totalDays);
        stats.put("missing_days", totalDays - recorded);
        stats.put("distribution", buildLevelsArray(counts, recorded));
        return stats;
    }

    private static JSArray buildLevelsArray(int[] counts, int total) {
        JSArray levels = new JSArray();
        for (int s = 1; s <= 10; s++) {
            JSObject lv = new JSObject();
            lv.put("score", s);
            lv.put("label", MOOD_LABELS[s]);
            lv.put("color", MOOD_COLORS[s]);
            lv.put("count", counts[s]);
            lv.put("percentage", total > 0 ? round1((double) counts[s] / total * 100.0) : 0.0);
            levels.put(lv);
        }
        return levels;
    }

    private static JSObject daySummaryToJson(int score, List<String> dates) {
        JSArray arr = new JSArray();
        for (String d : dates) arr.put(d);
        JSObject obj = new JSObject();
        obj.put("mood_score", score);
        obj.put("dates", arr);
        obj.put("count", dates.size());
        return obj;
    }

    private static StreakResult computeStreaks(List<String> sortedDates, String today) {
        Set<String> dateSet = new HashSet<>(sortedDates);
        int current = 0;
        String cursor = dateSet.contains(today) ? today : addDays(today, -1);
        while (dateSet.contains(cursor)) {
            current++;
            cursor = addDays(cursor, -1);
        }

        int longest = 0;
        int run = 0;
        String prev = null;
        for (String d : sortedDates) {
            if (prev != null && daysBetween(prev, d) == 1) {
                run++;
            } else {
                run = 1;
            }
            if (run > longest) longest = run;
            prev = d;
        }
        String last = sortedDates.isEmpty() ? null : sortedDates.get(sortedDates.size() - 1);
        return new StreakResult(current, longest, last);
    }

    private static int queryInt(SQLiteDatabase db, String sql, String[] args) {
        Cursor c = db.rawQuery(sql, args);
        try {
            return c.moveToFirst() ? c.getInt(0) : 0;
        } finally {
            c.close();
        }
    }

    private static Set<String> queryStringSet(SQLiteDatabase db, String sql) {
        Set<String> set = new HashSet<>();
        Cursor c = db.rawQuery(sql, null);
        try {
            while (c.moveToNext()) {
                set.add(c.getString(0));
            }
        } finally {
            c.close();
        }
        return set;
    }

    // ---------------------------------------------------------------------
    // Backup Parsing & Validation
    // ---------------------------------------------------------------------

    private static BackupData parseBackup(JSObject root) throws ApiException, JSONException {
        JSONObject backupObj = root.optJSONObject("backup");
        if (backupObj == null) backupObj = root;

        int version = backupObj.optInt("version", 1);
        if (version != 1) {
            throw new ApiException(400, "Unsupported backup version: " + version);
        }

        Map<String, TagPair> wantedTags = new LinkedHashMap<>();
        JSONArray rawTags = backupObj.optJSONArray("tags");
        if (rawTags != null) {
            for (int i = 0; i < rawTags.length(); i++) {
                JSONObject t = rawTags.getJSONObject(i);
                String name = normalizeTagName(requireString(t, "name"));
                String color = normalizeHexColor(nullableString(t, "color"));
                String key = name.toLowerCase(Locale.ROOT);
                if (!wantedTags.containsKey(key)) {
                    wantedTags.put(key, new TagPair(name, color));
                }
            }
        }

        List<BackupEntryItem> entries = new ArrayList<>();
        Set<String> seenDates = new HashSet<>();
        JSONArray rawEntries = backupObj.optJSONArray("entries");
        if (rawEntries != null) {
            for (int i = 0; i < rawEntries.length(); i++) {
                JSONObject eo = rawEntries.getJSONObject(i);
                String entryDate = validateDate(requireString(eo, "entry_date"));
                if (!seenDates.add(entryDate)) {
                    throw new ApiException(400, "backup contains duplicate date " + entryDate);
                }
                int score = requireStrictInt(eo, "mood_score", 1, 10);
                String title = cleanText(nullableString(eo, "title"), MAX_TITLE);
                String notes = cleanText(nullableString(eo, "notes"), MAX_NOTES);
                List<String> tagNames = new ArrayList<>();
                Set<String> seenTagKeys = new HashSet<>();
                JSONArray etags = eo.optJSONArray("tags");
                if (etags != null) {
                    for (int j = 0; j < etags.length(); j++) {
                        String raw = etags.optString(j, "");
                        String name = collapseWhitespace(raw);
                        if (name.isEmpty()) continue;
                        if (name.length() > 50) {
                            throw new ApiException(400, "tag name '" + name.substring(0, 20) + "...' is longer than 50 characters");
                        }
                        String key = name.toLowerCase(Locale.ROOT);
                        if (seenTagKeys.add(key)) {
                            tagNames.add(name);
                            if (!wantedTags.containsKey(key)) {
                                wantedTags.put(key, new TagPair(name, null));
                            }
                        }
                    }
                }
                entries.add(new BackupEntryItem(entryDate, score, title, notes, tagNames));
            }
        }

        List<BackupProdItem> prodEntries = new ArrayList<>();
        Set<String> seenProdDates = new HashSet<>();
        JSONArray rawProd = backupObj.optJSONArray("productivity_entries");
        if (rawProd != null) {
            for (int i = 0; i < rawProd.length(); i++) {
                JSONObject po = rawProd.getJSONObject(i);
                String entryDate = validateDate(requireString(po, "entry_date"));
                if (!seenProdDates.add(entryDate)) {
                    throw new ApiException(400, "backup contains duplicate productivity date " + entryDate);
                }
                int score = requireStrictInt(po, "score", 1, 10);
                String title = cleanText(nullableString(po, "title"), MAX_TITLE);
                String notes = cleanText(nullableString(po, "notes"), MAX_NOTES);
                prodEntries.add(new BackupProdItem(entryDate, score, title, notes));
            }
        }

        List<BackupTaskItem> tasks = new ArrayList<>();
        Set<String> seenTaskKeys = new HashSet<>();
        JSONArray rawTasks = backupObj.optJSONArray("tasks");
        if (rawTasks != null) {
            for (int i = 0; i < rawTasks.length(); i++) {
                JSONObject to = rawTasks.getJSONObject(i);
                String month = validateMonth(requireString(to, "month"));
                String title = cleanText(requireString(to, "title"), MAX_TITLE);
                if (title == null) throw new ApiException(400, "'title' is required");
                boolean done = to.optBoolean("is_done", false);
                String key = taskKey(month, title);
                if (seenTaskKeys.add(key)) {
                    tasks.add(new BackupTaskItem(month, title, done));
                }
            }
        }

        return new BackupData(wantedTags, entries, prodEntries, tasks);
    }

    // ---------------------------------------------------------------------
    // Date, UUID, String & Math Helpers (API 24-safe, UTC-pure)
    // ---------------------------------------------------------------------

    private static String validateMonth(String raw) throws ApiException {
        if (raw == null || !ISO_MONTH.matcher(raw).matches()) {
            throw new ApiException(400, "Invalid month format: expected YYYY-MM");
        }
        int y = Integer.parseInt(raw.substring(0, 4));
        int m = Integer.parseInt(raw.substring(5, 7));
        if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12) {
            throw new ApiException(400, "Invalid month: " + raw);
        }
        return raw;
    }

    private static String validateDate(String raw) throws ApiException {
        if (raw == null || !ISO_DATE.matcher(raw).matches()) {
            throw new ApiException(400, "Invalid date format: expected YYYY-MM-DD");
        }
        int y = Integer.parseInt(raw.substring(0, 4));
        int m = Integer.parseInt(raw.substring(5, 7));
        int d = Integer.parseInt(raw.substring(8, 10));
        if (y < 1 || y > 9999 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) {
            throw new ApiException(400, "Invalid calendar date: " + raw);
        }
        return raw;
    }

    private static int requireYear(JSONObject data, String key) throws ApiException, JSONException {
        if (!data.has(key) || data.isNull(key)) {
            throw new ApiException(400, "'" + key + "' is required");
        }
        int year = data.getInt(key);
        if (year < MIN_YEAR || year > MAX_YEAR) {
            throw new ApiException(400, "'year' must be between " + MIN_YEAR + " and " + MAX_YEAR);
        }
        return year;
    }

    private static int requireMonth(JSONObject data, String key) throws ApiException, JSONException {
        if (!data.has(key) || data.isNull(key)) {
            throw new ApiException(400, "'" + key + "' is required");
        }
        int month = data.getInt(key);
        if (month < 1 || month > 12) {
            throw new ApiException(400, "'month' must be between 1 and 12");
        }
        return month;
    }

    private static String normalizeWeekStart(String raw) throws ApiException {
        if (raw == null || raw.isEmpty() || "monday".equalsIgnoreCase(raw)) return "monday";
        if ("sunday".equalsIgnoreCase(raw)) return "sunday";
        throw new ApiException(400, "'week_start' must be 'monday' or 'sunday'");
    }

    private static boolean isLeapYear(int year) {
        return (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
    }

    private static int daysInMonth(int year, int month) {
        switch (month) {
            case 2:
                return isLeapYear(year) ? 29 : 28;
            case 4:
            case 6:
            case 9:
            case 11:
                return 30;
            default:
                return 31;
        }
    }

    private static String formatDate(int year, int month, int day) {
        return String.format(Locale.US, "%04d-%02d-%02d", year, month, day);
    }

    /** Sakamoto's month-offset table for the day-of-week computation. */
    private static final int[] SAKAMOTO_T = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};

    /** Monday = 0 ... Sunday = 6 (matches Python date.weekday()). Allocation-free. */
    private static int weekdayIndex(String isoDate) {
        int y = Integer.parseInt(isoDate.substring(0, 4));
        int m = Integer.parseInt(isoDate.substring(5, 7));
        int d = Integer.parseInt(isoDate.substring(8, 10));
        // Sakamoto's algorithm: Sun=0..Sat=6, then shift to Monday=0.
        if (m < 3) y -= 1;
        int dow = (y + y / 4 - y / 100 + y / 400 + SAKAMOTO_T[m - 1] + d) % 7; // Sun=0
        return (dow + 6) % 7;
    }

    private static String addDays(String isoDate, int delta) {
        Calendar cal = toUtcCalendar(isoDate);
        cal.add(Calendar.DAY_OF_MONTH, delta);
        return formatDate(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH));
    }

    private static int daysBetween(String a, String b) {
        long msA = toUtcCalendar(a).getTimeInMillis();
        long msB = toUtcCalendar(b).getTimeInMillis();
        return (int) Math.round((msB - msA) / 86_400_000.0);
    }

    private static Calendar toUtcCalendar(String isoDate) {
        int y = Integer.parseInt(isoDate.substring(0, 4));
        int m = Integer.parseInt(isoDate.substring(5, 7));
        int d = Integer.parseInt(isoDate.substring(8, 10));
        Calendar cal = Calendar.getInstance(UTC, Locale.US);
        cal.setLenient(false);
        cal.clear();
        cal.set(y, m - 1, d, 0, 0, 0);
        return cal;
    }

    private static String newDbId() {
        return UUID.randomUUID().toString().replace("-", "").toLowerCase(Locale.ROOT);
    }

    private static String toDbId(String uuid) {
        return uuid.trim().replace("-", "").toLowerCase(Locale.ROOT);
    }

    private static String fromDbId(String raw) {
        if (raw == null) return "";
        String clean = raw.trim().toLowerCase(Locale.ROOT);
        if (clean.length() == 32 && clean.indexOf('-') == -1) {
            return clean.substring(0, 8) + "-" +
                    clean.substring(8, 12) + "-" +
                    clean.substring(12, 16) + "-" +
                    clean.substring(16, 20) + "-" +
                    clean.substring(20, 32);
        }
        return clean;
    }

    private static String nowUtcDbString() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS", Locale.US);
        sdf.setTimeZone(UTC);
        return sdf.format(new Date()) + "000";
    }

    private static String formatTimestamp(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        String s = raw.trim().replace(' ', 'T');
        if (!s.endsWith("Z") && !s.contains("+") && s.lastIndexOf('-') < 10) {
            s = s + "Z";
        }
        return s;
    }

    private static String cleanText(String value, int maxLen) throws ApiException {
        if (value == null) return null;
        String cleaned = value.replace("\r\n", "\n").trim();
        if (cleaned.isEmpty()) return null;
        if (cleaned.length() > maxLen) {
            throw new ApiException(400, "must be at most " + maxLen + " characters");
        }
        return cleaned;
    }

    private static String normalizeTagName(String value) throws ApiException {
        String cleaned = collapseWhitespace(value);
        if (cleaned.isEmpty()) throw new ApiException(400, "name cannot be empty");
        if (cleaned.length() > 50) throw new ApiException(400, "name must be at most 50 characters");
        return cleaned;
    }

    private static String normalizeHexColor(String value) throws ApiException {
        if (value == null || value.isEmpty()) return null;
        if (!HEX_COLOR.matcher(value).matches()) {
            throw new ApiException(400, "color must be a hex value like #4F7CAC");
        }
        return value.toUpperCase(Locale.ROOT);
    }

    private static String collapseWhitespace(String value) {
        if (value == null) return "";
        return value.trim().replaceAll("\\s+", " ");
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static String csvEscape(String value) {
        if (value.contains(",") || value.contains("\"") || value.contains("\n") || value.contains("\r")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    private static String nullableString(JSONObject obj, String key) {
        if (obj == null || !obj.has(key) || obj.isNull(key)) return null;
        return obj.optString(key, null);
    }

    private static String requireString(JSONObject obj, String key) throws ApiException {
        String v = nullableString(obj, key);
        if (v == null || v.trim().isEmpty()) {
            throw new ApiException(400, "'" + key + "' is required");
        }
        return v;
    }

    private static int requireStrictInt(JSONObject obj, String key, int min, int max) throws ApiException, JSONException {
        if (!obj.has(key) || obj.isNull(key)) {
            throw new ApiException(400, "'" + key + "' is required");
        }
        Object raw = obj.get(key);
        if (!(raw instanceof Integer) && !(raw instanceof Long)) {
            throw new ApiException(400, "'" + key + "' must be an integer");
        }
        long val = ((Number) raw).longValue();
        if (val < min || val > max) {
            throw new ApiException(400, "'" + key + "' must be between " + min + " and " + max);
        }
        return (int) val;
    }

    private static String placeholders(int count) {
        StringBuilder sb = new StringBuilder(count * 2);
        for (int i = 0; i < count; i++) {
            if (i > 0) sb.append(',');
            sb.append('?');
        }
        return sb.toString();
    }

    private static String join(List<String> items, String sep) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(sep);
            sb.append(items.get(i));
        }
        return sb.toString();
    }

    private static int clampInt(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    // ---------------------------------------------------------------------
    // Value Objects
    // ---------------------------------------------------------------------

    private static class EntryRecord {
        final String rawId;
        final String entryDate;
        final int moodScore;
        final String title;
        final String notes;
        final String createdAt;
        final String updatedAt;

        EntryRecord(String rawId, String entryDate, int moodScore, String title, String notes, String createdAt, String updatedAt) {
            this.rawId = rawId;
            this.entryDate = entryDate;
            this.moodScore = moodScore;
            this.title = title;
            this.notes = notes;
            this.createdAt = createdAt;
            this.updatedAt = updatedAt;
        }
    }

    private static class TagRecord {
        final String rawId;
        final String name;
        final String color;
        final String createdAt;

        TagRecord(String rawId, String name, String color, String createdAt) {
            this.rawId = rawId;
            this.name = name;
            this.color = color;
            this.createdAt = createdAt;
        }
    }

    private static class TagPair {
        final String name;
        final String color;

        TagPair(String name, String color) {
            this.name = name;
            this.color = color;
        }
    }

    private static class BackupEntryItem {
        final String entryDate;
        final int moodScore;
        final String title;
        final String notes;
        final List<String> tags;

        BackupEntryItem(String entryDate, int moodScore, String title, String notes, List<String> tags) {
            this.entryDate = entryDate;
            this.moodScore = moodScore;
            this.title = title;
            this.notes = notes;
            this.tags = tags;
        }
    }

    private static class BackupProdItem {
        final String entryDate;
        final int score;
        final String title;
        final String notes;

        BackupProdItem(String entryDate, int score, String title, String notes) {
            this.entryDate = entryDate;
            this.score = score;
            this.title = title;
            this.notes = notes;
        }
    }

    private static class BackupTaskItem {
        final String month;
        final String title;
        final boolean isDone;

        BackupTaskItem(String month, String title, boolean isDone) {
            this.month = month;
            this.title = title;
            this.isDone = isDone;
        }
    }

    private static class BackupData {
        final Map<String, TagPair> wantedTags;
        final List<BackupEntryItem> entries;
        final List<BackupProdItem> productivityEntries;
        final List<BackupTaskItem> tasks;

        BackupData(Map<String, TagPair> wantedTags, List<BackupEntryItem> entries, List<BackupProdItem> productivityEntries, List<BackupTaskItem> tasks) {
            this.wantedTags = wantedTags;
            this.entries = entries;
            this.productivityEntries = productivityEntries;
            this.tasks = tasks;
        }
    }

    private static class StreakResult {
        final int current;
        final int longest;
        final String lastDate;

        StreakResult(int current, int longest, String lastDate) {
            this.current = current;
            this.longest = longest;
            this.lastDate = lastDate;
        }
    }
}

package com.moodtracer.app;

import android.content.ComponentCallbacks2;
import android.database.sqlite.SQLiteDatabase;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

/**
 * Main Capacitor host activity for Moodtracer.
 *
 * Registers the native {@link MoodtracerDbPlugin} so all on-device reads and
 * writes go directly to Android SQLite without a Python interpreter, local
 * HTTP server, or readiness polling loop.
 */
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MoodtracerDbPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) {
            SQLiteDatabase.releaseMemory();
        }
    }
}

package com.moodtracer.app;

import android.os.Bundle;
import android.util.Log;

import com.getcapacitor.BridgeActivity;
import com.chaquo.python.Python;
import com.chaquo.python.android.AndroidPlatform;

import java.io.File;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "MoodtracerBackend";
    private Thread backendThread;
    private volatile boolean backendRunning = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (!Python.isStarted()) {
            Python.start(new AndroidPlatform(this));
        }

        // Writable data dir for the SQLite database.
        File dataDir = getFilesDir();
        System.setProperty("MOODTRACER_DATA_DIR", dataDir.getAbsolutePath());

        startBackend(dataDir);

        // Wait for the backend to be ready (up to 8s).
        long deadline = System.currentTimeMillis() + 8000;
        while (System.currentTimeMillis() < deadline && !backendReady()) {
            try { Thread.sleep(200); } catch (InterruptedException ignored) { }
        }
        if (backendReady()) {
            Log.i(TAG, "Backend ready");
        } else {
            Log.w(TAG, "Backend not ready after wait; continuing");
        }

        super.onCreate(savedInstanceState);
    }

    private void startBackend(File dataDir) {
        if (backendRunning) return;
        backendThread = new Thread(() -> {
            backendRunning = true;
            try {
                Python py = Python.getInstance();
                py.getModule("main").callAttr("start", dataDir.getAbsolutePath());
            } catch (Exception e) {
                Log.e(TAG, "Backend failed to start", e);
            } finally {
                backendRunning = false;
            }
        }, "moodtracer-backend");
        backendThread.setDaemon(true);
        backendThread.start();
    }

    private boolean backendReady() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:8000/health").openConnection();
            c.setConnectTimeout(500);
            c.setReadTimeout(500);
            int code = c.getResponseCode();
            c.disconnect();
            return code == 200;
        } catch (Exception ignored) {
            return false;
        }
    }

    private void stopBackend() {
        try {
            if (Python.isStarted()) {
                Python.getInstance().getModule("main").callAttr("stop");
            }
        } catch (Exception ignored) { }
        if (backendThread != null) {
            backendThread.interrupt();
            backendThread = null;
        }
        backendRunning = false;
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_UI_HIDDEN) {
            // App went to background: stop the on-device backend to save battery.
            stopBackend();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            // App returned to foreground: ensure backend is running.
            File dataDir = getFilesDir();
            startBackend(dataDir);
        }
    }

    @Override
    public void onDestroy() {
        stopBackend();
        super.onDestroy();
    }
}

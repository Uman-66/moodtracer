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

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (!Python.isStarted()) {
            Python.start(new AndroidPlatform(this));
        }

        // Writable data dir for the SQLite database.
        File dataDir = getFilesDir();
        System.setProperty("MOODTRACER_DATA_DIR", dataDir.getAbsolutePath());

        // Start uvicorn in a background thread.
        backendThread = new Thread(() -> {
            try {
                Python py = Python.getInstance();
                py.getModule("main").callAttr("start", dataDir.getAbsolutePath());
            } catch (Exception e) {
                Log.e(TAG, "Backend failed to start", e);
            }
        }, "moodtracer-backend");
        backendThread.setDaemon(true);
        backendThread.start();

        // Wait for the backend to be ready (up to 30s).
        long deadline = System.currentTimeMillis() + 30000;
        while (System.currentTimeMillis() < deadline) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:8000/health").openConnection();
                c.setConnectTimeout(1000);
                c.setReadTimeout(1000);
                if (c.getResponseCode() == 200) {
                    Log.i(TAG, "Backend ready");
                    break;
                }
                c.disconnect();
            } catch (Exception ignored) {
            }
            try { Thread.sleep(500); } catch (InterruptedException ignored) { }
        }

        super.onCreate(savedInstanceState);
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (backendThread != null) {
            backendThread.interrupt();
        }
    }
}
PY
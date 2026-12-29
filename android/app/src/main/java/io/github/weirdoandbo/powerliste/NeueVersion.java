package io.github.weirdoandbo.powerliste;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Schaut beim Öffnen der App höchstens einmal am Tag auf GitHub nach, ob es eine neuere APK gibt, und bietet sie an.
 * Heruntergeladen wird im Browser, installiert wird von Hand. Android prüft dabei die Unterschrift.
 */
final class NeueVersion {
    private static final String NACHSEHEN = "https://api.github.com/repos/WeirdoAndBo/power-to-do-list/releases/latest";
    static final String APK = "https://github.com/WeirdoAndBo/power-to-do-list/releases/latest/download/power-liste.apk";
    private static final String VORNE = "android-1.0.";
    private static final long EIN_TAG = 24 * 60 * 60 * 1000L;

    private NeueVersion() { }

    static void nachsehen(Activity app) {
        if (app.getPackageName().endsWith(".test")) return; // Testfassung
        SharedPreferences ablage = app.getSharedPreferences("version", Context.MODE_PRIVATE);
        long jetzt = System.currentTimeMillis();
        if (Math.abs(jetzt - ablage.getLong("zuletzt", 0)) < EIN_TAG) return;
        new Thread(() -> {
            try {
                int neueste = nummer(new JSONObject(laden()).optString("tag_name"));
                ablage.edit().putLong("zuletzt", jetzt).apply();
                if (neueste > installiert(app)) app.runOnUiThread(() -> anbieten(app));
            } catch (IOException | JSONException e) {
                Log.i("PowerListe", "Neue Version nicht nachgesehen: " + e); // ohne Netz beim nächsten Öffnen
            }
        }).start();
    }

    private static String laden() throws IOException {
        HttpURLConnection verbindung = (HttpURLConnection) new URL(NACHSEHEN).openConnection();
        verbindung.setConnectTimeout(10_000);
        verbindung.setReadTimeout(10_000);
        try (InputStream antwort = verbindung.getInputStream()) {
            return new String(antwort.readAllBytes(), StandardCharsets.UTF_8);
        } finally {
            verbindung.disconnect();
        }
    }

    /** „android-1.0.12“ ist Nummer 12 (siehe .github/workflows/android.yml), alles andere 0 */
    static int nummer(String name) {
        try {
            return name.startsWith(VORNE) ? Integer.parseInt(name.substring(VORNE.length())) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static long installiert(Context context) {
        try {
            return context.getPackageManager().getPackageInfo(context.getPackageName(), 0).getLongVersionCode();
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e);
        }
    }

    static AlertDialog anbieten(Activity app) {
        if (app.isFinishing() || app.isDestroyed()) return null;
        return new AlertDialog.Builder(app)
                .setTitle(R.string.neue_version)
                .setMessage(R.string.neue_version_text)
                .setPositiveButton(R.string.herunterladen, (dialog, knopf) -> {
                    try {
                        app.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APK)));
                    } catch (ActivityNotFoundException e) {
                        Log.w("PowerListe", "Kein Browser", e);
                    }
                })
                .setNegativeButton(R.string.spaeter, null)
                .show();
    }
}

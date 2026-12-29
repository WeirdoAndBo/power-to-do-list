package io.github.weirdoandbo.powerliste;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * Schaut beim Öffnen der App höchstens einmal am Tag auf GitHub nach, ob es eine neuere APK gibt, und bietet sie an.
 * Mit „Nach Update suchen“ (Menü ⋯ oder langer Druck auf das App-Icon) geht das jederzeit, dann auch mit Antwort, wenn es nichts gibt.
 * Heruntergeladen wird im Browser, installiert wird von Hand. Android prüft dabei die Unterschrift.
 */
final class NeueVersion {
    /** Steht im Intent von „Nach Update suchen“ */
    static final String SUCHEN = "suchen";
    private static final String NACHSEHEN = "https://api.github.com/repos/WeirdoAndBo/power-to-do-list/releases/latest";
    static final String APK = "https://github.com/WeirdoAndBo/power-to-do-list/releases/latest/download/power-liste.apk";
    private static final String VORNE = "android-1.0.";
    private static final long EIN_TAG = 24 * 60 * 60 * 1000L;

    private NeueVersion() { }

    /** Der Eintrag beim langen Druck auf das App-Icon. Da ist er, sobald die App einmal offen war. */
    static void eintragAnlegen(Context context) {
        context.getSystemService(ShortcutManager.class).setDynamicShortcuts(Collections.singletonList(
                new ShortcutInfo.Builder(context, SUCHEN)
                        .setShortLabel(context.getString(R.string.update_suchen))
                        .setIcon(Icon.createWithResource(context, R.drawable.update_suchen))
                        .setIntent(new Intent(context, MainActivity.class).setAction(Intent.ACTION_VIEW)
                                .putExtra(SUCHEN, true))
                        .build()));
    }

    /** gesucht = von Hand über „Nach Update suchen“ */
    static void nachsehen(Activity app, boolean gesucht) {
        if (!gesucht && app.getPackageName().endsWith(".test")) return; // Testfassung
        SharedPreferences ablage = app.getSharedPreferences("version", Context.MODE_PRIVATE);
        long jetzt = System.currentTimeMillis();
        if (!gesucht && Math.abs(jetzt - ablage.getLong("zuletzt", 0)) < EIN_TAG) return;
        new Thread(() -> {
            try {
                int neueste = nummer(new JSONObject(laden()).optString("tag_name"));
                ablage.edit().putLong("zuletzt", jetzt).apply();
                app.runOnUiThread(() -> antworten(app, neueste, gesucht));
            } catch (IOException | JSONException e) {
                Log.i("PowerListe", "Neue Version nicht nachgesehen: " + e); // ohne Netz beim nächsten Öffnen
                if (gesucht) app.runOnUiThread(() ->
                        Toast.makeText(app, R.string.update_fehler, Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    static AlertDialog antworten(Activity app, int neueste, boolean gesucht) {
        if (neueste > installiert(app)) return anbieten(app);
        if (gesucht) {
            Toast.makeText(app, app.getString(R.string.kein_update, name(app)), Toast.LENGTH_LONG).show();
        }
        return null;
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

    /** Die installierte Version, z. B. „1.0.12“ */
    static String name(Context context) {
        return "1.0." + installiert(context);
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

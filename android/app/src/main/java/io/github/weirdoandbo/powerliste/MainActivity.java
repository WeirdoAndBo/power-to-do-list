package io.github.weirdoandbo.powerliste;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Set;

/**
 * Zeigt die Web-App von GitHub Pages. Neue Versionen der Liste kommen dadurch wie bisher von selbst an, und ohne Netz
 * lädt ihr Service Worker (sw.js) sie aus dem Zwischenspeicher. Was Android dazugibt, regelt assets/bruecke.js.
 */
public class MainActivity extends Activity {
    /** Was beim Öffnen zu sehen sein soll: die ID eines To-Dos oder leer für den Tagesplan */
    static final String ZIEL = "ziel";
    private static final String HERKUNFT = "https://weirdoandbo.github.io";
    private static final String PFAD = "/power-to-do-list/";
    private static final int DATEI_LADEN = 1;
    private static final int DATEI_SPEICHERN = 2;

    /** Die laufende App, falls es eine gibt. Nur sie ändert die Liste, nie eine zweite Web-Ansicht daneben. */
    private static MainActivity laufend;

    WebView web;
    private FrameLayout rahmen;
    private LinearLayout keinNetz;
    private ValueCallback<Uri[]> dateiwahl;
    private String sicherung;
    private String ziel;
    private boolean bereit;

    @Override
    protected void onCreate(Bundle vorher) {
        super.onCreate(vorher);
        laufend = this;
        rahmen = new FrameLayout(this);
        rahmen.setBackgroundColor(getColor(R.color.grund));
        // Platz für Statusleiste, Navigationsleiste und Tastatur lassen
        rahmen.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets rand = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(rand.left, rand.top, rand.right, rand.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(rahmen);
        webAnlegen();
        keinNetzAnlegen();
        // Nach einem Neuaufbau oder aus der Liste der letzten Apps bleibt die App, wo sie war
        boolean neu = vorher == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0;
        if (neu) {
            ziel = getIntent().getStringExtra(ZIEL);
        }
        web.loadUrl(HERKUNFT + PFAD);
        NeueVersion.eintragAnlegen(this);
        NeueVersion.nachsehen(this, neu && getIntent().hasExtra(NeueVersion.SUCHEN));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent.hasExtra(NeueVersion.SUCHEN)) NeueVersion.nachsehen(this, true);
        if (!intent.hasExtra(ZIEL)) return;
        ziel = intent.getStringExtra(ZIEL);
        if (bereit) zumZiel();
    }

    /**
     * In den Widgets Abgehaktes, Umgeplantes und Eingetragenes an die Web-App geben. Läuft sie nicht, holt sie es sich beim nächsten
     * Start („bereit“). Sagt, ob sie läuft.
     */
    static boolean uebergeben() {
        if (laufend == null) return false;
        laufend.web.evaluateJavascript("window.powerHaken?.(" + Haken.alle(laufend) + ");"
                + "window.powerPlanung?.(" + Planung.alle(laufend) + ");"
                + "window.powerEintraege?.(" + Eintraege.alle(laufend) + ")", null);
        return true;
    }

    private void zumZiel() {
        if (ziel == null) return;
        web.evaluateJavascript("window.powerZeigen?.(" + JSONObject.quote(ziel) + ")", null);
        ziel = null;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void webAnlegen() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        WebSettings einstellungen = web.getSettings();
        einstellungen.setJavaScriptEnabled(true);
        einstellungen.setDomStorageEnabled(true);
        einstellungen.setAllowFileAccess(false);
        einstellungen.setAllowContentAccess(false);
        web.setWebViewClient(new Seite());
        web.setWebChromeClient(new Fenster());

        // Ohne diese beiden (sehr alte Web-Ansicht) läuft die App, nur das Widget bleibt leer.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
                && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            Set<String> nurDieApp = Collections.singleton(HERKUNFT);
            WebViewCompat.addWebMessageListener(web, "PowerAndroid", nurDieApp,
                    (view, nachricht, herkunft, hauptrahmen, antwort) -> {
                        if (hauptrahmen) empfangen(nachricht.getData());
                    });
            WebViewCompat.addDocumentStartJavaScript(web, bruecke(), nurDieApp);
        }
        rahmen.addView(web);
    }

    private String bruecke() {
        try (InputStream datei = getAssets().open("bruecke.js")) {
            return "window.powerVersion = " + JSONObject.quote(NeueVersion.name(this)) + ";\n"
                    + new String(datei.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Nachrichten aus bruecke.js */
    private void empfangen(String text) {
        try {
            JSONObject nachricht = new JSONObject(text);
            switch (nachricht.getString("art")) {
                case "tagesplan":
                    Stand.speichern(this, nachricht);
                    HeuteWidget.auffrischen(this);
                    break;
                case "bereit":
                    bereit = true;
                    zumZiel();
                    uebergeben();
                    break;
                case "uebernommen":
                    Haken.uebernommen(this, nachricht.getString("id"), nachricht.getLong("zeit"));
                    HeuteWidget.auffrischen(this);
                    break;
                case "herausgenommen":
                    Planung.uebernommen(this, nachricht.getString("id"), nachricht.getLong("zeit"));
                    HeuteWidget.auffrischen(this);
                    break;
                case "eingetragen":
                    Eintraege.uebernommen(this, nachricht.getString("nr"));
                    HeuteWidget.auffrischen(this);
                    break;
                case "farbe":
                    leistenFaerben(nachricht.getString("farbe"));
                    break;
                case "datei":
                    sicherung = nachricht.getString("text");
                    starten(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json")
                            .putExtra(Intent.EXTRA_TITLE, nachricht.getString("name")), DATEI_SPEICHERN);
                    break;
                case "update":
                    NeueVersion.nachsehen(this, true);
                    break;
                case "verlassen":
                    finish();
                    break;
                default:
                    break;
            }
        } catch (JSONException e) {
            android.util.Log.w("PowerListe", "Unlesbare Nachricht", e);
        }
    }

    private void leistenFaerben(String farbe) {
        try {
            int grund = Color.parseColor(farbe);
            rahmen.setBackgroundColor(grund);
            int dunkleSymbole = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            getWindow().getInsetsController().setSystemBarsAppearance(
                    Color.luminance(grund) > 0.5 ? dunkleSymbole : 0, dunkleSymbole);
        } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) {
            // Unbekannte Farbe: alles lassen, wie es ist
        }
    }

    private void keinNetzAnlegen() {
        TextView text = new TextView(this);
        text.setText(R.string.kein_netz);
        text.setTextSize(17);
        text.setTextColor(getColor(R.color.text));
        text.setGravity(Gravity.CENTER);
        Button nochmal = new Button(this);
        nochmal.setText(R.string.nochmal);
        nochmal.setOnClickListener(view -> web.reload());
        keinNetz = new LinearLayout(this);
        keinNetz.setOrientation(LinearLayout.VERTICAL);
        keinNetz.setGravity(Gravity.CENTER);
        int rand = Math.round(32 * getResources().getDisplayMetrics().density);
        keinNetz.setPadding(rand, rand, rand, rand);
        keinNetz.addView(text);
        keinNetz.addView(nochmal, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        keinNetz.setVisibility(LinearLayout.GONE);
        rahmen.addView(keinNetz);
    }

    private void starten(Intent intent, int zweck) {
        try {
            startActivityForResult(intent, zweck);
        } catch (ActivityNotFoundException e) {
            onActivityResult(zweck, RESULT_CANCELED, null);
            Toast.makeText(this, "Dafür fehlt auf diesem Handy eine App.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int zweck, int ergebnis, Intent daten) {
        super.onActivityResult(zweck, ergebnis, daten);
        Uri datei = ergebnis == RESULT_OK && daten != null ? daten.getData() : null;
        if (zweck == DATEI_LADEN && dateiwahl != null) {
            dateiwahl.onReceiveValue(datei == null ? null : new Uri[]{datei});
            dateiwahl = null;
        } else if (zweck == DATEI_SPEICHERN) {
            speichern(datei);
        }
    }

    private void speichern(Uri datei) {
        String text = sicherung;
        sicherung = null;
        String meldung = "Sicherung nicht gespeichert.";
        if (datei != null && text != null) {
            try (OutputStream ziel = getContentResolver().openOutputStream(datei, "wt")) {
                ziel.write(text.getBytes(StandardCharsets.UTF_8));
                meldung = "Sicherung gespeichert.";
            } catch (IOException | RuntimeException e) {
                meldung = "Die Datei ließ sich nicht speichern.";
            }
        }
        Toast.makeText(this, meldung, Toast.LENGTH_LONG).show();
    }

    /** Zurück gehört zuerst der Web-App (Popup schließen, „App verlassen?“), sonst Android. */
    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        web.evaluateJavascript("history.state?.powerliste ? (history.back(), 1) : 0", antwort -> {
            if (!"1".equals(antwort)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        if (laufend == this) laufend = null;
        rahmen.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private final class Seite extends WebViewClient {
        private boolean fehler;

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest anfrage) {
            Uri ziel = anfrage.getUrl();
            if (ziel.toString().startsWith(HERKUNFT + PFAD)) return false;
            String art = String.valueOf(ziel.getScheme());
            // Links aus Notizen und To-Dos öffnen sich im Browser
            if (Set.of("https", "http", "mailto", "tel").contains(art)) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, ziel));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Dafür fehlt auf diesem Handy eine App.", Toast.LENGTH_LONG).show();
                }
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap symbol) {
            fehler = false;
            bereit = false;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest anfrage, WebResourceError problem) {
            if (anfrage.isForMainFrame()) fehler = true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            keinNetz.setVisibility(fehler ? LinearLayout.VISIBLE : LinearLayout.GONE);
            web.setVisibility(fehler ? WebView.INVISIBLE : WebView.VISIBLE);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Android hat die Web-Ansicht wegen Speichermangel beendet: neu aufbauen. Die Liste ist gespeichert.
            recreate();
            return true;
        }
    }

    private final class Fenster extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> antwort, FileChooserParams wunsch) {
            if (dateiwahl != null) dateiwahl.onReceiveValue(null);
            dateiwahl = antwort;
            // Alle Dateien anbieten: Viele Dateimanager erkennen .json nicht als solche
            starten(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), DATEI_LADEN);
            return true;
        }
    }
}

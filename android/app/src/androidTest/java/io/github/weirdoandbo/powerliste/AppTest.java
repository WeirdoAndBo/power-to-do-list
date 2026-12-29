package io.github.weirdoandbo.powerliste;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.ParcelFileDescriptor;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ListView;
import android.widget.TextView;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONArray;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** Startet die echte App im Emulator (lädt die Web-App von GitHub Pages) und prüft Brücke, Widget und „+“. */
@RunWith(AndroidJUnit4.class)
public class AppTest {
    private static final String PLANEN =
            "(() => { state = seed(); const ids = allTasks().filter(t => !t.done && !isWaiting(t)).slice(0, 4).map(t => t.id);"
            + " ids.forEach(id => setToday(id, true, todayKey())); save(); render(); return allTasks().filter(t => t.today && !t.done).length; })()";

    private final Instrumentation test = InstrumentationRegistry.getInstrumentation();
    private final Context context = test.getTargetContext();
    private MainActivity app;
    private AppWidgetHost host;

    @Before
    public void starten() throws Exception {
        befehl("appwidget grantbind --package " + context.getPackageName() + " --user 0");
        app = (MainActivity) test.startActivitySync(new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        warten("App ist geladen", () -> "true".equals(js("typeof state === 'object' && !!state.tasks && document.readyState === 'complete'")));
    }

    @After
    public void aufraeumen() {
        if (host != null) host.deleteHost();
        app.finish();
    }

    @Test
    public void tagesplanKommtImWidgetAn() throws Exception {
        int geplant = Integer.parseInt(js(PLANEN));
        assertTrue("Nichts geplant", geplant > 0);
        warten("Stand für das Widget", () -> {
            JSONArray heute = Stand.lesen(context).heute();
            return heute != null && heute.length() == geplant;
        });
        bild("app");

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName widget = new ComponentName(context, HeuteWidget.class);
        host = new AppWidgetHost(context, 1);
        int id = host.allocateAppWidgetId();
        assertTrue("Widget lässt sich nicht einbinden", manager.bindAppWidgetIdIfAllowed(id, widget));
        AppWidgetHostView[] ansicht = new AppWidgetHostView[1];
        test.runOnMainSync(() -> {
            ansicht[0] = host.createView(app, id, manager.getAppWidgetInfo(id));
            float dp = app.getResources().getDisplayMetrics().density;
            app.addContentView(ansicht[0], new FrameLayout.LayoutParams(
                    Math.round(340 * dp), Math.round(260 * dp), Gravity.CENTER));
            host.startListening();
        });
        warten("Zeilen im Widget", () -> {
            ListView liste = ansicht[0].findViewById(R.id.liste);
            return liste != null && liste.getChildCount() > 0 && texte(liste).contains(
                    Stand.lesen(context).heute().getJSONObject(0).getString("t"));
        });
        TextView titel = ansicht[0].findViewById(R.id.titel);
        assertEquals("Heute · " + geplant, titel.getText().toString());

        // Abhaken und wieder öffnen
        String erstes = Stand.lesen(context).heute().getJSONObject(0).getString("i");
        String fertig = "getTask('" + erstes + "').done";
        kreisAntippen(ansicht[0], 0);
        warten("Abgehakt in der Liste", () -> "true".equals(js(fertig)));
        warten("Übernommen", () -> Haken.alle(context).length() == 0);
        warten("Zahl im Widget", () -> ("Heute · " + (geplant - 1)).equals(
                ((TextView) ansicht[0].findViewById(R.id.titel)).getText().toString()));
        Thread.sleep(1500);
        bild("widget");
        kreisAntippen(ansicht[0], geplant - 1); // Erledigtes steht unten
        warten("Wieder offen in der Liste", () -> "false".equals(js(fertig)));
        assertTrue("Die App ist zu", !app.isFinishing());


        test.runOnMainSync(() -> ansicht[0].findViewById(R.id.neu).performClick());
        warten("„+“ öffnet das Eingabefeld", () -> "\"qin\"".equals(js("document.activeElement.id")));
        test.runOnMainSync(() -> ((ViewGroup) ansicht[0].getParent()).removeView(ansicht[0]));
        warten("Eingabefeld steht über der Tastatur", () -> "true".equals(js("fullWindowHeight() - innerHeight > 120"
                + " && document.querySelector('#qin').getBoundingClientRect().bottom <= innerHeight")));
        Thread.sleep(2000);
        bild("eintragen");
    }

    @Test
    public void abgehaktOhneAppKommtBeimOeffnenAn() throws Exception {
        js(PLANEN);
        warten("Stand für das Widget", () -> {
            JSONArray heute = Stand.lesen(context).heute();
            return heute != null && heute.length() > 0;
        });
        Stand stand = Stand.lesen(context);
        String id = stand.heute().getJSONObject(0).getString("i");
        test.runOnMainSync(app::finish);
        warten("App ist beendet", app::isDestroyed);
        Haken.setzen(context, id, true, stand.heuteTag());
        assertTrue("Im Widget nicht abgehakt", stand.heuteMitHaken(context).getJSONObject(0).getBoolean("d"));
        starten();
        warten("Abgehakt in der Liste", () -> "true".equals(js("getTask('" + id + "').done")));
        warten("Übernommen", () -> Haken.alle(context).length() == 0);
    }

    private void kreisAntippen(View widget, int zeile) {
        test.runOnMainSync(() -> {
            ListView liste = widget.findViewById(R.id.liste);
            assertTrue("Zeile lässt sich nicht antippen",
                    liste.getChildAt(zeile).findViewById(R.id.haken).performClick());
        });
    }

    @Test
    public void appVerlassenSchliesstDieApp() throws Exception {
        js("askLeave(); 1");
        warten("Frage ist offen", () -> "true".equals(js("!!document.querySelector('#modal.ask [data-v=yes]') && history.state?.powerliste === 'popup'")));
        js("document.querySelector('#modal.ask [data-v=yes]').click(); 1");
        warten("App ist zu", () -> app.isFinishing());
    }

    @Test
    public void zurueckSchliesstZuerstDasPopup() throws Exception {
        js("themeDialog(); 1");
        warten("Popup ist offen", () -> "true".equals(js("history.state?.powerliste === 'popup'")));
        befehl("input keyevent KEYCODE_BACK");
        warten("Popup ist zu", () -> "true".equals(js("document.querySelector('#modal').hidden")));
        assertTrue("Die App ist zu", !app.isFinishing());
    }

    private static String texte(View view) {
        if (view instanceof TextView) return ((TextView) view).getText() + "\n";
        StringBuilder alle = new StringBuilder();
        if (view instanceof ViewGroup) {
            ViewGroup gruppe = (ViewGroup) view;
            for (int i = 0; i < gruppe.getChildCount(); i++) alle.append(texte(gruppe.getChildAt(i)));
        }
        return alle.toString();
    }

    private String js(String code) throws Exception {
        CompletableFuture<String> antwort = new CompletableFuture<>();
        test.runOnMainSync(() -> app.web.evaluateJavascript(code, antwort::complete));
        try {
            return antwort.get(20, TimeUnit.SECONDS);
        } catch (java.util.concurrent.TimeoutException e) {
            befehl("touch /data/local/tmp/haengt");
            bild("haengt");
            Thread.sleep(20000);
            throw e;
        }
    }

    private static void warten(String worauf, Callable<Boolean> fertig) throws Exception {
        long ende = System.currentTimeMillis() + 60_000;
        while (System.currentTimeMillis() < ende) {
            if (fertig.call()) return;
            Thread.sleep(250);
        }
        throw new AssertionError("Nicht eingetreten: " + worauf);
    }

    private void befehl(String text) throws Exception {
        ParcelFileDescriptor ausgabe = test.getUiAutomation().executeShellCommand(text);
        try (InputStream lesen = new ParcelFileDescriptor.AutoCloseInputStream(ausgabe)) {
            lesen.readAllBytes();
        }
    }

    private void bild(String name) throws Exception {
        Bitmap bild = test.getUiAutomation().takeScreenshot();
        assertNotNull(bild);
        File datei = new File(context.getExternalFilesDir(null), name + ".png");
        try (FileOutputStream ziel = new FileOutputStream(datei)) {
            bild.compress(Bitmap.CompressFormat.PNG, 100, ziel);
        }
        befehl("mkdir -p /data/local/tmp/bilder");
        befehl("cp " + datei + " /data/local/tmp/bilder/" + name + ".png");
    }
}

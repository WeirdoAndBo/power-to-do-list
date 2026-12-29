package io.github.weirdoandbo.powerliste;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Instrumentation;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.os.ParcelFileDescriptor;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.FrameLayout;
import android.widget.ListView;
import android.widget.TextView;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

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
    /** Ein Tagesplan mit Kette, Themenkarte, zwei To-Dos auf einer Karte, Wiederholtem, Wichtigem und Abschnitt */
    private static final String PLANEN = "(() => { state = seed(); Object.values(state.tasks).forEach(t => { t.today = false; });"
            + " const karte = (t, bereich, titel) => { const c = newCard({ id: 'T' + titel[0], t, theme: !!t, cat: state.cats[bereich].id });"
            + "  let davor = ''; titel.forEach(x => { davor = insertTodo(x, c, 'at', davor).id; }); return c.id; };"
            + " const f = t => allTasks().find(x => x.t === t);"
            + " karte('', 0, ['Angebot schreiben', 'Angebot verschicken', 'Nachfassen']);"
            + " const steuer = karte('Steuer', 1, ['Belege sortieren', 'Formular ausfüllen']);"
            + " karte('', 1, ['Pflanzen gießen']); karte('', 0, ['Rechnung prüfen', 'Termin mit Alex ausmachen']);"
            + " f('Angebot verschicken').needs = [f('Angebot schreiben').id]; f('Nachfassen').needs = [f('Angebot verschicken').id];"
            + " f('Formular ausfüllen').needs = [f('Belege sortieren').id];"
            + " ['Angebot schreiben', 'Angebot verschicken', 'Nachfassen', 'Pflanzen gießen', 'Rechnung prüfen', 'Termin mit Alex ausmachen']"
            + "  .forEach(t => setToday(f(t).id, true, todayKey()));"
            + " addDayHead('Nachmittag', todayKey()); setToday(steuer, true, todayKey());"
            + " f('Pflanzen gießen').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: todayKey() }; f('Rechnung prüfen').important = true;"
            + " save(); render(); return allTasks().filter(t => t.today && !t.done).length; })()";
    private static final String ERSTES = "allTasks().find(t => t.t === 'Angebot schreiben')";

    private final Instrumentation test = InstrumentationRegistry.getInstrumentation();
    private final Context context = test.getTargetContext();
    private MainActivity app;
    private AppWidgetHost host;

    @Before
    public void starten() throws Exception {
        befehl("appwidget grantbind --package " + context.getPackageName() + " --user 0");
        // Der Startbildschirm des Emulators ist oft zu langsam, Androids Hinweis dazu läge sonst über der App
        befehl("settings put global hide_error_dialogs 1");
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
        standAbwarten();
        assertEquals(geplant, Karten.lesen(context).offen);
        bild("app");

        AppWidgetHostView widget = widgetEinbinden();
        ListView liste = widget.findViewById(R.id.liste);
        String alles = texte(liste);
        assertTrue("Wartendes ist nicht eingeklappt: " + alles, !alles.contains("Angebot verschicken"));
        assertTrue("Abschnitt fehlt: " + alles, alles.contains("Nachmittag"));
        assertEquals("Heute · " + geplant, ((TextView) widget.findViewById(R.id.titel)).getText().toString());
        Thread.sleep(1000);
        bild("widget");

        // Aufklappen zeigt, was danach kommt
        antippen(liste, "Angebot schreiben", R.id.mehr);
        warten("Aufgeklappt", () -> texte(liste).contains("Nachfassen\n") && texte(liste).contains("Angebot verschicken"));
        Thread.sleep(1000);
        bild("widget-aufgeklappt");
        antippen(liste, "Angebot schreiben", R.id.mehr);
        warten("Eingeklappt", () -> !texte(liste).contains("Angebot verschicken"));

        // Abhaken: Das Nächste rückt nach. Wieder öffnen geht unter „Heute geschafft“.
        antippen(liste, "Angebot schreiben", R.id.haken);
        warten("Abgehakt in der Liste", () -> "true".equals(js(ERSTES + ".done")));
        warten("Übernommen", () -> Haken.alle(context).length() == 0);
        warten("Nächstes ist dran", () -> texte(liste).contains("Angebot verschicken")
                && ("Heute · " + (geplant - 1)).equals(((TextView) widget.findViewById(R.id.titel)).getText().toString()));
        antippen(liste, "Heute geschafft", R.id.zeile);
        warten("Geschafftes ist aufgeklappt", () -> findet(liste, "Angebot schreiben"));
        Thread.sleep(1000);
        bild("widget-geschafft");
        antippen(liste, "Angebot schreiben", R.id.haken);
        warten("Wieder offen in der Liste", () -> "false".equals(js(ERSTES + ".done")));
        assertTrue("Die App ist zu", !app.isFinishing());

        // Planen: Der Schalter nimmt ein To-Do aus dem Tag, bei einer ganzen Themenkarte alle
        test.runOnMainSync(() -> widget.findViewById(R.id.planen).performClick());
        warten("Schalter sind da", () -> sichtbar(liste, "Pflanzen gießen", R.id.schalter));
        Thread.sleep(1000);
        bild("widget-planen");
        antippen(liste, "Pflanzen gießen", R.id.schalter);
        warten("Herausgenommen", () -> "false".equals(js("allTasks().find(t => t.t === 'Pflanzen gießen').today"))
                && Planung.alle(context).length() == 0 && !findet(liste, "Pflanzen gießen"));
        test.runOnMainSync(() -> widget.findViewById(R.id.planen).performClick());
        warten("Schalter sind weg", () -> findet(liste, "Belege sortieren") && !sichtbar(liste, "Belege sortieren", R.id.schalter));

        // Tipp auf den Text zeigt das To-Do in der Übersicht, die Kopfzeile den Tagesplan
        antippen(liste, "Belege sortieren", R.id.zeile);
        warten("To-Do in der Übersicht", () -> "true".equals(js("state.view !== 'heute' && state.openCat === state.cats[1].id"
                + " && [...document.querySelectorAll('.titem')].some(e => e.dataset.id === allTasks().find(t => t.t === 'Belege sortieren').id"
                + " && e.getBoundingClientRect().left >= 0 && e.getBoundingClientRect().right <= innerWidth)")));
        test.runOnMainSync(() -> widget.findViewById(R.id.kopf).performClick());
        warten("Tagesplan", () -> "true".equals(js("state.view === 'heute' && !!document.querySelector('#daylist')")));
    }

    @Test
    public void tastaturVerdecktDasEingabefeldNicht() throws Exception {
        test.runOnMainSync(() -> {
            app.web.requestFocus();
            app.web.evaluateJavascript("document.querySelector('#qin').focus()", antwort ->
                    app.getSystemService(InputMethodManager.class).showSoftInput(app.web, 0));
        });
        warten("Eingabefeld steht über der Tastatur", () -> "true".equals(js("fullWindowHeight() - innerHeight > 120"
                + " && document.querySelector('#qin').getBoundingClientRect().bottom <= innerHeight")));
        Thread.sleep(2000);
        bild("eintragen");
    }

    /** Das „+“ am Widget „Heute“: steht sofort im Widget und, sobald die App läuft, im Tagesplan */
    @Test
    public void fuerHeuteEintragen() throws Exception {
        js(PLANEN);
        standAbwarten();
        int vorher = Karten.lesen(context).offen;
        test.runOnMainSync(app::finish);
        warten("App ist beendet", app::isDestroyed);
        EintragenActivity eingabe = (EintragenActivity) test.startActivitySync(new Intent(context, EintragenActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(EintragenActivity.HEUTE, true));
        Thread.sleep(2500);
        ViewGroup reihen = eingabe.findViewById(R.id.zeilen);
        for (int i = 0; i < reihen.getChildCount(); i++) {
            assertEquals("Zeile ist schon offen", View.GONE, reihen.getChildAt(i).findViewById(R.id.eintragen).getVisibility());
        }
        bild("plus-heute");
        // Ein einziger Tipp öffnet die Zeile und die Tastatur, auch beim Wechsel und nach dem Schließen der Tastatur
        for (int i = 0; i < 2; i++) {
            View feld = reihen.getChildAt(i).findViewById(R.id.feld);
            int[] ort = new int[2];
            feld.getLocationOnScreen(ort);
            befehl("input tap " + (ort[0] + feld.getWidth() / 2) + " " + (ort[1] + feld.getHeight() / 2));
            warten("Tastatur ist offen", () -> tastaturOffen(eingabe));
            assertTrue(feld.hasFocus());
            Thread.sleep(1500);
            assertTrue("Tastatur ist wieder zu", tastaturOffen(eingabe));
            if (i == 0) {
                bild("plus-offen");
                befehl("input keyevent KEYCODE_BACK");
                warten("Tastatur ist zu", () -> !tastaturOffen(eingabe));
                Thread.sleep(1000);
            }
        }
        eintragen(eingabe, 1, "Paket abholen");
        assertEquals(vorher + 1, Karten.lesen(context).offen);
        assertTrue(Karten.lesen(context).zeilen.stream().anyMatch(z -> z.text.equals("Paket abholen")));
        eingabe.finish();

        // Aus dem Tag genommen: Mit „Planen“ steht es noch da und lässt sich zurückholen, sonst ist es weg
        String tag = Stand.lesen(context).heuteTag();
        String belege = Karten.lesen(context).zeilen.stream().filter(z -> z.text.equals("Belege sortieren")).findFirst().get().id();
        Stand.lesen(context).umklappen(context, Karten.PLANEN);
        String steuer = Karten.lesen(context).zeilen.stream().filter(z -> z.art == Karten.Art.TODO && z.id().equals(belege))
                .findFirst().get().planbar;
        Planung.setzen(context, steuer, true, tag);
        assertTrue(Karten.lesen(context).zeilen.stream().anyMatch(z -> z.heraus && z.text.equals("Belege sortieren")));
        assertEquals(vorher - 1, Karten.lesen(context).offen);
        Stand.lesen(context).umklappen(context, Karten.PLANEN);
        assertTrue(Karten.lesen(context).zeilen.stream().noneMatch(z -> z.text.equals("Belege sortieren")));

        starten();
        warten("Übernommen", () -> Eintraege.alle(context).length() == 0 && Planung.alle(context).length() == 0);
        assertEquals("0", js("allTasks().filter(t => ['Belege sortieren', 'Formular ausfüllen'].includes(t.t) && t.today).length"));
        assertEquals("1", js("allTasks().filter(t => t.t === 'Paket abholen' && t.today && shownDayOf(t) === todayKey()).length"));
        assertEquals(vorher - 1, Karten.lesen(context).offen);
    }

    @Test
    public void abgehaktOhneAppKommtBeimOeffnenAn() throws Exception {
        js(PLANEN);
        standAbwarten();
        String id = Karten.lesen(context).zeilen.get(0).id();
        test.runOnMainSync(app::finish);
        warten("App ist beendet", app::isDestroyed);
        Haken.setzen(context, id, true, Stand.lesen(context).heuteTag());
        Karten danach = Karten.lesen(context);
        assertEquals("Das Nächste rückt nicht nach", "Angebot verschicken", danach.zeilen.get(0).text);
        assertTrue("Das Nächste ist noch grau", !danach.zeilen.get(0).grau && danach.zeilen.get(0).dahinter == 1);
        assertTrue("„Heute geschafft“ fehlt", danach.zeilen.stream().anyMatch(z -> z.text.equals("Heute geschafft · 1")));
        starten();
        warten("Abgehakt in der Liste", () -> "true".equals(js(ERSTES + ".done")));
        warten("Übernommen", () -> Haken.alle(context).length() == 0);
    }

    @Test
    public void widgetImDunkelmodus() throws Exception {
        app.finish();
        befehl("cmd uimode night yes");
        try {
            starten();
            js(PLANEN);
            standAbwarten();
            widgetEinbinden();
            Thread.sleep(1000);
            bild("widget-dunkel");
        } finally {
            app.finish(); // sonst baut Android sie beim Umschalten neu auf
            Thread.sleep(1000);
            befehl("cmd uimode night no");
        }
    }

    @Test
    public void neueVersionWirdAngeboten() throws Exception {
        assertEquals(12, NeueVersion.nummer("android-1.0.12"));
        assertEquals(0, NeueVersion.nummer("v2"));
        AlertDialog[] hinweis = new AlertDialog[1];
        test.runOnMainSync(() -> hinweis[0] = NeueVersion.anbieten(app));
        Thread.sleep(1500);
        assertTrue(hinweis[0].isShowing());
        bild("neue-version");
        test.runOnMainSync(hinweis[0]::dismiss);
    }

    /** Langer Druck auf das App-Icon, „Nach Update suchen“ */
    @Test
    public void nachUpdateSuchen() throws Exception {
        AlertDialog[] antwort = new AlertDialog[2];
        test.runOnMainSync(() -> {
            antwort[0] = NeueVersion.antworten(app, 0, true); // nichts Neues: nur eine kurze Meldung
            antwort[1] = NeueVersion.antworten(app, Integer.MAX_VALUE, true);
        });
        assertNull(antwort[0]);
        assertTrue(antwort[1].isShowing());
        test.runOnMainSync(antwort[1]::dismiss);

        // Im Menü ⋯ der App
        js("document.querySelector('[data-act=menu]').click(); 1");
        Thread.sleep(1000);
        assertEquals("1", js("[...document.querySelectorAll('.appmenu button')].filter(b => b.textContent === 'Nach Update suchen').length"));
        bild("update-menue");
        js("closeKatMenu(); aboutDialog(); 1");
        Thread.sleep(1000);
        assertTrue(js("document.querySelector('#modal').innerText").contains("Android-App " + NeueVersion.name(context)));
        bild("ueber-diese-app");
        js("history.back(); 1");
        warten("Popup ist zu", () -> "true".equals(js("document.querySelector('#modal').hidden")));

        Rect[] ort = new Rect[1];
        warten("App-Icon ist zu sehen", () -> {
            befehl("input keyevent KEYCODE_HOME");
            Thread.sleep(2000);
            befehl("input swipe 540 1900 540 500 300"); // alle Apps
            Thread.sleep(2000);
            ort[0] = finden("Power-Liste");
            if (ort[0] != null) return true;
            befehl("input swipe 540 1900 540 900 500"); // weiter unten in der Liste
            Thread.sleep(2000);
            ort[0] = finden("Power-Liste");
            return ort[0] != null;
        });
        befehl("input swipe " + ort[0].centerX() + " " + ort[0].centerY() + " " + ort[0].centerX() + " " + ort[0].centerY() + " 1200");
        bild("update-suchen");
        warten("Eintrag ist da", () -> (ort[0] = finden("Nach Update suchen")) != null);
        Thread.sleep(1000);
        bild("update-suchen");
        ort[0] = finden("Nach Update suchen");
        befehl("input tap " + ort[0].centerX() + " " + ort[0].centerY());
        warten("App ist wieder vorn", () -> app.getIntent().hasExtra(NeueVersion.SUCHEN));
        Thread.sleep(2500);
        bild("update-antwort");
    }

    /** Wo der Text gerade auf dem Bildschirm steht, auf dem Startbildschirm */
    private Rect finden(String text) {
        AccessibilityNodeInfo fenster = test.getUiAutomation().getRootInActiveWindow();
        if (fenster == null || context.getPackageName().contentEquals(fenster.getPackageName())) return null;
        for (AccessibilityNodeInfo eines : fenster.findAccessibilityNodeInfosByText(text)) {
            Rect ort = new Rect();
            eines.getBoundsInScreen(ort);
            if (eines.isVisibleToUser() && !ort.isEmpty()) return ort;
        }
        return null;
    }

    private static boolean tastaturOffen(Activity fenster) {
        return fenster.getWindow().getDecorView().getRootWindowInsets().isVisible(WindowInsets.Type.ime());
    }

    /** Mit laufender und mit geschlossener App eintragen, ohne dass sie dafür aufgeht */
    @Test
    public void eintragenOhneDieAppZuOeffnen() throws Exception {
        js(PLANEN);
        warten("Bereiche sind da", () -> Stand.lesen(context).bereiche().length() == 2);
        EintragenActivity eingabe = eingabeOeffnen();
        eintragen(eingabe, 0, "Milch kaufen");
        warten("Übernommen", () -> Eintraege.alle(context).length() == 0);
        assertEquals("1", js("allTasks().filter(t => t.t === 'Milch kaufen' && cardOf(t).cat === state.cats[0].id).length"));
        eingabe.finish();

        test.runOnMainSync(app::finish);
        warten("App ist beendet", app::isDestroyed);
        eingabe = eingabeOeffnen();
        Thread.sleep(2500);
        bild("plus");
        eintragen(eingabe, 1, "Blumen gießen");
        eintragen(eingabe, 1, "Brot backen");
        assertEquals(2, Eintraege.alle(context).length());
        eingabe.finish();
        starten();
        warten("Übernommen", () -> Eintraege.alle(context).length() == 0);
        assertEquals("2", js("allTasks().filter(t => ['Blumen gießen', 'Brot backen'].includes(t.t) && cardOf(t).cat === state.cats[1].id).length"));
    }

    private EintragenActivity eingabeOeffnen() {
        return (EintragenActivity) test.startActivitySync(new Intent(context, EintragenActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    private void eintragen(EintragenActivity eingabe, int zeile, String text) {
        test.runOnMainSync(() -> {
            View reihe = ((ViewGroup) eingabe.findViewById(R.id.zeilen)).getChildAt(zeile);
            ((TextView) reihe.findViewById(R.id.feld)).setText(text);
            reihe.findViewById(R.id.eintragen).performClick();
        });
    }

    /** Der Stand für das Widget kommt kurz nach dem Speichern. Bis dahin steht dort noch der vom Test davor. */
    private void standAbwarten() throws Exception {
        String erstes = js(ERSTES + ".id").replace("\"", "");
        warten("Stand für das Widget", () -> {
            Karten heute = Karten.lesen(context);
            return heute != null && !heute.zeilen.isEmpty() && heute.zeilen.get(0).todo.optString("i").equals(erstes);
        });
    }

    private AppWidgetHostView widgetEinbinden() throws Exception {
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
                    Math.round(340 * dp), Math.round(460 * dp), Gravity.CENTER));
            host.startListening();
        });
        warten("Zeilen im Widget", () -> {
            ListView liste = ansicht[0].findViewById(R.id.liste);
            return liste != null && texte(liste).contains("Angebot schreiben") && texte(liste).contains("Belege sortieren")
                    && !texte(liste).contains("Loading");
        });
        return ansicht[0];
    }

    /** Zeile mit diesem Text, auch wenn sie erst durch Scrollen zu sehen ist */
    private View zeile(ListView liste, String text) throws Exception {
        for (int platz = 0; platz < liste.getCount(); platz += 3) {
            View[] treffer = new View[1];
            int ziel = platz;
            test.runOnMainSync(() -> {
                for (int i = 0; i < liste.getChildCount(); i++) {
                    if (texte(liste.getChildAt(i)).contains(text)) treffer[0] = liste.getChildAt(i);
                }
                if (treffer[0] == null) liste.setSelection(ziel);
            });
            if (treffer[0] != null) return treffer[0];
            Thread.sleep(500);
        }
        return null;
    }

    private boolean findet(ListView liste, String text) throws Exception {
        return zeile(liste, text) != null;
    }

    private boolean sichtbar(ListView liste, String text, int was) throws Exception {
        View zeile = zeile(liste, text);
        return zeile != null && zeile.findViewById(was).getVisibility() == View.VISIBLE;
    }

    private void antippen(ListView liste, String text, int worauf) throws Exception {
        View zeile = zeile(liste, text);
        assertNotNull("Keine Zeile „" + text + "“", zeile);
        // Einen Tipp auf die Zeile selbst nimmt in Android die Liste entgegen, nicht die Zeile
        test.runOnMainSync(() -> {
            int platz = liste.getPositionForView(zeile);
            assertTrue("„" + text + "“ lässt sich nicht antippen", worauf == R.id.zeile
                    ? liste.performItemClick(zeile, platz, platz) : zeile.findViewById(worauf).performClick());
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
        return antwort.get(20, TimeUnit.SECONDS);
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

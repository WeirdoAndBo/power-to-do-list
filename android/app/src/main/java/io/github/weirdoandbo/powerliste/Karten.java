package io.github.weirdoandbo.powerliste;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Macht aus dem Stand der App (bruecke.js) die Zeilen des Widgets, von oben nach unten, aufgebaut wie der Tagesplan.
 * Im Widget Abgehaktes, das die App noch nicht übernommen hat, ist schon eingerechnet: Es rutscht nach „Heute
 * geschafft“, und was nur darauf gewartet hat, rückt nach.
 */
final class Karten {
    /** Schlüssel für das Aufklappen von „Heute geschafft“ */
    static final String GESCHAFFT = "geschafft";
    /** Schlüssel für den Schalter „Planen“ im Kopf, gemerkt wie das Aufklappen */
    static final String PLANEN = "planen";

    enum Art { TODO, ABSCHNITT, PAUSE, GESCHAFFT }

    /** Platz einer Zeile auf ihrer Karte, zugleich die Stufe in karte_*.xml */
    static final int EINZELN = 0, OBEN = 1, MITTE = 2, UNTEN = 3;

    static final class Zeile {
        final Art art;
        final JSONObject todo;
        String text = "";
        String farbe = "";
        int lage = EINZELN;
        boolean fertig;
        boolean grau;
        /** Wie viele To-Dos eingeklappt daran hängen */
        int dahinter;
        boolean aufgeklappt;
        /** Was der Planungsschalter der Zeile aus dem Tag nimmt: das To-Do oder seine Themenkarte. null = kein Schalter */
        String planbar;
        boolean heraus;

        Zeile(Art art, JSONObject todo) {
            this.art = art;
            this.todo = todo;
        }

        String id() {
            return todo.optString("i");
        }
    }

    final List<Zeile> zeilen = new ArrayList<>();
    /** Alle noch offenen To-Dos, auch die eingeklappten */
    int offen;
    final boolean planen;

    private final Set<String> aufgeklappt;
    private final Set<String> erledigt = new HashSet<>();
    private final Set<String> heraus = new HashSet<>();
    private final List<JSONObject> geschafft = new ArrayList<>();

    /** null, wenn es für heute (noch) keinen Stand gibt */
    static Karten lesen(Context context) {
        Stand stand = Stand.lesen(context);
        JSONObject heute = stand.heute();
        return heute == null ? null : new Karten(heute, stand.heuteTag(), Haken.alle(context),
                Planung.alle(context), Eintraege.alle(context), stand.aufgeklappt(context));
    }

    Karten(JSONObject heute, String tag, JSONArray haken, JSONArray planung, JSONArray eintraege, Set<String> aufgeklappt) {
        this.aufgeklappt = aufgeklappt;
        planen = aufgeklappt.contains(PLANEN);
        for (JSONObject eines : objekte(planung)) heraus.add(eines.optString("id"));
        JSONArray karten = liste(heute, "karten");
        JSONArray vorherFertig = liste(heute, "fertig");
        for (JSONObject todo : objekte(vorherFertig)) erledigt.add(todo.optString("i"));

        Set<String> heuteAbgehakt = new HashSet<>();
        Set<String> wiederOffen = new HashSet<>();
        Set<String> frueherAbgehakt = new HashSet<>();
        for (JSONObject einer : objekte(haken)) {
            String id = einer.optString("id");
            boolean fertig = einer.optBoolean("fertig");
            if (!einer.optString("tag").equals(tag)) {
                if (fertig) frueherAbgehakt.add(id);
            } else if (fertig) {
                heuteAbgehakt.add(id);
            } else {
                wiederOffen.add(id);
            }
        }
        erledigt.addAll(heuteAbgehakt);
        erledigt.removeAll(wiederOffen);
        // Gestern im Widget erledigt und noch nicht in der App: weg, außer es wiederholt sich
        for (JSONObject karte : objekte(karten)) {
            for (JSONObject todo : mitAnhang(karte)) {
                if (frueherAbgehakt.contains(todo.optString("i")) && !todo.optBoolean("r")) erledigt.add(todo.optString("i"));
                else if (heuteAbgehakt.contains(todo.optString("i"))) geschafft.add(todo);
            }
        }

        for (JSONObject karte : objekte(karten)) {
            if (karte.has("z")) {
                karte(karte);
            } else {
                Zeile zeile = new Zeile(karte.has("p") ? Art.PAUSE : Art.ABSCHNITT, new JSONObject());
                zeile.text = karte.optString(karte.has("p") ? "p" : "h");
                zeile.farbe = karte.optString("c");
                zeilen.add(zeile);
            }
        }
        for (JSONObject todo : objekte(vorherFertig)) {
            if (erledigt.contains(todo.optString("i"))) {
                geschafft.add(todo);
            } else {
                // Wieder geöffnet. Seinen alten Platz kennt erst die App, bis dahin steht es unten.
                offen++;
                zeilen.add(zeile(todo, todo.optString("c")));
            }
        }
        for (JSONObject eintrag : objekte(eintraege)) eingetragen(eintrag);
        geschafftAnhaengen();
    }

    /** Für heute eingetragen und noch nicht in der App: steht schon da, abhaken geht erst danach */
    private void eingetragen(JSONObject eintrag) {
        if (!eintrag.optBoolean("heute")) return;
        try {
            zeilen.add(zeile(new JSONObject().put("t", eintrag.optString("text")).put("s", true), eintrag.optString("farbe")));
            offen++;
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private void karte(JSONObject karte) {
        // Herausgenommenes bleibt mit ausgeschaltetem Schalter stehen, solange „Planen“ an ist, damit man es zurückholen kann
        String ganze = karte.optString("k");
        if (!planen && heraus.contains(ganze)) return;
        List<Zeile> sichtbar = new ArrayList<>();
        for (JSONObject oben : objekte(liste(karte, "z"))) {
            Zeile anker = null;
            List<Zeile> anhang = new ArrayList<>();
            for (JSONObject todo : mitAnhangEines(oben)) {
                if (erledigt.contains(todo.optString("i"))) continue;
                boolean weg = heraus.contains(ganze.isEmpty() ? todo.optString("i") : ganze);
                if (weg && !planen) continue;
                if (!weg) offen++;
                Zeile zeile = zeile(todo, karte.optString("c"));
                zeile.heraus = weg;
                if (planen && ganze.isEmpty()) zeile.planbar = todo.optString("i");
                zeile.grau = todo.optBoolean("w") && !istFrei(todo);
                if (anker != null && zeile.grau) {
                    anker.dahinter++;
                    anhang.add(zeile);
                    continue;
                }
                aufnehmen(sichtbar, anker, anhang);
                anker = zeile;
            }
            aufnehmen(sichtbar, anker, anhang);
        }
        if (planen && !ganze.isEmpty() && !sichtbar.isEmpty()) sichtbar.get(0).planbar = ganze;
        for (int i = 0; i < sichtbar.size(); i++) {
            boolean erste = i == 0, letzte = i == sichtbar.size() - 1;
            sichtbar.get(i).lage = erste && letzte ? EINZELN : erste ? OBEN : letzte ? UNTEN : MITTE;
        }
        zeilen.addAll(sichtbar);
    }

    private void aufnehmen(List<Zeile> sichtbar, Zeile anker, List<Zeile> anhang) {
        if (anker == null) return;
        sichtbar.add(anker);
        anker.aufgeklappt = !anhang.isEmpty() && aufgeklappt.contains(anker.id());
        if (anker.aufgeklappt) sichtbar.addAll(anhang);
        anhang.clear();
    }

    /** Wartete es nur auf To-Dos, die inzwischen im Widget abgehakt sind? */
    private boolean istFrei(JSONObject todo) {
        JSONArray davor = liste(todo, "n");
        if (davor.length() == 0 || todo.optBoolean("s")) return false;
        for (int i = 0; i < davor.length(); i++) if (!erledigt.contains(davor.optString(i))) return false;
        return true;
    }

    private void geschafftAnhaengen() {
        if (geschafft.isEmpty()) return;
        Zeile kopf = new Zeile(Art.GESCHAFFT, new JSONObject());
        kopf.text = "Heute geschafft · " + geschafft.size();
        kopf.aufgeklappt = aufgeklappt.contains(GESCHAFFT);
        zeilen.add(kopf);
        if (!kopf.aufgeklappt) return;
        for (JSONObject todo : geschafft) {
            Zeile zeile = zeile(todo, todo.optString("c"));
            zeile.fertig = true;
            zeilen.add(zeile);
        }
    }

    private static Zeile zeile(JSONObject todo, String farbe) {
        Zeile zeile = new Zeile(Art.TODO, todo);
        zeile.text = todo.optString("t");
        zeile.farbe = farbe;
        return zeile;
    }

    private static List<JSONObject> mitAnhang(JSONObject karte) {
        List<JSONObject> alle = new ArrayList<>();
        for (JSONObject todo : objekte(liste(karte, "z"))) alle.addAll(mitAnhangEines(todo));
        return alle;
    }

    private static List<JSONObject> mitAnhangEines(JSONObject todo) {
        List<JSONObject> alle = objekte(liste(todo, "f"));
        alle.add(0, todo);
        return alle;
    }

    private static JSONArray liste(JSONObject von, String name) {
        JSONArray liste = von.optJSONArray(name);
        return liste == null ? new JSONArray() : liste;
    }

    private static List<JSONObject> objekte(JSONArray liste) {
        List<JSONObject> alle = new ArrayList<>();
        for (int i = 0; i < liste.length(); i++) {
            JSONObject eines = liste.optJSONObject(i);
            if (eines != null) alle.add(eines);
        }
        return alle;
    }
}

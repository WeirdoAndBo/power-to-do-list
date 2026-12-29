package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.Set;

/** Die Kopie des Tagesplans für das Widget. Sie liegt nur im geschützten Speicher dieser App. */
final class Stand {
    private static final String DATEI = "widget";
    private static final String TAGESPLAN = "tagesplan";
    private static final String AUFGEKLAPPT = "aufgeklappt";
    private static final String AUFGEKLAPPT_TAG = "aufgeklappt_tag";

    private final JSONObject daten;

    private Stand(JSONObject daten) {
        this.daten = daten;
    }

    static void speichern(Context context, JSONObject tagesplan) {
        ablage(context).edit().putString(TAGESPLAN, tagesplan.toString()).apply();
    }

    static Stand lesen(Context context) {
        String text = ablage(context).getString(TAGESPLAN, null);
        try {
            return new Stand(text == null ? null : new JSONObject(text));
        } catch (JSONException e) {
            return new Stand(null);
        }
    }

    private static SharedPreferences ablage(Context context) {
        return context.getSharedPreferences(DATEI, Context.MODE_PRIVATE);
    }

    /** Stunde, zu der in der App ein neuer Tag beginnt (0 oder 4 Uhr). */
    private int wechsel() {
        return daten == null ? 4 : daten.optInt("wechsel", 4);
    }

    String heuteTag() {
        return LocalDateTime.now().minusHours(wechsel()).toLocalDate().toString();
    }

    /** Der Plan von heute { karten, fertig } oder null, wenn es für heute (noch) keinen Stand gibt. Lesen über Karten. */
    JSONObject heute() {
        JSONObject tage = daten == null ? null : daten.optJSONObject("tage");
        return tage == null ? null : tage.optJSONObject(heuteTag());
    }

    /** Was heute im Widget aufgeklappt ist. Gilt nur im Widget und nur bis zum nächsten Tag. */
    Set<String> aufgeklappt(Context context) {
        SharedPreferences ablage = ablage(context);
        return heuteTag().equals(ablage.getString(AUFGEKLAPPT_TAG, null))
                ? new HashSet<>(ablage.getStringSet(AUFGEKLAPPT, new HashSet<>())) : new HashSet<>();
    }

    void umklappen(Context context, String id) {
        Set<String> neu = aufgeklappt(context);
        if (!neu.remove(id)) neu.add(id);
        ablage(context).edit().putStringSet(AUFGEKLAPPT, neu).putString(AUFGEKLAPPT_TAG, heuteTag()).commit();
    }

    /** Die Bereiche der Liste [{ i: ID, n: Name, c: Farbe }], leer vor dem ersten Öffnen der App */
    JSONArray bereiche() {
        JSONArray bereiche = daten == null ? null : daten.optJSONArray("bereiche");
        return bereiche == null ? new JSONArray() : bereiche;
    }

    /** Der Bereich, dessen Eingabezeile zuerst den Cursor bekommt */
    String vorne() {
        return daten == null ? "" : daten.optString("vorne");
    }

    long naechsterTagMillis() {
        LocalDateTime jetzt = LocalDateTime.now();
        return jetzt.minusHours(wechsel()).toLocalDate().plusDays(1).atTime(wechsel(), 1)
                .atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}

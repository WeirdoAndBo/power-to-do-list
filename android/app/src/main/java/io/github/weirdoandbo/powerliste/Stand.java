package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Die Kopie des Tagesplans für das Widget. Sie liegt nur im geschützten Speicher dieser App. */
final class Stand {
    private static final String DATEI = "widget";
    private static final String TAGESPLAN = "tagesplan";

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

    /** Die To-Dos von heute oder null, wenn es für heute (noch) keinen Stand gibt. */
    JSONArray heute() {
        JSONObject tage = daten == null ? null : daten.optJSONObject("tage");
        LocalDate tag = LocalDateTime.now().minusHours(wechsel()).toLocalDate();
        return tage == null ? null : tage.optJSONArray(tag.toString());
    }

    long naechsterTagMillis() {
        LocalDateTime jetzt = LocalDateTime.now();
        return jetzt.minusHours(wechsel()).toLocalDate().plusDays(1).atTime(wechsel(), 1)
                .atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}

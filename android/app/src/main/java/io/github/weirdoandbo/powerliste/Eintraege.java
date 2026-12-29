package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Was im Plus-Widget eingetragen wurde und noch nicht in der Liste steht. Wie bei Haken schreibt nur die Web-App in die
 * Liste (bruecke.js, powerEintraege). Erst wenn sie es bestätigt, verschwindet der Eintrag hier.
 */
final class Eintraege {
    private Eintraege() { }

    private static SharedPreferences ablage(Context context) {
        return context.getSharedPreferences("eintraege", Context.MODE_PRIVATE);
    }

    /** wahl = Art, Wiederholung oder Datum aus dem Menü am „+“ (wie entryChoice in js/app/07-eingabe.js), sonst null */
    static void neu(Context context, String bereich, String text, JSONObject wahl) {
        String nr = UUID.randomUUID().toString();
        try {
            ablage(context).edit().putString(nr, new JSONObject().put("nr", nr).put("cat", bereich).put("text", text)
                    .put("wahl", wahl == null ? JSONObject.NULL : wahl).put("zeit", System.currentTimeMillis()).toString()).commit();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    static void uebernommen(Context context, String nr) {
        ablage(context).edit().remove(nr).commit();
    }

    /** In der Reihenfolge, in der sie eingetragen wurden */
    static JSONArray alle(Context context) {
        List<JSONObject> alle = new ArrayList<>();
        for (Object text : ablage(context).getAll().values()) {
            try {
                alle.add(new JSONObject(String.valueOf(text)));
            } catch (JSONException e) {
                // Unlesbar: auslassen
            }
        }
        alle.sort((a, b) -> Long.compare(a.optLong("zeit"), b.optLong("zeit")));
        return new JSONArray(alle);
    }
}

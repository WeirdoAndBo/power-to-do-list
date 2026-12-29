package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Map;

/**
 * Was im Widget abgehakt (oder wieder geöffnet) wurde und noch nicht in der Liste steht. Die Liste selbst ändert nur die
 * Web-App (bruecke.js), sobald sie läuft. Bis dahin merkt sich Android hier nur den Wunsch.
 */
final class Haken {
    private Haken() { }

    private static SharedPreferences ablage(Context context) {
        return context.getSharedPreferences("haken", Context.MODE_PRIVATE);
    }

    static JSONObject zu(Context context, String id) {
        String text = ablage(context).getString(id, null);
        try {
            return text == null ? null : new JSONObject(text);
        } catch (JSONException e) {
            return null;
        }
    }

    static void setzen(Context context, String id, boolean fertig, String tag) {
        try {
            String haken = new JSONObject().put("id", id).put("fertig", fertig).put("tag", tag)
                    .put("zeit", System.currentTimeMillis()).toString();
            ablage(context).edit().putString(id, haken).commit();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Die App hat es übernommen. Wurde inzwischen noch einmal getippt, bleibt der neuere Wunsch stehen. */
    static void uebernommen(Context context, String id, long zeit) {
        JSONObject haken = zu(context, id);
        if (haken != null && haken.optLong("zeit") == zeit) ablage(context).edit().remove(id).commit();
    }

    static JSONArray alle(Context context) {
        JSONArray alle = new JSONArray();
        for (Map.Entry<String, ?> eintrag : ablage(context).getAll().entrySet()) {
            JSONObject haken = zu(context, eintrag.getKey());
            if (haken != null) alle.put(haken);
        }
        return alle;
    }
}

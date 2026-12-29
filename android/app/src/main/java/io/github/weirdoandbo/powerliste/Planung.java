package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Was im Widget „Heute“ mit dem Planungsschalter aus dem Tag genommen wurde und noch nicht in der Liste steht. Wie bei
 * Haken ändert die Liste nur die Web-App (bruecke.js, powerPlanung).
 */
final class Planung {
    private Planung() { }

    private static SharedPreferences ablage(Context context) {
        return context.getSharedPreferences("planung", Context.MODE_PRIVATE);
    }

    /** heraus = false nimmt den Wunsch zurück, solange die App ihn noch nicht übernommen hat */
    static void setzen(Context context, String id, boolean heraus, String tag) {
        if (!heraus) {
            ablage(context).edit().remove(id).commit();
            return;
        }
        try {
            ablage(context).edit().putString(id, new JSONObject().put("id", id).put("tag", tag)
                    .put("zeit", System.currentTimeMillis()).toString()).commit();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    static void uebernommen(Context context, String id, long zeit) {
        JSONArray alle = alle(context);
        for (int i = 0; i < alle.length(); i++) {
            JSONObject eines = alle.optJSONObject(i);
            if (eines.optString("id").equals(id) && eines.optLong("zeit") == zeit) setzen(context, id, false, null);
        }
    }

    static JSONArray alle(Context context) {
        JSONArray alle = new JSONArray();
        for (Object text : ablage(context).getAll().values()) {
            try {
                alle.put(new JSONObject(String.valueOf(text)));
            } catch (JSONException e) {
                // Unlesbar: auslassen
            }
        }
        return alle;
    }
}

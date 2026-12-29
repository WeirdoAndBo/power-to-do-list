package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Paint;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

/** Liefert dem Widget die einzelnen Zeilen. */
public class HeuteZeilen extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Zeilen(getApplicationContext());
    }

    private static final class Zeilen implements RemoteViewsFactory {
        private final Context context;
        private JSONArray heute = new JSONArray();
        private String tag = "";

        Zeilen(Context context) {
            this.context = context;
        }

        @Override
        public void onDataSetChanged() {
            Stand stand = Stand.lesen(context);
            tag = stand.heuteTag();
            JSONArray neu = stand.heuteMitHaken(context);
            heute = neu == null ? new JSONArray() : neu;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews zeile = new RemoteViews(context.getPackageName(), R.layout.widget_zeile);
            JSONObject todo = heute.optJSONObject(position);
            if (todo == null) return zeile;
            boolean wartet = todo.optBoolean("w");
            zeile.setTextViewText(R.id.text, todo.optString("t"));
            boolean fertig = todo.optBoolean("d");
            zeile.setTextColor(R.id.text, context.getColor(wartet || fertig ? R.color.leise : R.color.text));
            zeile.setInt(R.id.text, "setPaintFlags",
                    Paint.ANTI_ALIAS_FLAG | (fertig ? Paint.STRIKE_THRU_TEXT_FLAG : 0));
            zeile.setImageViewResource(R.id.haken, fertig ? R.drawable.kreis_voll : R.drawable.kreis_leer);
            zeile.setInt(R.id.haken, "setColorFilter", farbe(todo.optString("c")));
            zeile.setContentDescription(R.id.haken,
                    (fertig ? "Wieder öffnen: " : "Abhaken: ") + todo.optString("t"));
            zeile.setOnClickFillInIntent(R.id.zeile, new Intent());
            // Noch gesperrt (Freischaltdatum): Der Kreis öffnet wie der Text die App
            zeile.setOnClickFillInIntent(R.id.haken, todo.optBoolean("s") ? new Intent() : new Intent()
                    .putExtra(TippActivity.ID, todo.optString("i"))
                    .putExtra(TippActivity.FERTIG, !fertig)
                    .putExtra(TippActivity.TAG, tag));
            return zeile;
        }

        private int farbe(String wert) {
            try {
                return Color.parseColor(wert);
            } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) {
                return context.getColor(R.color.leise);
            }
        }

        @Override public int getCount() { return heute.length(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public void onCreate() { }
        @Override public void onDestroy() { }
    }
}

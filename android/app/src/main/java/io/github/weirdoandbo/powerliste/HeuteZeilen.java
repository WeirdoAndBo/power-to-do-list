package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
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

        Zeilen(Context context) {
            this.context = context;
        }

        @Override
        public void onDataSetChanged() {
            JSONArray neu = Stand.lesen(context).heute();
            heute = neu == null ? new JSONArray() : neu;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews zeile = new RemoteViews(context.getPackageName(), R.layout.widget_zeile);
            JSONObject todo = heute.optJSONObject(position);
            if (todo == null) return zeile;
            boolean wartet = todo.optBoolean("w");
            zeile.setTextViewText(R.id.text, todo.optString("t"));
            zeile.setTextColor(R.id.text, context.getColor(wartet ? R.color.leise : R.color.text));
            zeile.setInt(R.id.farbe, "setBackgroundColor", farbe(todo.optString("c")));
            zeile.setOnClickFillInIntent(R.id.zeile, new Intent());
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

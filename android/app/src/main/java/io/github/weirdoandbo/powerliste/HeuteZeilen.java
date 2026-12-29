package io.github.weirdoandbo.powerliste;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import java.util.ArrayList;
import java.util.List;

/** Zeichnet die Zeilen des Widgets im Aussehen des Tagesplans (css/tagesplan.css). Was wo steht, entscheidet Karten. */
public class HeuteZeilen extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Zeilen(getApplicationContext());
    }

    private static final class Zeilen implements RemoteViewsFactory {
        private static final int WICHTIG = 0xffe5261c;

        private final Context context;
        private List<Karten.Zeile> zeilen = new ArrayList<>();
        private String tag = "";

        Zeilen(Context context) {
            this.context = context;
        }

        @Override
        public void onDataSetChanged() {
            tag = Stand.lesen(context).heuteTag();
            Karten karten = Karten.lesen(context);
            zeilen = karten == null ? new ArrayList<>() : karten.zeilen;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            List<Karten.Zeile> alle = zeilen;
            if (position >= alle.size()) return new RemoteViews(context.getPackageName(), R.layout.widget_abschnitt);
            Karten.Zeile zeile = alle.get(position);
            switch (zeile.art) {
                case PAUSE: return pause(zeile);
                case ABSCHNITT: return abschnitt(zeile);
                case GESCHAFFT: return geschafft(zeile);
                default: return todo(zeile);
            }
        }

        private RemoteViews todo(Karten.Zeile zeile) {
            RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget_zeile);
            int farbe = farbe(zeile.farbe);
            boolean blass = zeile.grau || zeile.fertig || zeile.heraus;
            boolean oben = zeile.lage == Karten.EINZELN || zeile.lage == Karten.OBEN;
            ansicht.setViewPadding(R.id.zeile, dp(10), oben ? dp(8) : 0, dp(10), 0); // Abstand zwischen den Karten
            ansicht.setInt(R.id.rand, "setImageLevel", zeile.lage);
            ansicht.setInt(R.id.rand, "setColorFilter", farbe);
            ansicht.setInt(R.id.flaeche, "setImageLevel", zeile.lage);

            ansicht.setTextViewText(R.id.text, zeile.text);
            ansicht.setTextColor(R.id.text, context.getColor(blass ? R.color.plan_leise : R.color.plan_text));
            ansicht.setInt(R.id.text, "setPaintFlags",
                    Paint.ANTI_ALIAS_FLAG | (zeile.fertig ? Paint.STRIKE_THRU_TEXT_FLAG : 0));
            String unten = zeile.todo.optString("u");
            ansicht.setViewVisibility(R.id.unten, unten.isEmpty() ? View.GONE : View.VISIBLE);
            ansicht.setTextViewText(R.id.unten, unten);
            ansicht.setTextColor(R.id.unten, mischen(farbe, R.color.plan_text, 0.75f));

            boolean wichtig = zeile.todo.optBoolean("v") && !zeile.fertig;
            ansicht.setImageViewResource(R.id.haken, kreis(zeile, wichtig));
            ansicht.setInt(R.id.haken, "setColorFilter",
                    wichtig ? WICHTIG : zeile.fertig ? farbe : mischen(farbe, R.color.plan_leise, 0.7f));
            ansicht.setInt(R.id.haken, "setImageAlpha", zeile.grau ? 107 : 255);
            ansicht.setContentDescription(R.id.haken, (zeile.fertig ? "Wieder öffnen: " : "Abhaken: ") + zeile.text);

            boolean klappt = zeile.dahinter > 0;
            ansicht.setViewVisibility(R.id.mehr, klappt ? View.VISIBLE : View.GONE);
            ansicht.setTextViewText(R.id.mehr, pfeil(zeile) + " " + zeile.dahinter);
            ansicht.setContentDescription(R.id.mehr, zeile.aufgeklappt ? "Einklappen" : "Was danach kommt zeigen: " + zeile.dahinter);
            if (klappt) ansicht.setOnClickFillInIntent(R.id.mehr, klappen(zeile.id()));

            ansicht.setViewVisibility(R.id.schalter, zeile.planbar == null ? View.GONE : View.VISIBLE);
            if (zeile.planbar != null) {
                ansicht.setImageViewResource(R.id.schalter, zeile.heraus ? R.drawable.schalter_aus : R.drawable.schalter_an);
                ansicht.setInt(R.id.schalter, "setColorFilter", zeile.heraus ? context.getColor(R.color.plan_leise) : farbe);
                ansicht.setContentDescription(R.id.schalter, (zeile.heraus ? "Wieder für heute planen: " : "Aus dem Tag nehmen: ") + zeile.text);
                ansicht.setOnClickFillInIntent(R.id.schalter, new Intent().putExtra(TippActivity.PLANEN, zeile.planbar)
                        .putExtra(TippActivity.HERAUS, !zeile.heraus).putExtra(TippActivity.TAG, tag));
            }

            Intent zeigen = new Intent().putExtra(TippActivity.ZEIGEN, zeile.id());
            ansicht.setOnClickFillInIntent(R.id.zeile, zeigen);
            // Noch gesperrt (Freischaltdatum): Der Kreis zeigt wie der Text das To-Do in der App
            ansicht.setOnClickFillInIntent(R.id.haken, zeile.todo.optBoolean("s") ? zeigen : new Intent()
                    .putExtra(TippActivity.ID, zeile.id())
                    .putExtra(TippActivity.FERTIG, !zeile.fertig)
                    .putExtra(TippActivity.TAG, tag));
            return ansicht;
        }

        private static int kreis(Karten.Zeile zeile, boolean wichtig) {
            if (zeile.fertig) return R.drawable.kreis_voll;
            switch (zeile.todo.optString("a")) {
                case "wdh": return R.drawable.kreis_wiederholt;
                case "liste": return R.drawable.kreis_liste;
                case "zeit": return R.drawable.kreis_zeit;
                default: return wichtig ? R.drawable.kreis_wichtig : R.drawable.kreis_leer;
            }
        }

        private RemoteViews abschnitt(Karten.Zeile zeile) {
            RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget_abschnitt);
            ansicht.setTextViewText(R.id.text, zeile.text);
            ansicht.setOnClickFillInIntent(R.id.zeile, new Intent());
            return ansicht;
        }

        private RemoteViews pause(Karten.Zeile zeile) {
            RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget_pause);
            int farbe = farbe(zeile.farbe);
            ansicht.setInt(R.id.rand, "setBackgroundColor", farbe);
            ansicht.setInt(R.id.text, "setBackgroundColor", mischen(farbe, R.color.plan_karte, 0.7f));
            ansicht.setTextViewText(R.id.text, zeile.text);
            ansicht.setOnClickFillInIntent(R.id.zeile, new Intent());
            return ansicht;
        }

        private RemoteViews geschafft(Karten.Zeile zeile) {
            RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget_geschafft);
            ansicht.setTextViewText(R.id.text, pfeil(zeile) + "  " + zeile.text);
            ansicht.setOnClickFillInIntent(R.id.zeile, klappen(Karten.GESCHAFFT));
            return ansicht;
        }

        private static String pfeil(Karten.Zeile zeile) {
            return zeile.aufgeklappt ? "⌄" : "›";
        }

        private Intent klappen(String id) {
            return new Intent().putExtra(TippActivity.KLAPPEN, id).putExtra(TippActivity.TAG, tag);
        }

        private int farbe(String wert) {
            try {
                return Color.parseColor(wert);
            } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) {
                return context.getColor(R.color.plan_leise);
            }
        }

        /** Wie color-mix im CSS: so viel von der Farbe, der Rest von der anderen */
        private int mischen(int farbe, int andere, float anteil) {
            int rest = context.getColor(andere);
            return Color.rgb(
                    Math.round(Color.red(farbe) * anteil + Color.red(rest) * (1 - anteil)),
                    Math.round(Color.green(farbe) * anteil + Color.green(rest) * (1 - anteil)),
                    Math.round(Color.blue(farbe) * anteil + Color.blue(rest) * (1 - anteil)));
        }

        private int dp(int wert) {
            return Math.round(wert * context.getResources().getDisplayMetrics().density);
        }

        @Override public int getCount() { return zeilen.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 4; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public void onCreate() { }
        @Override public void onDestroy() { }
    }
}

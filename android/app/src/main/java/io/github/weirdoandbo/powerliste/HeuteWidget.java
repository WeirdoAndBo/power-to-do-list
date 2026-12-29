package io.github.weirdoandbo.powerliste;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

/** Widget „Heute“: der Tagesplan und ein „+“ zum Eintragen. */
public class HeuteWidget extends AppWidgetProvider {

    static void auffrischen(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        zeigen(context, manager, manager.getAppWidgetIds(new ComponentName(context, HeuteWidget.class)));
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        zeigen(context, manager, ids);
    }

    @SuppressWarnings("deprecation") // Der Ersatz für setRemoteAdapter(…, Intent) braucht Android 12
    private static void zeigen(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        Stand stand = Stand.lesen(context);
        Karten heute = Karten.lesen(context);
        int anzahl = heute == null ? 0 : heute.zeilen.size();
        int offen = heute == null ? 0 : heute.offen;

        for (int id : ids) {
            RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget);
            ansicht.setTextViewText(R.id.titel, offen == 0 ? "Heute" : "Heute · " + offen);
            ansicht.setTextViewText(R.id.leer, heute == null
                    ? "Öffne die App einmal, dann steht hier dein Tagesplan."
                    : "Nichts mehr geplant für heute.");
            ansicht.setViewVisibility(R.id.leer, anzahl == 0 ? View.VISIBLE : View.GONE);
            ansicht.setViewVisibility(R.id.liste, anzahl == 0 ? View.GONE : View.VISIBLE);

            Intent zeilen = new Intent(context, HeuteZeilen.class)
                    .setData(Uri.parse("widget:" + id)); // je Widget eine eigene Liste
            ansicht.setRemoteAdapter(R.id.liste, zeilen);

            Intent oeffnen = new Intent(context, MainActivity.class).setAction(Intent.ACTION_VIEW)
                    .putExtra(MainActivity.ZIEL, "");
            ansicht.setOnClickPendingIntent(R.id.kopf, PendingIntent.getActivity(context, 0, oeffnen,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            ansicht.setPendingIntentTemplate(R.id.liste, PendingIntent.getActivity(context, 1,
                    new Intent(context, TippActivity.class)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION),
                    // Veränderbar, weil jede Zeile ihr To-Do dazuschreibt
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
            boolean planen = heute != null && heute.planen;
            ansicht.setImageViewResource(R.id.planen_schalter, planen ? R.drawable.schalter_an : R.drawable.schalter_aus);
            ansicht.setInt(R.id.planen_schalter, "setColorFilter",
                    context.getColor(planen ? R.color.plan_text : R.color.plan_leise));
            ansicht.setContentDescription(R.id.planen, planen ? "Planen ausschalten" : "Planen: To-Dos aus dem Tag nehmen");
            ansicht.setOnClickPendingIntent(R.id.planen, PendingIntent.getActivity(context, 5,
                    new Intent(context, TippActivity.class).putExtra(TippActivity.KLAPPEN, Karten.PLANEN)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            Intent neu = new Intent(context, EintragenActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra(EintragenActivity.HEUTE, true);
            ansicht.setOnClickPendingIntent(R.id.neu, PendingIntent.getActivity(context, 2, neu,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

            manager.updateAppWidget(id, ansicht);
        }
        manager.notifyAppWidgetViewDataChanged(ids, R.id.liste);
        weckerStellen(context, stand, ids);
    }

    /** Kurz nach dem Tageswechsel neu zeichnen. Weckt das Handy nicht auf, sondern wartet, bis es ohnehin wach ist. */
    private static void weckerStellen(Context context, Stand stand, int[] ids) {
        Intent update = new Intent(context, HeuteWidget.class)
                .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        PendingIntent spaeter = PendingIntent.getBroadcast(context, 3, update,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        context.getSystemService(AlarmManager.class).set(AlarmManager.RTC, stand.naechsterTagMillis(), spaeter);
    }
}

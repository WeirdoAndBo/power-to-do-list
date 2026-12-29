package io.github.weirdoandbo.powerliste;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Widget „Neues To-Do“: der runde „+“-Knopf vom Computer. Er öffnet nur die Eingabezeilen, nicht die App. */
public class PlusWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews ansicht = new RemoteViews(context.getPackageName(), R.layout.widget_plus);
        ansicht.setOnClickPendingIntent(R.id.neu, PendingIntent.getActivity(context, 4,
                new Intent(context, EintragenActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        manager.updateAppWidget(ids, ansicht);
    }
}

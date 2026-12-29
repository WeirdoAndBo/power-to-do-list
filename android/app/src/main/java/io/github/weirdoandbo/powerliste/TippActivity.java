package io.github.weirdoandbo.powerliste;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Nimmt Tipper auf eine Zeile des Widgets entgegen und ist nie zu sehen. Alle Zeilen teilen sich in Android ein Ziel,
 * deshalb entscheidet sich erst hier: Kreis = abhaken, Text = App öffnen.
 */
public class TippActivity extends Activity {
    static final String ID = "id";
    static final String FERTIG = "fertig";
    static final String TAG = "tag";

    @Override
    protected void onCreate(Bundle vorher) {
        super.onCreate(vorher);
        Intent tipp = getIntent();
        String id = tipp.getStringExtra(ID);
        if (id == null) {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else {
            Haken.setzen(this, id, tipp.getBooleanExtra(FERTIG, true), tipp.getStringExtra(TAG));
            HeuteWidget.auffrischen(this);
            MainActivity.hakenUebernehmen();
        }
        finish();
    }
}

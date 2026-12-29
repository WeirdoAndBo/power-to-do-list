package io.github.weirdoandbo.powerliste;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Nimmt Tipper auf eine Zeile des Widgets entgegen und ist nie zu sehen. Alle Zeilen teilen sich in Android ein Ziel,
 * deshalb entscheidet sich erst hier: Kreis = abhaken, Pfeil = auf- und zuklappen, Text = das To-Do in
 * der App zeigen.
 */
public class TippActivity extends Activity {
    static final String ID = "id";
    static final String FERTIG = "fertig";
    static final String TAG = "tag";
    static final String PLANEN = "planen";
    static final String HERAUS = "heraus";
    static final String KLAPPEN = "klappen";
    static final String ZEIGEN = "zeigen";

    @Override
    protected void onCreate(Bundle vorher) {
        super.onCreate(vorher);
        Intent tipp = getIntent();
        String id = tipp.getStringExtra(ID);
        String zeigen = tipp.getStringExtra(ZEIGEN);
        String klappen = tipp.getStringExtra(KLAPPEN);
        String planen = tipp.getStringExtra(PLANEN);
        if (planen != null) {
            Planung.setzen(this, planen, tipp.getBooleanExtra(HERAUS, true), tipp.getStringExtra(TAG));
            HeuteWidget.auffrischen(this);
            MainActivity.uebergeben();
        } else if (klappen != null) {
            Stand.lesen(this).umklappen(this, klappen);
            HeuteWidget.auffrischen(this);
        } else if (id == null) {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra(MainActivity.ZIEL, zeigen == null ? "" : zeigen));
        } else {
            Haken.setzen(this, id, tipp.getBooleanExtra(FERTIG, true), tipp.getStringExtra(TAG));
            HeuteWidget.auffrischen(this);
            MainActivity.uebergeben();
        }
        finish();
    }
}

package io.github.weirdoandbo.powerliste;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.NumberPicker;
import android.widget.PopupMenu;
import android.widget.Switch;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/**
 * Eintragen vom Startbildschirm aus: über dem Hintergrund liegen dieselben Eingabezeilen wie am runden „+“ am Computer
 * (fabRowsHtml in js/app/06-navigation.js), eine je Bereich. Das „+“ links wählt Art, Wiederholung und Datum.
 */
public class EintragenActivity extends Activity {
    /** Vom „+“ am Widget „Heute“: Der Schalter „Für heute“ ist gleich an */
    static final String HEUTE = "heute";

    private static final String[] ARTEN = {"single", "list", "theme"};
    private static final int[] ART_NAMEN = {R.string.art_einzeln, R.string.art_liste, R.string.art_karte};
    private static final int[] ART_SYMBOLE = {R.drawable.kreis_leer, R.drawable.art_liste, R.drawable.art_karte};
    private static final String[] EINHEITEN = {"day", "week", "month", "year"};
    private static final int MENUE_TAEGLICH = 10, MENUE_WOCHENTAGE = 11, MENUE_ABSTAND = 12, MENUE_EINMAL = 13, MENUE_DATUM = 20, MENUE_OHNE_DATUM = 21;

    private final List<Zeile> zeilen = new ArrayList<>();
    private LocalDate heute;
    private Switch schalter;

    @Override
    protected void onCreate(Bundle vorher) {
        super.onCreate(vorher);
        Stand stand = Stand.lesen(this);
        heute = LocalDate.parse(stand.heuteTag());
        JSONArray bereiche = stand.bereiche();
        if (bereiche.length() == 0) {
            Toast.makeText(this, R.string.erst_oeffnen, Toast.LENGTH_LONG).show();
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        getWindow().setDecorFitsSystemWindows(false); // Der dunkle Streifen reicht bis zum unteren Rand
        setContentView(R.layout.eintragen);
        View grund = findViewById(R.id.grund);
        grund.setOnClickListener(view -> finish());
        grund.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets rand = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            findViewById(R.id.oben).setPadding(rand.left + dp(16), rand.top + dp(16), rand.right + dp(16), 0);
            findViewById(R.id.streifen).setPadding(rand.left + dp(16), dp(8), rand.right + dp(16), rand.bottom + dp(8));
            return WindowInsets.CONSUMED;
        });
        schalter = findViewById(R.id.heute);
        schalter.setOnCheckedChangeListener((view, an) -> beschriften());
        findViewById(R.id.zu).setOnClickListener(view -> finish());
        LinearLayout liste = findViewById(R.id.zeilen);
        for (int i = 0; i < bereiche.length(); i++) {
            zeilen.add(new Zeile(bereiche.optJSONObject(i), liste));
        }
        zweck(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        zweck(intent);
    }

    private void zweck(Intent intent) {
        schalter.setChecked(intent.getBooleanExtra(HEUTE, false));
        beschriften();
        // Erst antippen, welcher Bereich es sein soll: Bis dahin ist keine Zeile offen
        findViewById(R.id.grund).requestFocus();
    }

    private void beschriften() {
        for (Zeile zeile : zeilen) {
            zeile.feld.setHint(getString(schalter.isChecked() ? R.string.heute_in : R.string.neu_in, zeile.name));
        }
    }

    @Override
    public void onWindowFocusChanged(boolean da) {
        super.onWindowFocusChanged(da);
        // Auch nach dem Menü am „+“ soll die Tastatur wieder da sein
        View feld = getCurrentFocus();
        if (da && feld instanceof EditText) {
            tastatur(feld, 5);
        }
    }

    /**
     * Öffnet die Tastatur zum Feld. Android übergeht die Bitte, solange es das Feld gerade erst übernimmt (erster Tipp
     * in eine Zeile), darum kurz danach noch einmal nachsehen.
     */
    private void tastatur(View feld, int versuche) {
        feld.post(() -> {
            WindowInsets insets = feld.getRootWindowInsets();
            if (!feld.hasFocus() || insets == null || insets.isVisible(WindowInsets.Type.ime())) return;
            getSystemService(InputMethodManager.class).showSoftInput(feld, 0);
            if (versuche > 1) feld.postDelayed(() -> tastatur(feld, versuche - 1), 150);
        });
    }

    /** Eine Eingabezeile. Sie wird zweizeilig, solange der Cursor darin steht oder schon etwas eingetippt ist. */
    private final class Zeile {
        final JSONObject bereich;
        final String name;
        final EditText feld;
        final ImageButton art;
        final ImageButton haken;
        final FrameLayout rahmen;
        String gewaehlt; // Art oder null
        JSONObject wiederholung;
        LocalDate datum;

        Zeile(JSONObject daten, ViewGroup liste) {
            bereich = daten;
            name = daten.optString("n");
            rahmen = (FrameLayout) getLayoutInflater().inflate(R.layout.eintragen_zeile, liste, false);
            liste.addView(rahmen);
            feld = rahmen.findViewById(R.id.feld);
            art = rahmen.findViewById(R.id.art);
            haken = rahmen.findViewById(R.id.eintragen);
            int farbe;
            try {
                farbe = Color.parseColor(daten.optString("c"));
            } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) {
                farbe = getColor(R.color.plan_leise);
            }
            int darauf = Color.luminance(farbe) > 0.45 ? 0xff1c1f23 : Color.WHITE;
            for (ImageButton knopf : new ImageButton[]{art, haken}) {
                knopf.setBackgroundTintList(ColorStateList.valueOf(farbe));
                knopf.setImageTintList(ColorStateList.valueOf(darauf));
            }
            haken.setContentDescription(getString(R.string.eintragen_in, name));
            art.setOnClickListener(view -> menue());
            haken.setOnClickListener(view -> eintragen());
            feld.setOnEditorActionListener((view, aktion, taste) -> {
                if (taste == null || taste.getAction() == android.view.KeyEvent.ACTION_DOWN) eintragen();
                return true;
            });
            feld.setOnFocusChangeListener((view, da) -> {
                anordnen();
                if (da) tastatur(feld, 5);
            });
            anordnen();
        }

        private void anordnen() {
            boolean offen = feld.hasFocus() || feld.length() > 0;
            haken.setVisibility(offen ? View.VISIBLE : View.GONE);
            feld.setPaddingRelative(dp(offen ? 16 : 53), offen ? dp(12) : 0, dp(16), offen ? dp(46) : 0);
            ViewGroup.LayoutParams mass = feld.getLayoutParams();
            mass.height = dp(offen ? 88 : 46);
            feld.setLayoutParams(mass);
        }

        void eintragen() {
            String text = feld.getText().toString().trim();
            if (text.isEmpty()) {
                feld.requestFocus();
                return;
            }
            boolean fuerHeute = schalter.isChecked();
            Eintraege.neu(EintragenActivity.this, bereich, text, wahl(), fuerHeute);
            if (fuerHeute) HeuteWidget.auffrischen(EintragenActivity.this);
            feld.setText("");
            gewaehlt = null;
            wiederholung = null;
            datum = null;
            symbol();
            feld.requestFocus();
            boolean laeuft = MainActivity.uebergeben();
            Toast.makeText(EintragenActivity.this, getString(fuerHeute ? R.string.steht_heute
                            : laeuft ? R.string.liegt_in : R.string.kommt_in, text, name),
                    Toast.LENGTH_SHORT).show();
        }

        private JSONObject wahl() {
            if (gewaehlt == null && wiederholung == null && datum == null) return null;
            try {
                return new JSONObject().put("kind", gewaehlt == null ? JSONObject.NULL : gewaehlt)
                        .put("rep", wiederholung == null ? JSONObject.NULL : wiederholung)
                        .put("due", datum == null ? JSONObject.NULL : datum.toString());
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
        }

        /** Statt des „+“ steht das Symbol der Wahl, wie in der App */
        private void symbol() {
            int bild = R.drawable.plus_klein;
            for (int i = 0; i < ARTEN.length; i++) if (ARTEN[i].equals(gewaehlt)) bild = ART_SYMBOLE[i];
            if (gewaehlt == null && wiederholung != null) bild = R.drawable.kreis_wiederholt;
            if (gewaehlt == null && datum != null) bild = R.drawable.kreis_zeit;
            art.setImageResource(bild);
        }

        private void menue() {
            feld.requestFocus();
            PopupMenu menue = new PopupMenu(EintragenActivity.this, art);
            for (int i = 0; i < ARTEN.length; i++) {
                menue.getMenu().add(1, i, i, ART_NAMEN[i]).setCheckable(true).setChecked(ARTEN[i].equals(gewaehlt));
            }
            android.view.SubMenu wieder = menue.getMenu().addSubMenu(2, 9, 9, wiederholung == null
                    ? getString(R.string.wiederkehrend) : getString(R.string.wiederkehrend) + ": " + wiederholungText());
            wieder.add(0, MENUE_TAEGLICH, 0, R.string.taeglich);
            wieder.add(0, MENUE_WOCHENTAGE, 1, R.string.wochentage);
            wieder.add(0, MENUE_ABSTAND, 2, R.string.alle_x);
            if (wiederholung != null) wieder.add(0, MENUE_EINMAL, 3, R.string.nicht_wiederholen);
            menue.getMenu().add(3, MENUE_DATUM, 10, datum == null ? getString(R.string.getimt)
                    : getString(R.string.getimt) + ": " + tag(datum));
            if (datum != null) menue.getMenu().add(3, MENUE_OHNE_DATUM, 11, R.string.ohne_datum);
            menue.setOnMenuItemClickListener(punkt -> {
                gewaehltImMenue(punkt.getItemId());
                return true;
            });
            menue.show();
        }

        private void gewaehltImMenue(int punkt) {
            if (punkt < ARTEN.length) {
                gewaehlt = ARTEN[punkt].equals(gewaehlt) ? null : ARTEN[punkt];
            } else if (punkt == MENUE_TAEGLICH) {
                wiederholen(true, null, null, 2, heute);
            } else if (punkt == MENUE_WOCHENTAGE) {
                wochentageWaehlen();
            } else if (punkt == MENUE_ABSTAND) {
                abstandWaehlen();
            } else if (punkt == MENUE_EINMAL) {
                wiederholung = null;
            } else if (punkt == MENUE_DATUM) {
                tagWaehlen(datum == null ? heute.plusDays(1) : datum, tag -> {
                    datum = tag;
                    wiederholung = null;
                    symbol();
                });
            } else if (punkt == MENUE_OHNE_DATUM) {
                datum = null;
            }
            symbol();
        }

        private void wiederholen(boolean taeglich, List<Integer> tage, String einheit, int abstand, LocalDate von) {
            try {
                wiederholung = new JSONObject().put("daily", taeglich)
                        .put("days", tage == null ? new JSONArray().put(wochentag(heute)) : new JSONArray(tage))
                        .put("unit", einheit == null ? JSONObject.NULL : einheit).put("step", abstand).put("from", von.toString());
            } catch (JSONException e) {
                throw new IllegalStateException(e);
            }
            datum = null; // beides zugleich geht nicht
            symbol();
        }

        private String wiederholungText() {
            if (!wiederholung.isNull("unit")) {
                for (int i = 0; i < EINHEITEN.length; i++) {
                    if (EINHEITEN[i].equals(wiederholung.optString("unit"))) {
                        return getString(R.string.alle, wiederholung.optInt("step"), einheiten()[i]);
                    }
                }
            }
            if (wiederholung.optBoolean("daily")) return getString(R.string.taeglich);
            JSONArray tage = wiederholung.optJSONArray("days");
            StringBuilder text = new StringBuilder();
            for (int i = 0; i < tage.length(); i++) {
                text.append(i == 0 ? "" : ", ").append(DayOfWeek.of(tage.optInt(i) + 1).getDisplayName(TextStyle.SHORT, Locale.GERMAN));
            }
            return text.toString();
        }

        private void wochentageWaehlen() {
            String[] namen = new String[7];
            boolean[] an = new boolean[7];
            for (int i = 0; i < 7; i++) namen[i] = DayOfWeek.of(i + 1).getDisplayName(TextStyle.FULL, Locale.GERMAN);
            an[wochentag(heute)] = true;
            new AlertDialog.Builder(EintragenActivity.this)
                    .setTitle(R.string.wochentage)
                    .setMultiChoiceItems(namen, an, (dialog, welcher, jetzt) -> an[welcher] = jetzt)
                    .setPositiveButton(android.R.string.ok, (dialog, knopf) -> {
                        List<Integer> tage = new ArrayList<>();
                        for (int i = 0; i < 7; i++) if (an[i]) tage.add(i);
                        if (!tage.isEmpty()) wiederholen(false, tage, null, 2, heute);
                    })
                    .setNegativeButton(android.R.string.cancel, null)
                    .show();
        }

        private void abstandWaehlen() {
            View inhalt = getLayoutInflater().inflate(R.layout.eintragen_abstand, null);
            NumberPicker zahl = inhalt.findViewById(R.id.zahl);
            zahl.setMinValue(1);
            zahl.setMaxValue(999);
            zahl.setValue(2);
            NumberPicker einheit = inhalt.findViewById(R.id.einheit);
            einheit.setMaxValue(EINHEITEN.length - 1);
            einheit.setDisplayedValues(einheiten());
            einheit.setValue(1);
            new AlertDialog.Builder(EintragenActivity.this)
                    .setTitle(R.string.alle_x)
                    .setView(inhalt)
                    // Danach der erste Termin, vorgeschlagen ist heute
                    .setPositiveButton(R.string.erster_termin, (dialog, knopf) -> {
                        zahl.clearFocus();
                        tagWaehlen(heute, von -> wiederholen(true, null, EINHEITEN[einheit.getValue()], zahl.getValue(), von));
                    })
                    .setNegativeButton(android.R.string.cancel, null)
                    .show();
        }
    }

    private void tagWaehlen(LocalDate vorschlag, Consumer<LocalDate> fertig) {
        DatePickerDialog dialog = new DatePickerDialog(this,
                (view, jahr, monat, tag) -> fertig.accept(LocalDate.of(jahr, monat + 1, tag)),
                vorschlag.getYear(), vorschlag.getMonthValue() - 1, vorschlag.getDayOfMonth());
        dialog.getDatePicker().setMinDate(heute.atTime(12, 0).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli());
        dialog.show();
    }

    private String[] einheiten() {
        return getResources().getStringArray(R.array.einheiten);
    }

    private static String tag(LocalDate tag) {
        return tag.format(DateTimeFormatter.ofPattern("EEE d.M.", Locale.GERMAN));
    }

    /** 0 = Montag … 6 = Sonntag, wie weekdayOfKey in js/app/02-wiederholung.js */
    private static int wochentag(LocalDate tag) {
        return tag.getDayOfWeek().getValue() - 1;
    }

    private int dp(int wert) {
        return Math.round(wert * getResources().getDisplayMetrics().density);
    }
}

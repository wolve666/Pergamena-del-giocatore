package it.wolve666.pergamena;

import android.annotation.SuppressLint;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * La Pergamena è l'app web della cartella principale, inclusa in assets/www e aperta in una WebView.
 * L'indirizzo https://appassets.androidplatform.net resta sempre lo stesso, così le schede
 * salvate nel browser interno (localStorage) restano tra un avvio e l'altro e tra gli aggiornamenti.
 */
public class MainActivity extends ComponentActivity {

    private static final String INDIRIZZO = "https://appassets.androidplatform.net/assets/www/index.html";

    private WebView web;
    private ValueCallback<Uri[]> sceltaFile;
    private ActivityResultLauncher<String[]> apriFile;
    /** Scheda arrivata da un link o da "Condividi", in attesa che la pagina sia pronta. */
    private String inArrivo;
    private boolean paginaPronta;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle stato) {
        super.onCreate(stato);

        apriFile = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
            if (sceltaFile != null) {
                sceltaFile.onReceiveValue(uri == null ? null : new Uri[]{uri});
                sceltaFile = null;
            }
        });

        web = new WebView(this);
        web.setBackgroundColor(0xFF1F140E);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        final WebViewAssetLoader caricatore = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return caricatore.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                paginaPronta = true;
                consegna();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (sceltaFile != null) sceltaFile.onReceiveValue(null);
                sceltaFile = callback;
                try {
                    apriFile.launch(new String[]{"application/json", "text/plain", "application/octet-stream", "*/*"});
                } catch (Exception e) {
                    sceltaFile = null;
                    return false;
                }
                return true;
            }
        });

        web.addJavascriptInterface(new Ponte(), "PergamenaAndroid");

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // Indietro: chiude la finestra aperta, poi torna al menu, poi esce.
                web.evaluateJavascript(
                        "(function(){if(document.getElementById('dlg')){closeDlg();return 1}" +
                        "if(typeof tab!=='undefined'&&tab!=='home'){setTab('home');return 1}return 0})()",
                        risultato -> { if (!"1".equals(risultato)) finish(); });
            }
        });

        if (stato != null) web.restoreState(stato);
        else web.loadUrl(INDIRIZZO);
        leggi(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        leggi(intent);
    }

    /** Prende la scheda da un link pergamena://, da un testo condiviso o da un file aperto con l'app. */
    private void leggi(Intent i) {
        if (i == null) return;
        String testo = null;
        try {
            Uri dati = i.getData();
            if (Intent.ACTION_VIEW.equals(i.getAction()) && dati != null) {
                if ("pergamena".equals(dati.getScheme())) testo = "pg1=" + dati.getLastPathSegment();
                else if ("https".equals(dati.getScheme())) { if (dati.toString().contains("pg1=")) testo = dati.toString(); }
                else testo = leggiFile(dati);
            } else if (Intent.ACTION_SEND.equals(i.getAction())) {
                CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (t != null) testo = t.toString();
                Uri allegato = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (testo == null && allegato != null) testo = leggiFile(allegato);
            }
        } catch (Exception ignorata) {
        }
        if (testo != null && !testo.isEmpty()) {
            inArrivo = testo;
            consegna();
        }
        i.setAction(null);
    }

    private String leggiFile(Uri uri) throws Exception {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0 && b.size() < 4_000_000) b.write(buf, 0, n);
            return b.toString("UTF-8");
        }
    }

    private void consegna() {
        if (!paginaPronta || inArrivo == null) return;
        String t = inArrivo;
        inArrivo = null;
        web.evaluateJavascript("window.riceviDaAndroid && riceviDaAndroid(" + JSONObject.quote(t) + ")", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle stato) {
        super.onSaveInstanceState(stato);
        web.saveState(stato);
    }

    /** Funzioni che la pagina può chiamare come window.PergamenaAndroid. */
    private class Ponte {
        /** Salva un file di testo nella cartella Download. Restituisce dove l'ha messo, o "" se non ci è riuscito. */
        @JavascriptInterface
        public String salva(String nome, String testo) {
            String pulito = nome.replaceAll("[^A-Za-z0-9._-]", "_");
            byte[] dati = testo.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, pulito);
                    v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Pergamena");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "";
                    try (OutputStream o = getContentResolver().openOutputStream(uri)) {
                        if (o == null) return "";
                        o.write(dati);
                    }
                    return "Download/Pergamena/" + pulito;
                }
                File cartella = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Pergamena");
                if (!cartella.exists() && !cartella.mkdirs()) {
                    cartella = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                }
                File f = new File(cartella, pulito);
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(dati);
                }
                return f.getAbsolutePath();
            } catch (Exception e) {
                return "";
            }
        }

        /** Apre il menu "Condividi" di Android con il testo (il link della scheda). */
        @JavascriptInterface
        public void condividi(String titolo, String testo) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, titolo);
            i.putExtra(Intent.EXTRA_TEXT, testo);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, titolo)));
        }

        /** Il testo copiato negli appunti, per incollare una scheda con un tocco. */
        @JavascriptInterface
        public String appunti() {
            try {
                ClipboardManager c = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                ClipData d = c == null ? null : c.getPrimaryClip();
                if (d == null || d.getItemCount() == 0) return "";
                CharSequence t = d.getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.toString();
            } catch (Exception e) {
                return "";
            }
        }

        /** Apre un indirizzo nel browser del telefono (per scaricare una nuova versione). */
        @JavascriptInterface
        public void apri(String url) {
            if (!url.startsWith("https://")) return;
            try {
                startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception ignorata) {
            }
        }

        @JavascriptInterface
        public String versione() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }
    }
}

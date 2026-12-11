package it.wolve666.pergamena;

import android.annotation.SuppressLint;
import android.content.ContentValues;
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

import java.io.File;
import java.io.FileOutputStream;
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

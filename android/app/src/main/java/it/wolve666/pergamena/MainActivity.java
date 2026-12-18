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
import android.util.Base64;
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
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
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
    /**
     * Livello della parte Android. Gli aggiornamenti scaricati dentro l'app (solo file web) valgono finché
     * version.json non chiede un "guscio" più alto: allora serve un APK nuovo. Alzalo quando cambi questo file
     * o qualcosa che la pagina chiede a PergamenaAndroid.
     */
    private static final int GUSCIO = 2;

    /** File web scaricati dagli aggiornamenti: hanno la precedenza su quelli dentro l'APK. */
    private File cartellaWeb;
    private File cartellaNuova;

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

        cartellaWeb = new File(getFilesDir(), "web");
        cartellaNuova = new File(getFilesDir(), "web-nuovo");
        pulisciAggiornamenti();
        final WebViewAssetLoader.AssetsPathHandler dallApk = new WebViewAssetLoader.AssetsPathHandler(this);
        final WebViewAssetLoader caricatore = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", percorso -> {
                    WebResourceResponse r = daAggiornamento(percorso);
                    return r != null ? r : dallApk.handle(percorso);
                })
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

    /** Un file www/... scaricato da un aggiornamento, se c'è. */
    private WebResourceResponse daAggiornamento(String percorso) {
        if (!percorso.startsWith("www/")) return null;
        try {
            File f = new File(cartellaWeb, percorso.substring(4));
            if (!f.isFile() || !dentro(cartellaWeb, f)) return null;
            return new WebResourceResponse(tipo(percorso), null, new FileInputStream(f));
        } catch (IOException e) {
            return null;
        }
    }

    private static boolean dentro(File cartella, File f) throws IOException {
        return f.getCanonicalPath().startsWith(cartella.getCanonicalPath() + File.separator);
    }

    private static String tipo(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            case "gif": return "image/gif";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    /**
     * Se l'APK installato è uguale o più nuovo degli aggiornamenti scaricati, questi non servono più:
     * si cancellano e si torna ai file dell'APK. Toglie anche un aggiornamento lasciato a metà.
     */
    private void pulisciAggiornamenti() {
        cancella(cartellaNuova);
        if (!cartellaWeb.exists()) return;
        String apk = versioneDi(leggiAsset("www/version.json"));
        String scaricata = versioneDi(leggiFileTesto(new File(cartellaWeb, "version.json")));
        if (scaricata == null || !piuNuova(apk, scaricata)) cancella(cartellaWeb);
    }

    private static String versioneDi(String json) {
        try { return json == null ? null : new JSONObject(json).optString("version", null); } catch (Exception e) { return null; }
    }

    private static boolean piuNuova(String a, String b) {
        if (a == null) return true;
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int p = i < x.length ? numero(x[i]) : 0, q = i < y.length ? numero(y[i]) : 0;
            if (p != q) return q > p;
        }
        return false;
    }

    private static int numero(String s) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return 0; }
    }

    private String leggiAsset(String nome) {
        try (InputStream in = getAssets().open(nome)) {
            return leggiTutto(in);
        } catch (Exception e) {
            return null;
        }
    }

    private static String leggiFileTesto(File f) {
        if (!f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) {
            return leggiTutto(in);
        } catch (Exception e) {
            return null;
        }
    }

    private static String leggiTutto(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    private static void cancella(File f) {
        if (f == null || !f.exists()) return;
        File[] figli = f.listFiles();
        if (figli != null) for (File c : figli) cancella(c);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    /** Sposta i file da una cartella all'altra, sostituendo quelli che ci sono già. */
    private static boolean sposta(File da, File a) {
        File[] figli = da.listFiles();
        if (figli == null) return true;
        for (File c : figli) {
            File dest = new File(a, c.getName());
            if (c.isDirectory()) {
                if (!dest.isDirectory()) { cancella(dest); if (!dest.mkdirs()) return false; }
                if (!sposta(c, dest)) return false;
            } else {
                cancella(dest);
                if (!c.renameTo(dest)) return false;
            }
        }
        return true;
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

        /* ---- Aggiornamenti dentro l'app (js/aggiorna.js) ---- */

        @JavascriptInterface
        public int guscio() {
            return GUSCIO;
        }

        /** Elenco dei file web installati con la loro impronta git: quello dell'ultimo aggiornamento, o quello dell'APK. */
        @JavascriptInterface
        public String elencoInstallato() {
            String s = leggiFileTesto(new File(cartellaWeb, "elenco.json"));
            if (s == null) s = leggiAsset("www/elenco.json");
            return s == null ? "" : s;
        }

        @JavascriptInterface
        public boolean salvaInizio() {
            cancella(cartellaNuova);
            return cartellaNuova.mkdirs();
        }

        /** Un file dell'aggiornamento (contenuto in base64), messo da parte finché non arrivano tutti. */
        @JavascriptInterface
        public boolean salvaFile(String percorso, String base64) {
            try {
                File f = new File(cartellaNuova, percorso);
                if (!dentro(cartellaNuova, f)) return false;
                File su = f.getParentFile();
                if (su != null && !su.isDirectory() && !su.mkdirs()) return false;
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(Base64.decode(base64, Base64.DEFAULT));
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** Tutti i file sono arrivati: li applica insieme al nuovo elenco. Al prossimo caricamento la pagina è nuova. */
        @JavascriptInterface
        public boolean salvaFine(String elenco) {
            try {
                try (FileOutputStream o = new FileOutputStream(new File(cartellaNuova, "elenco.json"))) {
                    o.write(elenco.getBytes(StandardCharsets.UTF_8));
                }
                if (!cartellaWeb.isDirectory() && !cartellaWeb.mkdirs()) return false;
                boolean ok = sposta(cartellaNuova, cartellaWeb);
                cancella(cartellaNuova);
                if (!ok) cancella(cartellaWeb); // a metà: meglio tornare ai file dell'APK
                return ok;
            } catch (Exception e) {
                return false;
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

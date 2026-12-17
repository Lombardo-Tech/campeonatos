package com.lombardotech.campeonatos;

import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.*;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String SITE = "https://lombardo-tech.github.io/campeonatos/";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private long nextCheck;
    private boolean active;
    private AlertDialog dialog;
    private File ready;
    private File awaitingPermission;
    private JSONObject available;

    @Override public void onCreate(android.os.Bundle saved) {
        registerPlugin(ActaPrinter.class);
        registerPlugin(PodiumShare.class);
        super.onCreate(saved);
    }

    @Override public void onResume() {
        super.onResume();
        active = true;
        if (awaitingPermission != null) {
            File apk = awaitingPermission;
            awaitingPermission = null;
            if (canInstall()) launchInstaller(apk);
            else error("No se autorizó la instalación. Puedes volver a intentarlo.");
            return;
        }
        if (ready != null) { install(); return; }
        if (available != null) { offer(); return; }
        if (dialog != null || SystemClock.elapsedRealtime() < nextCheck) return;
        nextCheck = SystemClock.elapsedRealtime() + 15 * 60_000L;
        worker.execute(() -> {
            try {
                ByteArrayOutputStream data = new ByteArrayOutputStream();
                fetch("android-version.json", data, 4096);
                JSONObject release = new JSONObject(data.toString("UTF-8"));
                int current = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
                if (release.getInt("code") <= current ||
                    !release.getString("version").matches("[0-9]+([.][0-9]+){1,2}") ||
                    !release.getString("sha256").matches("[a-f0-9]{64}")) return;
                runOnUiThread(() -> { available = release; offer(); });
            } catch (Exception ignored) {
                // Offline or incomplete release metadata must never block the tournament.
                runOnUiThread(() -> nextCheck = 0);
            }
        });
    }

    @Override public void onPause() { active = false; super.onPause(); }

    @Override public void onDestroy() {
        active = false;
        worker.shutdownNow();
        if (dialog != null) dialog.dismiss();
        super.onDestroy();
    }

    private void offer() {
        if (!active || dialog != null) return;
        JSONObject release = available;
        available = null;
        String version = release.optString("version");
        if (getPreferences(0).getLong("later-" + version, 0) > System.currentTimeMillis()) return;
        dialog = new AlertDialog.Builder(this)
            .setTitle("Nueva versión disponible")
            .setMessage("Campeonatos " + version + " ya está disponible. Toca Actualizar y confirma la instalación en Android.")
            .setNegativeButton("Más tarde", (d, i) -> getPreferences(0).edit()
                .putLong("later-" + version, System.currentTimeMillis() + 86400000L).apply())
            .setPositiveButton("Actualizar", (d, i) -> download(release))
            .create();
        dialog.setOnDismissListener(d -> { if (dialog == d) dialog = null; });
        dialog.show();
    }

    private static void fetch(String path, OutputStream out, int limit) throws IOException {
        HttpsURLConnection c = (HttpsURLConnection) new URL(SITE + path).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (c.getResponseCode() != 200) throw new IOException();
            try (InputStream in = c.getInputStream()) {
                byte[] buffer = new byte[32768];
                int n;
                while ((n = in.read(buffer)) != -1) {
                    limit -= n;
                    if (limit < 0 || Thread.currentThread().isInterrupted()) throw new IOException();
                    out.write(buffer, 0, n);
                }
            }
        } finally { c.disconnect(); }
    }

    private void download(JSONObject release) {
        dialog = new AlertDialog.Builder(this).setMessage("Descargando y verificando la actualización…")
            .setCancelable(false).show();
        worker.execute(() -> {
            try {
                String version = release.getString("version");
                File apk = new File(getCacheDir(), "Campeonatos-" + version + ".apk");
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (OutputStream out = new java.security.DigestOutputStream(new FileOutputStream(apk), digest)) {
                    fetch("downloads/Campeonatos-V" + version + ".apk", out, 64 * 1024 * 1024);
                }
                String hash = String.format("%064x", new java.math.BigInteger(1, digest.digest()));
                PackageManager pm = getPackageManager();
                PackageInfo installed = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
                PackageInfo update = pm.getPackageArchiveInfo(apk.getPath(), PackageManager.GET_SIGNATURES);
                if (!hash.equals(release.getString("sha256")) || update == null ||
                    !getPackageName().equals(update.packageName) || update.versionCode != release.getInt("code") ||
                    update.versionCode <= installed.versionCode || !version.equals(update.versionName) ||
                    installed.signatures == null || installed.signatures.length == 0 ||
                    !Arrays.equals(installed.signatures, update.signatures)) throw new IOException();
                runOnUiThread(() -> { ready = apk; install(); });
            } catch (Exception e) {
                runOnUiThread(() -> error("No se pudo descargar o verificar la actualización. Vuelve a intentarlo."));
            }
        });
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls();
    }

    private void install() {
        if (!active) return;
        if (dialog != null) { dialog.dismiss(); dialog = null; }
        File apk = ready;
        ready = null;
        if (canInstall()) { launchInstaller(apk); return; }
        awaitingPermission = apk;
        Toast.makeText(this, "Permite instalar desde Campeonatos y vuelve para continuar.", Toast.LENGTH_LONG).show();
        try {
            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
        } catch (RuntimeException e) {
            awaitingPermission = null;
            error("Android no permitió abrir los ajustes de instalación.");
        }
    }

    private void launchInstaller(File apk) {
        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
            startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (RuntimeException e) { error("No se pudo abrir el instalador de Android."); }
    }

    private void error(String message) {
        if (dialog != null) { dialog.dismiss(); dialog = null; }
        nextCheck = 0;
        if (active) Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }
}

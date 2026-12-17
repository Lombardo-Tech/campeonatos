package com.lombardotech.campeonatos;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

@CapacitorPlugin(name = "PodiumShare")
public class PodiumShare extends Plugin {
    @PluginMethod
    public void send(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.length() > 8000000 || !data.startsWith("iVBORw0KGgo")) {
            call.reject("Imagen de podio no válida.");
            return;
        }
        try {
            File folder = new File(getContext().getCacheDir(), "podios");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException();
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) {
                if (f.lastModified() < System.currentTimeMillis() - 86400000L) f.delete();
            }
            File image = File.createTempFile("Podio-", ".png", folder);
            try (FileOutputStream stream = new FileOutputStream(image)) {
                stream.write(Base64.decode(data, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName()+".fileprovider", image);
            Intent intent = new Intent(Intent.ACTION_SEND).setType("image/png")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("Podio", uri));
            getActivity().runOnUiThread(() -> {
                try {
                    try {
                        getActivity().startActivity(intent.setPackage("com.whatsapp"));
                    } catch (ActivityNotFoundException missing) {
                        getActivity().startActivity(Intent.createChooser(intent.setPackage(null), "Compartir podio"));
                    }
                    call.resolve();
                } catch (RuntimeException e) { call.reject("No se pudo compartir la imagen.", e); }
            });
        } catch (IOException | RuntimeException e) { call.reject("Error al preparar el podio.", e); }
    }
}

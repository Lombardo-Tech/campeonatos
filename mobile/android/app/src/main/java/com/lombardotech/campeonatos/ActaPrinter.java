package com.lombardotech.campeonatos;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;

// Android WebView does not implement window.print(). Print a dedicated,
// non-scriptable document without exposing the Capacitor bridge to it.
@CapacitorPlugin(name = "ActaPrinter")
public class ActaPrinter extends Plugin {
    private WebView document;

    @PluginMethod
    public void print(PluginCall call) {
        String html = call.getString("html");
        String title = call.getString("title", "Acta de partido");
        if (html == null) {
            call.reject("Falta el contenido del acta.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            if (manager == null) {
                call.reject("La impresión no está disponible en este dispositivo.");
                return;
            }
            if (document != null) document.destroy();
            document = new WebView(getActivity());
            document.getSettings().setAllowFileAccess(false);
            document.getSettings().setAllowContentAccess(false);
            document.getSettings().setBlockNetworkLoads(true);
            document.setWebViewClient(new WebViewClient() {
                @Override public void onPageFinished(WebView view, String url) {
                    if (view != document) return;
                    view.setWebViewClient(new WebViewClient());
                    PrintAttributes settings = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS).build();
                    try {
                        manager.print(title, view.createPrintDocumentAdapter(title), settings);
                        call.resolve();
                    } catch (RuntimeException e) {
                        call.reject("No se pudo abrir la impresión del acta.", e);
                    }
                }
            });
            String encoded = Base64.encodeToString(html.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
            document.loadData(encoded, "text/html", "base64");
        });
    }

    @Override protected void handleOnDestroy() {
        if (document != null) document.destroy();
        document = null;
        super.handleOnDestroy();
    }
}

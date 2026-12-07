package de.schule.waagemodell;

import android.content.Intent;
import android.content.ClipData;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "WaageExport")
public class WaageExportPlugin extends Plugin {
    @PluginMethod public void sharePDF(PluginCall call) {
        String pdf = call.getString("pdf", "");
        if (!pdf.startsWith("%PDF-") || pdf.length() > 2000000) { call.reject("Invalid PDF"); return; }
        try {
            File dir = new File(getContext().getCacheDir(), "worksheets");
            if (!dir.exists() && !dir.mkdirs()) throw new java.io.IOException("Cache unavailable");
            // Exportierte Dateien erst nach Ablauf einer Frist entfernen, damit ein
            // Zielprogramm die URI auch nach Rückkehr aus dem Teilen-Menü lesen kann.
            File[] old = dir.listFiles();
            if (old != null) {
                long cutoff = System.currentTimeMillis() - 24L * 60L * 60L * 1000L;
                for (File candidate : old) {
                    if (candidate.isFile() && candidate.getName().startsWith("waagemodell-")
                        && candidate.getName().endsWith(".pdf") && candidate.lastModified() < cutoff) candidate.delete();
                }
            }
            File file = File.createTempFile("waagemodell-", ".pdf", dir);
            try (FileOutputStream out = new FileOutputStream(file)) { out.write(pdf.getBytes(StandardCharsets.US_ASCII)); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri("PDF", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().runOnUiThread(() -> {
                try { getActivity().startActivity(Intent.createChooser(send, null)); call.resolve(); }
                catch (Exception e) { call.reject("Share unavailable", e); }
            });
        } catch (Exception e) { call.reject("PDF export failed", e); }
    }
    @PluginMethod public void exit(PluginCall call) { getActivity().runOnUiThread(() -> { call.resolve(); getActivity().moveTaskToBack(true); }); }
}

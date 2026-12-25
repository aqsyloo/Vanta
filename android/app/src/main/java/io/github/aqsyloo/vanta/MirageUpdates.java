package io.github.aqsyloo.vanta;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Metadata only. Never use a WebView, site cookies, or an arbitrary API URL for this request. */
final class MirageUpdates {
    private static final String FEED = "https://api.github.com/repos/aqsyloo/Vanta/releases?per_page=20";
    private MirageUpdates() {}

    static String check(String current) throws Exception {
        HttpsURLConnection http = (HttpsURLConnection)new URL(FEED).openConnection();
        http.setInstanceFollowRedirects(false);
        http.setUseCaches(false);
        http.setConnectTimeout(7500);
        http.setReadTimeout(10000);
        http.setRequestProperty("Accept","application/vnd.github+json");
        http.setRequestProperty("User-Agent","VANTA-Android-Update");
        try {
            if (http.getResponseCode()!=200) throw new IOException("Release feed unavailable");
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            try(InputStream stream = http.getInputStream()) {
                byte[] buffer = new byte[16384];
                for(int n; (n=stream.read(buffer))!=-1;) {
                    if (data.size()+n>2097152) throw new IOException("Response too large");
                    data.write(buffer,0,n);
                }
            }
            JSONArray releases = new JSONArray(new String(data.toByteArray(),StandardCharsets.UTF_8));
            String best = current;
            for (int i=0; i<releases.length(); i++) {
                JSONObject release = releases.getJSONObject(i);
                String tag = release.optString("tag_name");
                JSONArray assets = release.optJSONArray("assets");
                if (assets==null || !Mirage.newer(tag,best)) continue;
                for (int j=0; j<assets.length(); j++) {
                    JSONObject item = assets.getJSONObject(j);
                    if (Mirage.eligible(best,tag,release.optBoolean("draft",true),release.optBoolean("prerelease",true),
                            item.optString("name"),item.optString("browser_download_url"),item.optString("state"),
                            item.optLong("size",0))) { best=tag; break; }
                }
            }
            return best;
        } finally { http.disconnect(); }
    }
}

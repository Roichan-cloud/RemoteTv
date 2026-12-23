package id.remote.youtube;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.*;
import java.io.IOException;
import java.net.*;
import java.util.*;
import java.util.regex.*;
import com.getcapacitor.annotation.*;

@CapacitorPlugin(name = "YtNative")
public class YtNative extends Plugin {
  static YtNative self;
  @Override public void load() {
    self = this;
    if (Build.VERSION.SDK_INT >= 33)
      getActivity().requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
  }
  static void action(String name, long pos) {
    if (self != null) self.notifyListeners("media", new JSObject().put("action", name).put("position", pos / 1000));
  }
  @PluginMethod public void update(PluginCall c) {
    MediaService.title = c.getString("title", "YouTV");
    MediaService.playing = c.getBoolean("playing", false);
    MediaService.position = (long) (c.getDouble("position", 0.0) * 1000);
    MediaService.duration = (long) (c.getDouble("duration", 0.0) * 1000);
    try {
      if (MediaService.self != null) MediaService.self.show();
      else if (Build.VERSION.SDK_INT >= 26)
        getContext().startForegroundService(new Intent(getContext(), MediaService.class));
      c.resolve();
    } catch (Exception e) { c.reject(e.getMessage()); }
  }

  // Cari TV di Wi-Fi yang sama lewat DIAL (SSDP)
  @PluginMethod public void discover(PluginCall c) {
    new Thread(() -> {
      try (DatagramSocket sock = new DatagramSocket()) {
        byte[] q = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\n"
          + "ST: urn:dial-multiscreen-org:service:dial:1\r\n\r\n").getBytes();
        InetAddress group = InetAddress.getByName("239.255.255.250");
        for (int i = 0; i < 3; i++) sock.send(new DatagramPacket(q, q.length, group, 1900));
        sock.setSoTimeout(1000);
        Set<String> found = new LinkedHashSet<>();
        long end = System.currentTimeMillis() + 4000;
        while (System.currentTimeMillis() < end) {
          try {
            DatagramPacket p = new DatagramPacket(new byte[2048], 2048);
            sock.receive(p);
            String loc = match(new String(p.getData(), 0, p.getLength()), "(?im)^location:\\s*(\\S+)");
            if (loc != null) found.add(loc);
          } catch (SocketTimeoutException ignored) {}
        }
        JSArray tvs = new JSArray();
        for (String loc : found) {
          try {
            HttpURLConnection d = open(loc);
            String app = d.getHeaderField("Application-URL"), xml = body(d);
            if (app == null) continue;
            String url = app.replaceAll("/$", "") + "/YouTube";
            String id = match(body(open(url)), "<screenId>([^<]+)</screenId>");
            if (id == null) {  // YouTube belum terbuka: coba buka, lalu tanya lagi
              HttpURLConnection post = open(url);
              post.setRequestMethod("POST");
              post.getResponseCode();
              for (int i = 0; i < 5 && id == null; i++) {
                Thread.sleep(1500);
                id = match(body(open(url)), "<screenId>([^<]+)</screenId>");
              }
            }
            String name = match(xml, "<friendlyName>([^<]+)</friendlyName>");
            if (id != null) tvs.put(new JSObject().put("id", id).put("name", name == null ? "Smart TV" : name));
          } catch (Exception ignored) {}
        }
        c.resolve(new JSObject().put("tvs", tvs));
      } catch (Exception e) { c.reject("Pencarian gagal. Cek Wi-Fi"); }
    }).start();
  }
  private static HttpURLConnection open(String url) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
    h.setConnectTimeout(3000);
    h.setReadTimeout(3000);
    h.setRequestProperty("Origin", "https://www.youtube.com");
    return h;
  }
  private static String body(HttpURLConnection h) throws IOException {
    try (Scanner in = new Scanner(h.getInputStream(), "UTF-8")) {
      return in.useDelimiter("\\A").hasNext() ? in.next() : "";
    }
  }
  private static String match(String text, String regex) {
    Matcher m = Pattern.compile(regex).matcher(text);
    return m.find() ? m.group(1) : null;
  }
}

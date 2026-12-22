package id.remote.youtube;
import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.util.ArrayList;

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
  @PluginMethod public void voice(PluginCall c) {
    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
      .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "id-ID");
    try { startActivityForResult(c, i, "heard"); }
    catch (Exception e) { c.reject("Pengenal suara tidak tersedia"); }
  }
  @ActivityCallback private void heard(PluginCall c, ActivityResult r) {
    if (c == null) return;
    String text = "";
    if (r.getResultCode() == Activity.RESULT_OK && r.getData() != null) {
      ArrayList<String> x = r.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
      if (x != null && !x.isEmpty()) text = x.get(0);
    }
    c.resolve(new JSObject().put("text", text));
  }
}

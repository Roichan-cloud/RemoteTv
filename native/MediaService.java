package id.remote.youtube;
import android.app.*;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.*;
import android.os.IBinder;

public class MediaService extends Service {
  static MediaService self;
  static String title = "YouTV";
  static boolean playing;
  static long position, duration;
  private MediaSession session;

  @Override public void onCreate() {
    super.onCreate();
    self = this;
    getSystemService(NotificationManager.class).createNotificationChannel(
      new NotificationChannel("media", "Kontrol TV", NotificationManager.IMPORTANCE_LOW));
    session = new MediaSession(this, "YouTV");
    session.setCallback(new MediaSession.Callback() {
      @Override public void onPlay() { YtNative.action("play", 0); }
      @Override public void onPause() { YtNative.action("pause", 0); }
      @Override public void onSkipToNext() { YtNative.action("next", 0); }
      @Override public void onSkipToPrevious() { YtNative.action("previous", 0); }
      @Override public void onSeekTo(long p) { YtNative.action("seek", p); }
    });
    session.setActive(true);
  }
  private Notification.Action button(int icon, String label, String act, int id) {
    PendingIntent p = PendingIntent.getService(this, id, new Intent(this, MediaService.class).setAction(act),
      PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    return new Notification.Action.Builder(icon, label, p).build();
  }
  void show() {
    session.setMetadata(new MediaMetadata.Builder()
      .putString(MediaMetadata.METADATA_KEY_TITLE, title)
      .putLong(MediaMetadata.METADATA_KEY_DURATION, duration).build());
    session.setPlaybackState(new PlaybackState.Builder()
      .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
      .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, position, playing ? 1f : 0f).build());
    PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
    Notification n = new Notification.Builder(this, "media")
      .setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(title).setContentText("YouTV")
      .setContentIntent(open).setVisibility(Notification.VISIBILITY_PUBLIC).setOnlyAlertOnce(true)
      .addAction(button(android.R.drawable.ic_media_previous, "Sebelumnya", "previous", 1))
      .addAction(playing ? button(android.R.drawable.ic_media_pause, "Jeda", "pause", 2)
                         : button(android.R.drawable.ic_media_play, "Putar", "play", 3))
      .addAction(button(android.R.drawable.ic_media_next, "Berikutnya", "next", 4))
      .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
      .build();
    startForeground(1, n);
  }
  @Override public int onStartCommand(Intent i, int flags, int id) {
    show();
    if (i != null && i.getAction() != null) YtNative.action(i.getAction(), 0);
    return START_NOT_STICKY;
  }
  @Override public void onTaskRemoved(Intent i) { stopSelf(); }
  @Override public void onDestroy() { self = null; session.release(); super.onDestroy(); }
  @Override public IBinder onBind(Intent i) { return null; }
}

import os, shutil, pathlib
java = pathlib.Path('android/app/src/main/java/id/remote/youtube')
for f in pathlib.Path('native').glob('*.java'):
    shutil.copy(f, java / f.name)
m = pathlib.Path('android/app/src/main/AndroidManifest.xml')
s = m.read_text()
perm = ''.join(f'<uses-permission android:name="android.permission.{p}"/>' for p in
    ['POST_NOTIFICATIONS','VIBRATE','RECORD_AUDIO','MODIFY_AUDIO_SETTINGS','FOREGROUND_SERVICE','FOREGROUND_SERVICE_MEDIA_PLAYBACK'])
s = s.replace('<application', perm + '\n<application', 1)
s = s.replace('</application>', '<service android:name=".MediaService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>\n</application>')
m.write_text(s)
with open('android/app/build.gradle','a') as g:
    g.write('''
android {
  defaultConfig {
    versionCode %s
    versionName "%s"
  }
  signingConfigs { debug {
    storeFile file("%s/youtv.jks")
    storePassword System.getenv("KEYSTORE_PASSWORD")
    keyAlias "youtv"
    keyPassword System.getenv("KEYSTORE_PASSWORD")
  } }
}
''' % (int(os.environ.get('GITHUB_RUN_NUMBER','1'))+1, os.environ['VER'], os.environ['RUNNER_TEMP']))

# Ikon aplikasi: buang ikon bawaan Capacitor, pasang ikon YouTV
import re
res = pathlib.Path('android/app/src/main/res')
for old in res.glob('*/ic_launcher*'):
    old.unlink()
shutil.copytree('native/res', res, dirs_exist_ok=True)
s = m.read_text().replace('@mipmap/ic_launcher_round', '@mipmap/ic_youtv_round').replace('@mipmap/ic_launcher', '@mipmap/ic_youtv')
s = s.replace('<activity', '<activity android:icon="@mipmap/ic_youtv" android:roundIcon="@mipmap/ic_youtv_round"', 1)
s = s.replace('<application ', '<application android:usesCleartextTraffic="true" ', 1)
m.write_text(s)
for old in res.glob('drawable*/splash.png'):  # gambar splash bawaan Capacitor
    old.unlink()

# Splash bawaan Android: latar hitam + logo
st = res / 'values/styles.xml'
new = '''<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@android:color/black</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_icon</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>'''
x, count = re.subn(r'<style name="AppTheme.NoActionBarLaunch".*?</style>', new, st.read_text(), flags=re.S)
assert count == 1, 'Tema splash tidak ditemukan'
st.write_text(x)

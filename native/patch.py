import os, shutil, pathlib
java = pathlib.Path('android/app/src/main/java/id/remote/youtube')
for f in pathlib.Path('native').glob('*.java'):
    shutil.copy(f, java / f.name)
m = pathlib.Path('android/app/src/main/AndroidManifest.xml')
s = m.read_text()
perm = ''.join(f'<uses-permission android:name="android.permission.{p}"/>' for p in
    ['POST_NOTIFICATIONS','FOREGROUND_SERVICE','FOREGROUND_SERVICE_MEDIA_PLAYBACK'])
s = s.replace('<application', perm + '\n<application', 1)
s = s.replace('</application>', '<service android:name=".MediaService" android:exported="false" android:foregroundServiceType="mediaPlayback"/>\n</application>')
m.write_text(s)
with open('android/app/build.gradle','a') as g:
    g.write('''
android {
  defaultConfig { versionCode %s }
  signingConfigs { debug {
    storeFile file("%s/youtv.jks")
    storePassword System.getenv("KEYSTORE_PASSWORD")
    keyAlias "youtv"
    keyPassword System.getenv("KEYSTORE_PASSWORD")
  } }
}
''' % (int(os.environ.get('GITHUB_RUN_NUMBER','1'))+1, os.environ['RUNNER_TEMP']))

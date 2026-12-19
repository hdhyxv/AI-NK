import { brandCanvasHtml, safeSlug } from './helpers';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(u8: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function buildZipBlob(files: ZipEntry[]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);

  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.data;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, tm, true);
    lh.setUint16(12, dt, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true);
    lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true);
    lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);

    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, tm, true);
    ch.setUint16(14, dt, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true);
    ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);

    offset += 30 + name.length + data.length;
  }

  let csize = 0;
  for (const p of central) csize += p.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, csize, true);
  end.setUint32(16, offset, true);

  return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: 'application/zip' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadCanvasProjectZip(rawHtml: string, appName: string, isAndroid: boolean): string {
  const enc = new TextEncoder();
  const slug = safeSlug(appName, 'nk-app');
  const html = brandCanvasHtml(rawHtml, appName);
  const files: ZipEntry[] = [];
  const add = (n: string, s: string) => files.push({ name: n, data: enc.encode(s) });

  if (!isAndroid) {
    add('index.html', html);
    add(
      'manifest.webmanifest',
      JSON.stringify(
        {
          name: appName,
          short_name: appName.slice(0, 12),
          start_url: './index.html',
          display: 'standalone',
          background_color: '#050A18',
          theme_color: '#0A172A',
        },
        null,
        2
      )
    );
    add('README.txt', `${appName}\nOpen index.html in a browser, or upload this folder to any web host.\nBuilt with NK AI.\n`);
  } else {
    const pkg = 'com.nk.app';
    const label = appName.replace(/[<>&"]/g, '');
    add(
      'README.txt',
      `${appName} - Android project\n1. Install Android Studio.\n2. File > Open > choose the unzipped folder.\n3. Wait for Gradle sync.\n4. Build > Build Bundle(s) / APK(s) > Build APK(s).\nYour app lives in app/src/main/assets/index.html.\n`
    );
    add('settings.gradle', `rootProject.name = '${slug}'\ninclude ':app'\n`);
    add(
      'build.gradle',
      `buildscript {\n  repositories { google(); mavenCentral() }\n  dependencies { classpath 'com.android.tools.build:gradle:8.1.0' }\n}\nallprojects { repositories { google(); mavenCentral() } }\n`
    );
    add('gradle.properties', 'android.useAndroidX=true\norg.gradle.jvmargs=-Xmx2g\n');
    add(
      'app/build.gradle',
      `apply plugin: 'com.android.application'\nandroid {\n  namespace '${pkg}'\n  compileSdk 34\n  defaultConfig { applicationId '${pkg}'; minSdk 24; targetSdk 34; versionCode 1; versionName '1.0' }\n}\n`
    );
    add(
      'app/src/main/AndroidManifest.xml',
      `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n  <uses-permission android:name="android.permission.INTERNET"/>\n  <application android:label="${label}" android:theme="@android:style/Theme.DeviceDefault.NoActionBar">\n    <activity android:name=".MainActivity" android:exported="true" android:configChanges="orientation|screenSize|keyboardHidden">\n      <intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>\n    </activity>\n  </application>\n</manifest>\n`
    );
    add(
      'app/src/main/java/com/nk/app/MainActivity.java',
      `package ${pkg};\nimport android.app.Activity;\nimport android.os.Bundle;\nimport android.webkit.WebSettings;\nimport android.webkit.WebView;\nimport android.webkit.WebViewClient;\npublic class MainActivity extends Activity {\n  @Override protected void onCreate(Bundle b) {\n    super.onCreate(b);\n    WebView w = new WebView(this);\n    WebSettings s = w.getSettings();\n    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);\n    w.setWebViewClient(new WebViewClient());\n    w.loadUrl("file:///android_asset/index.html");\n    setContentView(w);\n  }\n}\n`
    );
    add('app/src/main/assets/index.html', html);
  }

  const filename = `${slug}${isAndroid ? '-android-project' : ''}.zip`;
  triggerBlobDownload(buildZipBlob(files), filename);
  return filename;
}

export function downloadCanvasHtmlFile(rawHtml: string, appName: string): string {
  const html = brandCanvasHtml(rawHtml, appName);
  const filename = `${safeSlug(appName, 'nk-canvas-app')}.html`;
  triggerBlobDownload(new Blob([html], { type: 'text/html' }), filename);
  return filename;
}

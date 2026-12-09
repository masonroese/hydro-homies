package com.undertow.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** A full-screen window onto the game, which is packed in the app's assets. */
public class MainActivity extends Activity {
  private static final String HOME = "file:///android_asset/index.html";
  private WebView web;

  @SuppressLint("SetJavaScriptEnabled")
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    // The stacked layout suits a phone held upright. Tablets can turn freely.
    if (getResources().getConfiguration().smallestScreenWidthDp < 600) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT);

    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(Color.WHITE); // matches the logo screen, then turns dark with the title
    web = new WebView(this);
    web.setBackgroundColor(Color.WHITE);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHapticFeedbackEnabled(false);
    web.setOnLongClickListener(v -> true); // no text selection or image menu
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true); // saved games
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if ("file".equals(u.getScheme())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nothing to open it with */ }
        return true;
      }
    });
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    // Keep clear of the camera hole.
    root.setOnApplyWindowInsetsListener((v, in) -> {
      int l = 0, t = 0, r = 0, b = 0;
      if (Build.VERSION.SDK_INT >= 28) {
        DisplayCutout c = in.getDisplayCutout();
        if (c != null) { l = c.getSafeInsetLeft(); t = c.getSafeInsetTop(); r = c.getSafeInsetRight(); b = c.getSafeInsetBottom(); }
      }
      v.setPadding(l, t, r, b);
      return in;
    });
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    setContentView(root);
    web.addJavascriptInterface(new Object() {
      @JavascriptInterface public void splashDone() {
        runOnUiThread(() -> { root.setBackgroundColor(Color.rgb(14, 45, 52)); web.setBackgroundColor(Color.rgb(14, 45, 52)); });
      }
    }, "Shell");
    web.loadUrl(HOME);
  }

  @SuppressWarnings("deprecation")
  private void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
  }
  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }

  /** Back closes whatever is open in the game; on the title screen it leaves. */
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.UT && UT.back && UT.back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
  }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}

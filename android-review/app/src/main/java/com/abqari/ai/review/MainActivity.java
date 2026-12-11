package com.abqari.ai.review;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.content.Intent;
import android.graphics.Color;
import android.widget.Toast;
import java.io.*;
public class MainActivity extends Activity {
 private static final String HOME="https://appassets.androidplatform.net/assets/abqari-7-1-display-review.html";
 private WebView web;
 private Am6Engine am6;
 private final class VoiceBridge {
  @JavascriptInterface public void speak(String text,int token){runOnUiThread(()->{if(am6!=null)am6.speak(text,token);});}
  @JavascriptInterface public void stop(){runOnUiThread(()->{if(am6!=null)am6.stop();});}
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().setStatusBarColor(Color.rgb(8,13,32));
  getWindow().setNavigationBarColor(Color.rgb(8,13,32));
  web=new WebView(this);
  web.setBackgroundColor(Color.rgb(8,13,32));
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false); s.setAllowContentAccess(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setSupportMultipleWindows(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if("appassets.androidplatform.net".equals(u.getHost())){
     if("https".equals(u.getScheme())&&"/assets/abqari-7-1-display-review.html".equals(u.getPath())){
      try{return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));}
      catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream("Asset unavailable".getBytes()));}
     }
     return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
    }
    // Only the configured experimental brain may receive network requests.
    if("https".equals(u.getScheme())&&"abqari-multi-80-test.gueddich46.workers.dev".equals(u.getHost()))return null;
    return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
   }
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();
    if(HOME.equals(u.toString()))return false;
    if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme())&&!"appassets.androidplatform.net".equals(u.getHost())){
     try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){Toast.makeText(MainActivity.this,"لا يوجد متصفح متاح",Toast.LENGTH_SHORT).show();}
    }
    return true;
   }
  });
  am6=new Am6Engine(this,(token,state,detail)->{if(web!=null)web.evaluateJavascript("window.abqAm6State&&window.abqAm6State("+token+","+org.json.JSONObject.quote(state)+","+org.json.JSONObject.quote(detail)+")",null);});
  web.addJavascriptInterface(new VoiceBridge(),"AbqariAM6");
  web.setWebChromeClient(new WebChromeClient());
  setContentView(web);web.loadUrl(HOME);
 }
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onStop(){if(am6!=null)am6.stop();if(web!=null)web.evaluateJavascript("typeof cancelSpeech==='function'&&cancelSpeech()",null);super.onStop();}
 @Override protected void onDestroy(){if(am6!=null){am6.close();am6=null;}if(web!=null){web.removeJavascriptInterface("AbqariAM6");web.destroy();web=null;}super.onDestroy();}
}
